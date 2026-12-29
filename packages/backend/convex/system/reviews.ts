import { v } from "convex/values"
import { internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import {
  internalAction,
  internalMutation,
  internalQuery,
  type ActionCtx,
  type MutationCtx,
} from "../_generated/server"
import { DAY_MS, politeTime } from "../lib/autopilotRules"
import { wroteRecently } from "../lib/autopilotStore"
import { sniffImageMediaType } from "../lib/chatAttachments"
import { hashLinkToken, newLinkToken } from "../lib/courierLink"
import type { OrderUpdateLanguage } from "../lib/orderUpdates"
import { reachOrderCustomer } from "../lib/orderUpdateStore"
import { checkRateLimit } from "../lib/rateLimits"
import {
  BAD_STARS,
  cleanReviewText,
  defaultShownName,
  MAX_REVIEW_PHOTO_BYTES,
  MAX_REVIEW_PHOTOS,
  REVIEW_LINK_MS,
  reviewWeight,
} from "../lib/reviewRules"
import {
  getReviewSettings,
  listOrderReviews,
  openReviewLink,
  reviewableItems,
  writeReview,
} from "../lib/reviewStore"
import {
  badReviewAlert,
  REVIEW_TAPS,
  REVIEWS_BUTTON,
  reviewAskText,
  reviewStarsText,
} from "../lib/reviewTexts"
import { identifyBuyer, publishedPage } from "../lib/shopCheckoutStore"
import { listContactOrders } from "../lib/shopStore"
import { reviewAskReasonValidator } from "../lib/tables/reviews"
import { escapeTelegramHtml, getDashboardUrl } from "../lib/teamTelegram"
import { ordersOfBuyer } from "../public/shopCheckout"
import {
  customerLanguage,
  LOST_AFTER_MS,
  sendOnChannel,
  writeInChat,
  type SendOutcome,
} from "./orderUpdates"
import { shopUrl } from "./shopCheckout"
import { deliver } from "./teamAlerts"
import { callTelegram, telegramApiUrl } from "./telegram"

/**
 * Asking a customer about an order they have had for a day or more, and
 * hearing the answer in Telegram. `ask` runs once for a plan: it makes the
 * secret, `begin` decides in one transaction whether to write at all, and
 * `settle` notes how it went, so nobody is asked twice.
 */

/** Other automatic messages may hold the question back for this long. */
const GIVE_UP_MS = 10 * DAY_MS
/** The bad stars come first and the words after them. */
const WORDS_FIRST_MS = 90 * 1000
const KEEP_LOOSE_PHOTO_MS = DAY_MS
const MAX_LINKS_FROM_PAGE = 5
/** Room for a few photos chosen and taken away again. */
const SPARE_PHOTOS = 12

const reviewUrl = (token: string) =>
  new URL(`/review/${token}`, shopUrl("")).href

/* ── the link ───────────────────────────────────────────────────────────── */

const keepLink = async (
  ctx: MutationCtx,
  order: Doc<"orders">,
  hash: string,
  from: "message" | "page"
) => {
  if (from === "page") {
    const older = await ctx.db
      .query("reviewLinks")
      .withIndex("by_order_id_and_from", (q) =>
        q.eq("orderId", order._id).eq("from", "page")
      )
      .order("desc")
      .take(50)

    for (const link of older.slice(MAX_LINKS_FROM_PAGE - 1)) {
      await ctx.db.delete(link._id)
    }
  }

  await ctx.db.insert("reviewLinks", {
    organizationId: order.organizationId,
    orderId: order._id,
    hash,
    from,
    expiresAt: Date.now() + REVIEW_LINK_MS,
  })
}

/** For a customer who has already shown that this order is theirs. */
export const addLink = internalMutation({
  args: { orderId: v.id("orders"), hash: v.string() },
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId)

    if (order) {
      await keepLink(ctx, order, args.hash, "page")
    }
  },
})

