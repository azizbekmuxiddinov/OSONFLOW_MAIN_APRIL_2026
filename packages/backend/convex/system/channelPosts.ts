import { saveMessage } from "@convex-dev/agent"
import { v } from "convex/values"
import { components, internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import {
  internalAction,
  internalMutation,
  internalQuery,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server"
import { dayOf, startOfDay } from "../lib/bookingTimes"
import { noteChannelVisit, telegramVisitor } from "../lib/channelHooks"
import {
  chatAfterPost,
  isOrderable,
  orderLink,
  postHtml,
  postParts,
  readStartParameter,
  type OrderPlace,
} from "../lib/channelPost"
import { languageOfCode } from "../lib/orderUpdates"
import { checkRateLimit } from "../lib/rateLimits"
import { priceNow } from "../lib/sale"
import {
  getCheckoutSettings,
  getTelegramIntegration,
  ordersOnPage,
  sellsInChat,
} from "../lib/shopCheckoutStore"
import { listProducts } from "../lib/shopStore"
import { shopUrl } from "./shopCheckout"
import { callTelegram, telegramApiUrl } from "./telegram"

/**
 * Posts in the shop's own channel, sent by the shop's own bot. A post is sent
 * once: it is marked before Telegram is asked, and one whose answer never came
 * is shown to the owner rather than tried again.
 */

const DAY_MS = 24 * 60 * 60 * 1000
const HOUR_MS = 60 * 60 * 1000
/** The same product is not shown again by itself any sooner. */
export const DAILY_REST_DAYS = 7
const POSTS_REMEMBERED = 500
const MAX_TRIES = 4

type Ctx = QueryCtx | MutationCtx

export const getChannelSettings = async (ctx: Ctx, organizationId: string) =>
  await ctx.db
    .query("channelSettings")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .unique()

/** Where the button of a post takes the customer, best place first. */
export const orderPlaceOf = async (
  ctx: Ctx,
  organizationId: string
): Promise<OrderPlace> => {
  const [checkout, page, integration, takesOnPage] = await Promise.all([
    getCheckoutSettings(ctx, organizationId),
    ctx.db
      .query("shopPages")
      .withIndex("by_organization_id", (q) =>
        q.eq("organizationId", organizationId)
      )
      .unique(),
    getTelegramIntegration(ctx, organizationId),
    ordersOnPage(ctx, organizationId),
  ])
  const bot = integration?.isEnabled ? integration.botUsername : undefined

  if (
    bot &&
    takesOnPage &&
    page?.isPublished &&
    checkout?.telegramShop &&
    checkout.hasDirectLink &&
    checkout.menuButton?.botId === integration?.botId
  ) {
    return { kind: "telegram_shop", bot }
  }

  const url = page?.isPublished ? shopUrl(page.slug) : null

  return url && takesOnPage
    ? { kind: "page", url }
    : bot
      ? { kind: "chat", bot }
      : url
        ? { kind: "page", url }
        : { kind: "none" }
}

const newCode = () => crypto.randomUUID().replaceAll("-", "").slice(0, 12)

/** Writes the post down and sets it to go out. Checks belong to the caller. */
export const schedulePost = async (
  ctx: MutationCtx,
  args: {
    settings: Doc<"channelSettings">
    product: Doc<"products">
    words?: string
    sendAt: number
    isDaily?: boolean
  }
) => {
  const { settings, product } = args
  const postId = await ctx.db.insert("channelPosts", {
    organizationId: settings.organizationId,
    productId: product._id,
    productName: product.name,
    code: newCode(),
    channel: settings.channel.toLowerCase(),
    chatId: settings.bot!.chatId,
    status: "waiting",
    language: settings.language,
    words: args.words?.trim() || undefined,
    ...(args.isDaily ? { isDaily: true } : {}),
    sendAt: args.sendAt,
    createdAt: Date.now(),
  })

  await ctx.scheduler.runAt(args.sendAt, internal.system.channelPosts.send, {
    postId,
  })

  return postId
}

/* ── sending ────────────────────────────────────────────────────────────── */

type Outgoing = {
  botToken: string
  chatId: string
  text: string
  link: string | null
  button: string | null
}

const keyboardOf = ({ link, button }: Pick<Outgoing, "link" | "button">) =>
  link && button
    ? { inline_keyboard: [[{ text: button, url: link }]] }
    : undefined

export const begin = internalMutation({
  args: { postId: v.id("channelPosts") },
  handler: async (
    ctx,
    args
  ): Promise<(Outgoing & { imageStorageId?: Id<"_storage"> }) | null> => {
    const post = await ctx.db.get(args.postId)

    if (post?.status !== "waiting") {
      return null
    }

    const { organizationId } = post
    const [product, settings, integration] = await Promise.all([
      ctx.db.get(post.productId),
      getChannelSettings(ctx, organizationId),
      getTelegramIntegration(ctx, organizationId),
    ])
    const problem =
      !integration?.isEnabled ||
      !settings?.bot ||
      settings.bot.id !== integration.botId ||
      settings.bot.chatId !== post.chatId
        ? "no_bot"
        : !product || !isOrderable(product)
          ? "sold_out"
          : null

    if (problem || !product || !integration) {
      await ctx.db.patch(post._id, {
        status: "failed",
        problem: problem ?? "no_bot",
      })
      return null
    }

    const parts = postParts(product, {
      name: post.productName,
      language: post.language,
      words: post.words,
    })
    const place = await orderPlaceOf(ctx, organizationId)

    await ctx.db.patch(post._id, {
      status: "sending",
      productName: product.name,
      sendAt: Date.now(),
    })

    return {
      botToken: integration.botToken,
      chatId: post.chatId,
      text: postHtml(parts),
      button: parts.button,
      link: orderLink(place, product._id, post.code),
      imageStorageId: product.imageStorageId,
    }
  },
})

export const settle = internalMutation({
  args: {
    postId: v.id("channelPosts"),
    text: v.string(),
    hasPhoto: v.boolean(),
    messageId: v.optional(v.number()),
    problem: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const post = await ctx.db.get(args.postId)

    if (post?.status !== "sending") {
      return
    }

    if (args.messageId === undefined) {
      await ctx.db.patch(post._id, {
        status: "failed",
        problem: args.problem ?? "unknown",
      })

      // No longer allowed to post there: the page asks for it again.
      if (NOT_ALLOWED.test(args.problem ?? "")) {
        const settings = await getChannelSettings(ctx, post.organizationId)

        if (settings?.bot?.chatId === post.chatId) {
          await ctx.db.patch(settings._id, { bot: undefined })
        }
      }

      return
    }

    await ctx.db.patch(post._id, {
      status: "sent",
      messageId: args.messageId,
      hasPhoto: args.hasPhoto,
      text: args.text,
      problem: undefined,
    })
    // It may have changed in the second it took to send.
    await ctx.scheduler.runAfter(1_000, internal.system.channelPosts.refresh, {
      postId: post._id,
    })
  },
})

const NOT_ALLOWED =
  /not enough rights|chat not found|not a member|was kicked|CHAT_WRITE_FORBIDDEN|need administrator|have no rights/i

type Sent = { message_id?: number }

const sendPhotoPost = async (
  outgoing: Outgoing,
  photo: Blob
): Promise<{ ok: true; result: Sent } | { ok: false; description: string }> => {
  const form = new FormData()
  const keyboard = keyboardOf(outgoing)

  form.append("chat_id", outgoing.chatId)
  form.append("caption", outgoing.text)
  form.append("parse_mode", "HTML")
  if (keyboard) form.append("reply_markup", JSON.stringify(keyboard))
  form.append(
    "photo",
    photo,
    `product.${photo.type.split("/")[1]?.replace("jpeg", "jpg") || "jpg"}`
  )

  try {
    const response = await fetch(
      telegramApiUrl(outgoing.botToken, "sendPhoto"),
      { method: "POST", body: form }
    )
    const answer = (await response.json()) as {
      ok?: boolean
      description?: string
      result?: Sent
    }

    return answer.ok && answer.result
      ? { ok: true, result: answer.result }
      : {
          ok: false,
          description: (answer.description ?? response.statusText).slice(
            0,
            200
          ),
        }
  } catch {
    return { ok: false, description: "no_answer" }
  }
}

export const send = internalAction({
  args: { postId: v.id("channelPosts") },
  handler: async (ctx, args): Promise<void> => {
    const outgoing = await ctx.runMutation(
      internal.system.channelPosts.begin,
      args
    )

    if (!outgoing) {
      return
    }

    const photo = outgoing.imageStorageId
      ? await ctx.storage.get(outgoing.imageStorageId)
      : null
    const answer = photo
      ? await sendPhotoPost(outgoing, photo)
      : await callTelegram<Sent>(outgoing.botToken, "sendMessage", {
          chat_id: outgoing.chatId,
          text: outgoing.text,
          parse_mode: "HTML",
          link_preview_options: { is_disabled: true },
          reply_markup: keyboardOf(outgoing),
        })

    await ctx.runMutation(internal.system.channelPosts.settle, {
      postId: args.postId,
      text: outgoing.text,
      hasPhoto: photo !== null,
      ...(answer.ok
        ? { messageId: answer.result.message_id }
        : { problem: answer.description }),
    })
  },
})

/* ── keeping a post right ───────────────────────────────────────────────── */

export const getRefresh = internalQuery({
  args: { postId: v.id("channelPosts") },
  handler: async (
    ctx,
    args
  ): Promise<(Outgoing & { messageId: number; hasPhoto: boolean }) | null> => {
    const post = await ctx.db.get(args.postId)

    if (post?.status !== "sent" || post.messageId === undefined) {
      return null
    }

    const [product, integration, place] = await Promise.all([
      ctx.db.get(post.productId),
      getTelegramIntegration(ctx, post.organizationId),
      orderPlaceOf(ctx, post.organizationId),
    ])
    const parts = postParts(product, {
      name: post.productName,
      language: post.language,
      words: post.words,
    })
    const text = postHtml(parts)

    return !integration?.isEnabled || text === post.text
      ? null
      : {
          botToken: integration.botToken,
          chatId: post.chatId,
          text,
          button: parts.button,
          link: orderLink(place, post.productId, post.code),
          messageId: post.messageId,
          hasPhoto: post.hasPhoto ?? false,
        }
  },
})

export const saveRefresh = internalMutation({
  args: {
    postId: v.id("channelPosts"),
    text: v.optional(v.string()),
    isGone: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const post = await ctx.db.get(args.postId)

    if (post?.status === "sent") {
      await ctx.db.patch(
        post._id,
        args.isGone ? { status: "gone" } : { text: args.text }
      )
    }
  },
})

/** Says "sold out" or the new price in a post that is already there. */
export const refresh = internalAction({
  args: { postId: v.id("channelPosts"), tries: v.optional(v.number()) },
  handler: async (ctx, args): Promise<void> => {
    const { postId } = args
    const edit = await ctx.runQuery(internal.system.channelPosts.getRefresh, {
      postId,
    })

    if (!edit) {
      return
    }

    const answer = await callTelegram(
      edit.botToken,
      edit.hasPhoto ? "editMessageCaption" : "editMessageText",
      {
        chat_id: edit.chatId,
        message_id: edit.messageId,
        ...(edit.hasPhoto
          ? { caption: edit.text }
          : {
              text: edit.text,
              link_preview_options: { is_disabled: true },
            }),
        parse_mode: "HTML",
        // Left out, the button goes away, which is what a sold-out post needs.
        reply_markup: keyboardOf(edit),
      }
    )

    if (answer.ok || /not modified/i.test(answer.description)) {
      await ctx.runMutation(internal.system.channelPosts.saveRefresh, {
        postId,
        text: edit.text,
      })
      return
    }

    if (
      /message to edit not found|message_id_invalid/i.test(answer.description)
    ) {
      await ctx.runMutation(internal.system.channelPosts.saveRefresh, {
        postId,
        isGone: true,
      })
      return
    }

    const tries = (args.tries ?? 0) + 1
    const wait = Number(answer.description.match(/retry after (\d+)/i)?.[1])

    if (tries < MAX_TRIES && !NOT_ALLOWED.test(answer.description)) {
      await ctx.scheduler.runAfter(
        Math.max(wait || 0, 30 * 4 ** (tries - 1)) * 1000,
        internal.system.channelPosts.refresh,
        { postId, tries }
      )
    } else {
      console.error("A channel post was not updated", answer.description)
    }
  },
})

/* ── one product a day ──────────────────────────────────────────────────── */

export const nextDailyTime = (hour: number, now = Date.now()) => {
  const today = startOfDay(dayOf(now)) + hour * HOUR_MS

  return today > now ? today : today + DAY_MS
}

/** On sale, with a photo, and not shown for the longest; never shown first. */
export const nextForDaily = async (ctx: Ctx, organizationId: string) => {
  const posts = await ctx.db
    .query("channelPosts")
    .withIndex("by_organization_id_and_send_at", (q) =>
      q.eq("organizationId", organizationId)
    )
    .order("desc")
    .take(POSTS_REMEMBERED)
  const shownAt = new Map<string, number>()

  for (const post of posts) {
    if (post.status !== "failed" && !shownAt.has(post.productId)) {
      shownAt.set(post.productId, post.sendAt)
    }
  }

  const before = Date.now() - DAILY_REST_DAYS * DAY_MS + HOUR_MS

  return (
    (await listProducts(ctx, organizationId))
      .map((product) => priceNow(product))
      .filter(
        (product) =>
          product.imageStorageId &&
          isOrderable(product) &&
          (shownAt.get(product._id) ?? 0) < before
      )
      .sort(
        (left, right) =>
          (shownAt.get(left._id) ?? 0) - (shownAt.get(right._id) ?? 0) ||
          left.createdAt - right.createdAt
      )[0] ?? null
  )
}

export const tick = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now()
    const due = await ctx.db
      .query("channelSettings")
      .withIndex("by_next_daily_at", (q) =>
        q.gt("nextDailyAt", 0).lte("nextDailyAt", now)
      )
      .take(50)

    for (const settings of due) {
      if (settings.dailyHour === undefined) {
        await ctx.db.patch(settings._id, { nextDailyAt: undefined })
        continue
      }

      await ctx.db.patch(settings._id, {
        nextDailyAt: nextDailyTime(settings.dailyHour, now),
      })

      // Hours late, after an outage: tomorrow's is soon enough.
      const isLate = settings.nextDailyAt! < now - 3 * HOUR_MS
      const product =
        settings.bot && !isLate
          ? await nextForDaily(ctx, settings.organizationId)
          : null

      if (product) {
        await schedulePost(ctx, {
          settings,
          product,
          words: settings.words,
          sendAt: now,
          isDaily: true,
        })
      }
    }

    await ctx.runMutation(internal.system.telegramChannel.startDueReads, {})
  },
})