/** The way in from "your orders" on the shop page. */
export const linkFromOrder = internalMutation({
  args: {
    slug: v.string(),
    token: v.string(),
    initData: v.optional(v.string()),
    number: v.number(),
    hash: v.string(),
  },
  handler: async (ctx, args): Promise<boolean> => {
    const page = await publishedPage(ctx, args.slug)
    const buyer = page
      ? await identifyBuyer(ctx, page.organizationId, args)
      : null

    if (!page || !buyer || buyer === "expired") {
      return false
    }

    const order = (await ordersOfBuyer(ctx, page.organizationId, buyer)).find(
      (item) => item.number === args.number
    )

    if (
      order?.status !== "delivered" ||
      !(await getReviewSettings(ctx, page.organizationId)).asking ||
      !(await checkRateLimit(ctx, "reviewLinkByOrder", { key: order._id })).ok
    ) {
      return false
    }

    await keepLink(ctx, order, args.hash, "page")

    return true
  },
})

/* ── asking ─────────────────────────────────────────────────────────────── */

const starButtons = (askId: Id<"reviewAsks">, index: number, chosen?: number) =>
  [1, 2, 3, 4, 5].map((stars) => ({
    text: `${stars === chosen ? "✓ " : ""}${stars} ★`,
    callback_data: `star:${askId}:${index}:${stars}`,
  }))

type Plan = {
  conversationId: Id<"conversations">
  text: string
} & (
  | {
      kind: "link"
      channel: "telegram" | "instagram" | "whatsapp"
      channelContactId: string
    }
  | {
      kind: "stars"
      integrationId: Id<"telegramIntegrations">
      botToken: string
      chatId: string
      /** Set while the bot's webhook does not deliver button taps yet. */
      webhook: { url: string; secret: string } | null
    }
)

/** Another message of ours went to them less than a day ago. */
const heardFromUs = async (ctx: MutationCtx, ask: Doc<"reviewAsks">) => {
  const since = Date.now() - DAY_MS
  const { contactSessionId } = ask

  if (await wroteRecently(ctx, ask, Date.now())) {
    return true
  }

  const [conversations, broadcast, orders] = await Promise.all([
    ctx.db
      .query("conversations")
      .withIndex("by_contact_session_id", (q) =>
        q.eq("contactSessionId", contactSessionId)
      )
      .order("desc")
      .take(3),
    ctx.db
      .query("broadcastRecipients")
      .withIndex("by_contact_session_id", (q) =>
        q.eq("contactSessionId", contactSessionId)
      )
      .order("desc")
      .first(),
    listContactOrders(ctx, contactSessionId, 3),
  ])

  if (
    (broadcast?.sentAt ?? 0) > since ||
    conversations.some((item) => (item.ratingAskedAt ?? 0) > since)
  ) {
    return true
  }

  const updates = await Promise.all(
    orders.map((order) =>
      ctx.db
        .query("orderUpdates")
        .withIndex("by_order_id_and_kind", (q) => q.eq("orderId", order._id))
        .take(5)
    )
  )

  return updates
    .flat()
    .some((update) => update.status === "sent" && update.updatedAt > since)
}

export const begin = internalMutation({
  args: {
    askId: v.id("reviewAsks"),
    attempt: v.number(),
    link: v.string(),
    hash: v.string(),
  },
  handler: async (ctx, args): Promise<Plan | null> => {
    const ask = await ctx.db.get(args.askId)

    if (ask?.status !== "waiting" || ask.attempt !== args.attempt) {
      return null
    }

    const order = await ctx.db.get(ask.orderId)
    const settings = await getReviewSettings(ctx, ask.organizationId)

    // Switched off, not delivered after all, or they have already said it.
    if (
      !settings.asking ||
      order?.status !== "delivered" ||
      (await listOrderReviews(ctx, ask.orderId)).length > 0
    ) {
      await ctx.db.delete(ask._id)
      return null
    }

    const now = Date.now()

    if (await heardFromUs(ctx, ask)) {
      if (now > ask.deliveredAt + settings.afterDays * DAY_MS + GIVE_UP_MS) {
        await ctx.db.patch(ask._id, {
          status: "skipped",
          reason: "busy",
          at: now,
        })
        return null
      }

      const attempt = ask.attempt + 1
      await ctx.db.patch(ask._id, { attempt })
      await ctx.scheduler.runAt(
        politeTime(now + DAY_MS),
        internal.system.reviews.ask,
        { askId: ask._id, attempt }
      )
      return null
    }

    const reach = await reachOrderCustomer(ctx, order, now)

    if ("reason" in reach) {
      await ctx.db.patch(ask._id, {
        status: "skipped",
        reason: reach.reason,
        at: now,
      })
      return null
    }

    const { conversation, session, channelContactId } = reach
    const language = await customerLanguage(ctx, conversation, session)

    if (!channelContactId) {
      const text = reviewAskText(language, order.customerName, args.link)

      await keepLink(ctx, order, args.hash, "message")
      await writeInChat(ctx, conversation._id, text)
      await ctx.db.patch(ask._id, { status: "sent", language, at: now })
      return null
    }

    const contact =
      order.channel === "telegram"
        ? await ctx.db.get(channelContactId as Id<"telegramContacts">)
        : null
    const bot = contact ? await ctx.db.get(contact.integrationId) : null
    let plan: Plan

    if (contact && bot && (bot.acceptsTaps || bot.webhookUrl)) {
      plan = {
        kind: "stars",
        conversationId: conversation._id,
        text: reviewStarsText(
          language,
          order.customerName,
          reviewableItems(order)[0]!.name
        ),
        integrationId: bot._id,
        botToken: bot.botToken,
        chatId: contact.chatId,
        webhook: bot.acceptsTaps
          ? null
          : { url: bot.webhookUrl!, secret: bot.webhookSecret },
      }
    } else {
      await keepLink(ctx, order, args.hash, "message")
      plan = {
        kind: "link",
        conversationId: conversation._id,
        channel: order.channel as "telegram" | "instagram" | "whatsapp",
        channelContactId,
        text: reviewAskText(language, order.customerName, args.link),
      }
    }

    await ctx.db.patch(ask._id, {
      status: "sending",
      language,
      // The shop reads the inbox, and whoever has the link writes as the
      // customer, so it is not written down there.
      text: plan.text.replace(args.link, reviewUrl("…").replace(/%.*/, "…")),
      at: now,
    })
    await ctx.scheduler.runAfter(
      LOST_AFTER_MS,
      internal.system.reviews.settle,
      {
        askId: ask._id,
        conversationId: conversation._id,
        sent: false,
        reason: "unsure",
      }
    )

    return plan
  },
})

const sendStars = async (
  ctx: ActionCtx,
  askId: Id<"reviewAsks">,
  plan: Extract<Plan, { kind: "stars" }>
): Promise<SendOutcome> => {
  // Bots connected before there were buttons only pass on messages.
  if (plan.webhook) {
    const updated = await callTelegram(plan.botToken, "setWebhook", {
      url: plan.webhook.url,
      secret_token: plan.webhook.secret,
      allowed_updates: ["message", "edited_message", "callback_query"],
    })

    if (!updated.ok) {
      return { sent: false, reason: "refused", error: updated.description }
    }

    await ctx.runMutation(internal.system.ratings.markAcceptsTaps, {
      integrationId: plan.integrationId,
    })
  }

  const sent = await callTelegram(plan.botToken, "sendMessage", {
    chat_id: plan.chatId,
    text: plan.text,
    reply_markup: { inline_keyboard: [starButtons(askId, 0)] },
  })

  return sent.ok
    ? { sent: true }
    : {
        sent: false,
        reason: /blocked by the user|user is deactivated/i.test(
          sent.description
        )
          ? "blocked"
          : "refused",
        error: sent.description,
      }
}

export const ask = internalAction({
  args: { askId: v.id("reviewAsks"), attempt: v.number() },
  handler: async (ctx, args): Promise<void> => {
    const token = newLinkToken()
    const plan: Plan | null = await ctx.runMutation(
      internal.system.reviews.begin,
      {
        ...args,
        link: reviewUrl(token),
        hash: (await hashLinkToken(token))!,
      }
    )

    if (!plan) {
      return
    }

    const outcome =
      plan.kind === "stars"
        ? await sendStars(ctx, args.askId, plan)
        : await sendOnChannel(ctx, plan)

    await ctx.runMutation(internal.system.reviews.settle, {
      askId: args.askId,
      conversationId: plan.conversationId,
      ...outcome,
    })
  },
})

export const settle = internalMutation({
  args: {
    askId: v.id("reviewAsks"),
    conversationId: v.id("conversations"),
    sent: v.boolean(),
    reason: v.optional(reviewAskReasonValidator),
    error: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const ask = await ctx.db.get(args.askId)

    if (ask?.status !== "sending") {
      return
    }

    if (args.sent && ask.text) {
      await writeInChat(ctx, args.conversationId, ask.text)
    }

    await ctx.db.patch(ask._id, {
      status: args.sent ? "sent" : "failed",
      reason: args.sent ? undefined : (args.reason ?? "refused"),
      error: args.error,
    })
  },
})