/* ── somebody pressed the button ────────────────────────────────────────── */

/** What the bot answers, or null when the link is not one of this shop's. */
export const openInChat = internalMutation({
  args: {
    organizationId: v.string(),
    integrationId: v.id("telegramIntegrations"),
    chatId: v.string(),
    start: v.string(),
    languageCode: v.optional(v.string()),
  },
  handler: async (
    ctx,
    args
  ): Promise<{ text: string; photo: string | null } | null> => {
    const { organizationId, integrationId, chatId } = args
    const start = readStartParameter(args.start)
    const productId = start && ctx.db.normalizeId("products", start.productId)
    const product = productId ? await ctx.db.get(productId) : null

    if (!start || !product || product.organizationId !== organizationId) {
      return null
    }

    const { ok } = await checkRateLimit(ctx, "telegramMessageByChat", {
      key: `${organizationId}:${chatId}`,
    })

    if (!ok) {
      return null
    }

    const post = await ctx.db
      .query("channelPosts")
      .withIndex("by_code", (q) => q.eq("code", start.code))
      .first()
    const text = chatAfterPost(
      product,
      languageOfCode(args.languageCode) ?? post?.language ?? "uz",
      await sellsInChat(ctx, organizationId)
    )
    const contact = await ctx.db
      .query("telegramContacts")
      .withIndex("by_integration_id_and_chat_id", (q) =>
        q.eq("integrationId", integrationId).eq("chatId", chatId)
      )
      .unique()
    const conversation = contact?.activeConversationId
      ? await ctx.db.get(contact.activeConversationId)
      : null
    const isOpen = conversation && conversation.status !== "resolved"

    if (isOpen) {
      await saveMessage(ctx, components.agent, {
        threadId: conversation.threadId,
        message: { role: "assistant", content: text },
      })
    }

    await noteChannelVisit(ctx, {
      organizationId,
      visitor: telegramVisitor(integrationId, chatId),
      code: start.code,
      // A conversation begins with the customer's own words, and this joins it.
      carry: isOpen ? undefined : text,
    })

    return {
      text,
      photo:
        product.imageStorageId && isOrderable(product)
          ? await ctx.storage.getUrl(product.imageStorageId)
          : null,
    }
  },
})