/* ── answers in Telegram ────────────────────────────────────────────────── */

const askOfChat = async (
  ctx: Pick<MutationCtx, "db">,
  args: { integrationId: Id<"telegramIntegrations">; chatId: string }
) => {
  const contact = await ctx.db
    .query("telegramContacts")
    .withIndex("by_integration_id_and_chat_id", (q) =>
      q.eq("integrationId", args.integrationId).eq("chatId", args.chatId)
    )
    .unique()

  return (ask: Doc<"reviewAsks"> | null) =>
    contact &&
    ask?.contactSessionId === contact.contactSessionId &&
    ask.organizationId === contact.organizationId
      ? ask
      : null
}

type TapResult = {
  outcome: "saved" | "too_late" | "not_delivered"
  language: OrderUpdateLanguage
  orderId: Id<"orders">
  /** The next product to rate; null when all of them are. */
  next: { index: number; name: string } | null
  isOnlyOne: boolean
  /** Set once: what to ask a few words about. */
  words: { name: string; isBad: boolean } | null
}

export const recordTap = internalMutation({
  args: {
    integrationId: v.id("telegramIntegrations"),
    chatId: v.string(),
    askId: v.string(),
    index: v.number(),
    stars: v.number(),
  },
  handler: async (ctx, args): Promise<TapResult | null> => {
    const id = ctx.db.normalizeId("reviewAsks", args.askId)
    const ask = (await askOfChat(ctx, args))(id ? await ctx.db.get(id) : null)
    const order = ask ? await ctx.db.get(ask.orderId) : null
    const items = order ? reviewableItems(order) : []
    const item = items[args.index]

    if (
      !ask ||
      !order ||
      !item ||
      !(await checkRateLimit(ctx, "reviewPageByOrder", { key: order._id })).ok
    ) {
      return null
    }

    const old = (await listOrderReviews(ctx, order._id)).find(
      (review) => review.productId === item.productId
    )
    const outcome = await writeReview(
      ctx,
      order,
      {
        productId: item.productId,
        stars: args.stars,
        ...(old?.text ? { text: old.text } : {}),
        photos: old?.photos ?? [],
        shownName: old?.shownName ?? defaultShownName(order.customerName),
      },
      WORDS_FIRST_MS
    )
    const reviews = await listOrderReviews(ctx, order._id)
    const starsOf = (productId: Id<"products">) =>
      reviews.find((review) => review.productId === productId)?.stars
    const index = items.findIndex(
      ({ productId }) => starsOf(productId) === undefined
    )
    let words: TapResult["words"] = null

    if (outcome === "saved" && index === -1 && !ask.wordsProductId) {
      const [worst] = [...items].sort(
        (left, right) => starsOf(left.productId)! - starsOf(right.productId)!
      )

      await ctx.db.patch(ask._id, { wordsProductId: worst!.productId })
      words = {
        name: worst!.name,
        isBad: starsOf(worst!.productId)! <= BAD_STARS,
      }
    }

    return {
      outcome,
      language: ask.language ?? "uz",
      orderId: order._id,
      next: index === -1 ? null : { index, name: items[index]!.name },
      isOnlyOne: items.length === 1,
      words,
    }
  },
})

export const noteWordsMessage = internalMutation({
  args: { askId: v.id("reviewAsks"), messageId: v.number() },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.askId, { wordsMessageId: args.messageId })
  },
})

/** Anybody can send a webhook a tap that is not ours; those do nothing. */
const parseTap = (data: unknown) => {
  const match =
    typeof data === "string"
      ? data.match(/^star:([a-z0-9]{1,48}):(\d{1,2}):([1-5])$/)
      : null

  return (
    match && {
      askId: match[1]!,
      index: Number(match[2]),
      stars: Number(match[3]),
    }
  )
}

export const handleTelegramTap = internalAction({
  args: { integrationId: v.id("telegramIntegrations"), tap: v.any() },
  handler: async (ctx, args): Promise<void> => {
    const tap = args.tap as {
      id?: string
      data?: string
      message?: { message_id?: number; chat?: { id?: number | string } }
    }
    const chatId = tap.message?.chat?.id
    const bot: Doc<"telegramIntegrations"> | null = await ctx.runQuery(
      (internal as any).system.telegram.getIntegrationById,
      { integrationId: args.integrationId }
    )
    const chosen = parseTap(tap.data)

    if (!bot?.isEnabled || !tap.id) {
      return
    }

    const result: TapResult | null =
      chosen && chatId !== undefined
        ? await ctx.runMutation(internal.system.reviews.recordTap, {
            integrationId: args.integrationId,
            chatId: String(chatId),
            ...chosen,
          })
        : null
    const words = result && REVIEW_TAPS[result.language]

    // Always answered, or the button keeps spinning on the customer's screen.
    await callTelegram(bot.botToken, "answerCallbackQuery", {
      callback_query_id: tap.id,
      ...(words && result.outcome !== "saved" ? { text: words.tooLate } : {}),
    })

    if (!result || !words || !chosen || result.outcome !== "saved") {
      return
    }

    const askId = chosen.askId as Id<"reviewAsks">
    const message = { chat_id: chatId, message_id: tap.message?.message_id }

    if (result.next) {
      await callTelegram(bot.botToken, "editMessageText", {
        ...message,
        text: words.next(result.next.name),
        reply_markup: {
          inline_keyboard: [starButtons(askId, result.next.index)],
        },
      })
      return
    }

    const token = newLinkToken()
    await ctx.runMutation(internal.system.reviews.addLink, {
      orderId: result.orderId,
      hash: (await hashLinkToken(token))!,
    })
    await callTelegram(bot.botToken, "editMessageText", {
      ...message,
      text: words.thanks,
      reply_markup: {
        inline_keyboard: [
          ...(result.isOnlyOne ? [starButtons(askId, 0, chosen.stars)] : []),
          [{ text: words.open, url: reviewUrl(token) }],
        ],
      },
    })

    if (result.words) {
      const { name, isBad } = result.words
      const prompt = await callTelegram<{ message_id?: number }>(
        bot.botToken,
        "sendMessage",
        {
          chat_id: chatId,
          text: isBad ? words.wordsBad(name) : words.words(name),
          disable_notification: true,
          // Opens the reply box: only an answer to this very message becomes a
          // review, so an ordinary question still reaches the assistant.
          reply_markup: {
            force_reply: true,
            input_field_placeholder: words.placeholder,
          },
        }
      )

      if (prompt.ok && prompt.result?.message_id) {
        await ctx.runMutation(internal.system.reviews.noteWordsMessage, {
          askId,
          messageId: prompt.result.message_id,
        })
      }
    }
  },
})

type WordsFor = {
  askId: Id<"reviewAsks">
  language: OrderUpdateLanguage
  photos: number
}

export const findWordsAsk = internalQuery({
  args: {
    integrationId: v.id("telegramIntegrations"),
    chatId: v.string(),
    messageId: v.number(),
  },
  handler: async (ctx, args): Promise<WordsFor | null> => {
    const contact = await ctx.db
      .query("telegramContacts")
      .withIndex("by_integration_id_and_chat_id", (q) =>
        q.eq("integrationId", args.integrationId).eq("chatId", args.chatId)
      )
      .unique()
    const ask = contact
      ? (
          await ctx.db
            .query("reviewAsks")
            .withIndex("by_contact_session_id_and_at", (q) =>
              q.eq("contactSessionId", contact.contactSessionId)
            )
            .order("desc")
            .take(10)
        ).find((item) => item.wordsMessageId === args.messageId)
      : undefined

    if (!ask) {
      return null
    }

    const review = (await listOrderReviews(ctx, ask.orderId)).find(
      (item) => item.productId === ask.wordsProductId
    )

    return {
      askId: ask._id,
      language: ask.language ?? "uz",
      photos: review?.photos.length ?? 0,
    }
  },
})

export const addWords = internalMutation({
  args: {
    askId: v.id("reviewAsks"),
    text: v.optional(v.string()),
    storageId: v.optional(v.id("_storage")),
  },
  handler: async (ctx, args): Promise<"saved" | "too_late" | "full"> => {
    const ask = await ctx.db.get(args.askId)
    const order = ask ? await ctx.db.get(ask.orderId) : null
    const review = order
      ? (await listOrderReviews(ctx, order._id)).find(
          (item) => item.productId === ask!.wordsProductId
        )
      : undefined
    const isFull =
      args.storageId !== undefined &&
      (review?.photos.length ?? 0) >= MAX_REVIEW_PHOTOS
    const outcome =
      order && review && !isFull
        ? await writeReview(ctx, order, {
            productId: review.productId,
            stars: review.stars,
            text: cleanReviewText(
              [review.text, args.text].filter(Boolean).join("\n")
            ),
            photos: args.storageId
              ? [...review.photos, args.storageId]
              : review.photos,
            shownName: review.shownName,
          })
        : "too_late"

    if (args.storageId) {
      if (outcome === "saved") {
        await ctx.db.insert("reviewPhotos", {
          organizationId: order!.organizationId,
          orderId: order!._id,
          storageId: args.storageId,
        })
      } else {
        await ctx.storage.delete(args.storageId)
      }
    }

    return isFull ? "full" : outcome === "saved" ? "saved" : "too_late"
  },
})

/** The largest size Telegram made of a photo that we also take. */
const downloadPhoto = async (
  botToken: string,
  sizes: Array<{ file_id: string; file_size?: number }>
) => {
  const best = [...sizes]
    .reverse()
    .find((size) => (size.file_size ?? 0) <= MAX_REVIEW_PHOTO_BYTES)
  const file = best
    ? await callTelegram<{ file_path?: string }>(botToken, "getFile", {
        file_id: best.file_id,
      })
    : null

  if (!file?.ok || !file.result?.file_path) {
    return null
  }

  try {
    const response = await fetch(
      telegramApiUrl(botToken, file.result.file_path).replace(
        "/bot",
        "/file/bot"
      )
    )
    const data = response.ok ? await response.arrayBuffer() : null

    return data &&
      data.byteLength <= MAX_REVIEW_PHOTO_BYTES &&
      sniffImageMediaType(data) === "image/jpeg"
      ? data
      : null
  } catch {
    // The address holds the bot's token, so the error is not written down.
    return null
  }
}

/** True when this message was the words of a review, and nobody else's. */
export const takeTelegramWords = internalAction({
  args: { integrationId: v.id("telegramIntegrations"), message: v.any() },
  handler: async (ctx, args): Promise<boolean> => {
    const message = args.message as {
      text?: string
      caption?: string
      media_group_id?: string
      photo?: Array<{ file_id: string; file_size?: number }>
      chat?: { id?: number | string }
      reply_to_message?: { message_id?: number }
    }
    const text = (message.text ?? message.caption)?.trim()
    const chatId = message.chat?.id
    const messageId = message.reply_to_message?.message_id

    // A question is for the assistant, whatever it was typed under.
    if (
      chatId === undefined ||
      messageId === undefined ||
      (!text && !message.photo?.length) ||
      (message.text && /\?|^\//.test(message.text))
    ) {
      return false
    }

    const found: WordsFor | null = await ctx.runQuery(
      internal.system.reviews.findWordsAsk,
      { integrationId: args.integrationId, chatId: String(chatId), messageId }
    )
    const bot: Doc<"telegramIntegrations"> | null = found
      ? await ctx.runQuery(
          (internal as any).system.telegram.getIntegrationById,
          { integrationId: args.integrationId }
        )
      : null

    if (!found || !bot?.isEnabled) {
      return false
    }

    const photo = message.photo?.length
      ? await downloadPhoto(bot.botToken, message.photo)
      : null

    if (!photo && !text) {
      return false
    }

    const outcome: "saved" | "too_late" | "full" = await ctx.runMutation(
      internal.system.reviews.addWords,
      {
        askId: found.askId,
        ...(text ? { text } : {}),
        ...(photo
          ? {
              storageId: await ctx.storage.store(
                new Blob([photo], { type: "image/jpeg" })
              ),
            }
          : {}),
      }
    )
    const words = REVIEW_TAPS[found.language]

    // An album arrives as one message per photo; one thank you is enough.
    if (!message.media_group_id || found.photos === 0) {
      await callTelegram(bot.botToken, "sendMessage", {
        chat_id: chatId,
        text:
          outcome === "saved"
            ? words.saved
            : outcome === "full"
              ? words.full
              : words.tooLate,
        disable_notification: true,
      })
    }

    return true
  },
})

/* ── photos from the page ───────────────────────────────────────────────── */

/** Whether an order still takes a photo, counted before the photo is kept. */
export const admitPhoto = internalMutation({
  args: { hash: v.string() },
  handler: async (
    ctx,
    args
  ): Promise<{
    status: "gone" | "expired" | "busy" | "full" | "ok"
    orderId?: Id<"orders">
  }> => {
    const opened = await openReviewLink(ctx, args.hash, "reviewPhotoByOrder")

    if (opened.status !== "ok") {
      return { status: opened.status }
    }

    const { order } = opened
    const most =
      reviewableItems(order).length * MAX_REVIEW_PHOTOS + SPARE_PHOTOS
    const photos = await ctx.db
      .query("reviewPhotos")
      .withIndex("by_order_id", (q) => q.eq("orderId", order._id))
      .take(most)

    return photos.length < most
      ? { status: "ok", orderId: order._id }
      : { status: "full" }
  },
})

export const keepPhoto = internalMutation({
  args: { orderId: v.id("orders"), storageId: v.id("_storage") },
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId)

    if (!order) {
      await ctx.storage.delete(args.storageId)
      return
    }

    const photoId = await ctx.db.insert("reviewPhotos", {
      organizationId: order.organizationId,
      orderId: order._id,
      storageId: args.storageId,
    })
    await ctx.scheduler.runAfter(
      KEEP_LOOSE_PHOTO_MS,
      internal.system.reviews.dropLoosePhoto,
      { photoId }
    )
  },
})

/** Chosen on the page, and then the review was never sent. */
export const dropLoosePhoto = internalMutation({
  args: { photoId: v.id("reviewPhotos") },
  handler: async (ctx, args) => {
    const photo = await ctx.db.get(args.photoId)

    if (
      photo &&
      !(await listOrderReviews(ctx, photo.orderId)).some((review) =>
        review.photos.includes(photo.storageId)
      )
    ) {
      await ctx.db.delete(photo._id)
      await ctx.storage.delete(photo.storageId)
    }
  },
})

/* ── a bad one goes to the team ─────────────────────────────────────────── */

type BadReview = {
  organizationId: string
  conversationId: Id<"conversations">
  number: number
  name: string
  phone: string
  items: Array<{ name: string; stars: number; text?: string }>
}

export const getBadReview = internalQuery({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args): Promise<BadReview | null> => {
    const order = await ctx.db.get(args.orderId)
    const bad = (await listOrderReviews(ctx, args.orderId)).filter(
      (review) => review.stars <= BAD_STARS
    )

    return order && bad.length
      ? {
          organizationId: order.organizationId,
          conversationId: order.conversationId,
          number: order.number,
          name: order.customerName,
          phone: order.phone,
          items: bad.map(({ productName, stars, text }) => ({
            name: productName,
            stars,
            ...(text ? { text } : {}),
          })),
        }
      : null
  },
})

export const alertBad = internalAction({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args): Promise<void> => {
    const bad: BadReview | null = await ctx.runQuery(
      internal.system.reviews.getBadReview,
      args
    )

    if (!bad) {
      return
    }

    await deliver(ctx, {
      organizationId: bad.organizationId,
      alertType: "order",
      preference: "order",
      conversationId: bad.conversationId,
      build: (_copy, language) => ({
        html: badReviewAlert(language, {
          number: bad.number,
          name: escapeTelegramHtml(bad.name),
          phone: escapeTelegramHtml(bad.phone),
          items: bad.items.map((item) => ({
            ...item,
            name: escapeTelegramHtml(item.name),
            ...(item.text ? { text: escapeTelegramHtml(item.text) } : {}),
          })),
        }),
        buttons: [
          [
            {
              text: REVIEWS_BUTTON[language],
              url: `${getDashboardUrl()}/reviews`,
            },
          ],
        ],
      }),
    })
  },
})

/* ── checking the sums ──────────────────────────────────────────────────── */

/** Adds up a product's reviews again; both must be the same. */
export const recount = internalQuery({
  args: { productId: v.id("products") },
  handler: async (ctx, args) => {
    const product = await ctx.db.get(args.productId)
    const weights = (
      await ctx.db
        .query("reviews")
        .withIndex("by_product_id_and_status_and_written_at", (q) =>
          q.eq("productId", args.productId)
        )
        .take(8000)
    ).map(reviewWeight)

    return {
      kept: {
        stars: product?.ratingSum ?? 0,
        count: product?.ratingCount ?? 0,
      },
      counted: {
        stars: weights.reduce((sum, { stars }) => sum + stars, 0),
        count: weights.reduce((sum, { count }) => sum + count, 0),
      },
    }
  },
})
