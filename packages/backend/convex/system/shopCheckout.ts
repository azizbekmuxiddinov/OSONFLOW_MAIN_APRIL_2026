import { createThread, listMessages, saveMessage } from "@convex-dev/agent"
import { ConvexError, v } from "convex/values"
import { components, internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import {
  internalAction,
  internalMutation,
  internalQuery,
  type ActionCtx,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server"
import { KNOWN_VISITOR_SESSION_MS } from "../constants"
import { extractAgentMessageText } from "../lib/agentMessageText"
import { orderSentences } from "../lib/chatSentences"
import { ORDER_UPDATE_LANGUAGES } from "../lib/orderUpdates"
import type { Quote } from "../lib/shop"
import { noteChannelVisit } from "../lib/channelHooks"
import { orderMessage } from "../lib/shopCheckoutText"
import {
  buyerKey,
  getCheckoutSettings,
  getTelegramIntegration,
  listCheckouts,
  saveCheckoutSettings,
  type Buyer,
} from "../lib/shopCheckoutStore"
import { sendOnChannel, writeInChat } from "./orderUpdates"
import { callTelegram } from "./telegram"

/**
 * An order from the shop page becomes an ordinary one: it has a contact, a
 * conversation in the inbox and an alert to the team. The conversation is
 * opened by the order itself, never by somebody looking around.
 */

/** A browser keeps its orders this long; the shop can write to it meanwhile. */
const BROWSER_CONTACT_MS = KNOWN_VISITOR_SESSION_MS
const MESSAGES_SHOWN = 3

/** Why `place` rolled everything back; read by the public function. */
export type NotPlaced = {
  code: "NOT_PLACED"
  duplicate?: { number: number; total: number }
  isCodeRefused?: boolean
  isChanged?: boolean
}

const languageValidator = v.union(
  v.literal("en"),
  v.literal("uz"),
  v.literal("ru")
)

const buyerValidator = v.union(
  v.object({ kind: v.literal("browser"), key: v.string() }),
  v.object({
    kind: v.literal("telegram"),
    integrationId: v.id("telegramIntegrations"),
    user: v.object({
      id: v.string(),
      firstName: v.optional(v.string()),
      lastName: v.optional(v.string()),
      username: v.optional(v.string()),
      languageCode: v.optional(v.string()),
    }),
  })
)

type Chat = { conversationId: Id<"conversations">; threadId: string }

/** The same browser ordering for the same phone goes on in the same chat. */
const findBrowserContact = async (
  ctx: MutationCtx,
  organizationId: string,
  buyer: Buyer,
  phone: string
) => {
  for (const { orderId } of await listCheckouts(
    ctx,
    organizationId,
    buyer,
    5
  )) {
    const order = await ctx.db.get(orderId)
    const session =
      order?.phone === phone ? await ctx.db.get(order.contactSessionId) : null

    if (session?.organizationId === organizationId) {
      return session
    }
  }

  return null
}

const openBrowserChat = async (
  ctx: MutationCtx,
  args: {
    organizationId: string
    buyer: Extract<Buyer, { kind: "browser" }>
    name: string
    phone: string
    language: "en" | "uz" | "ru"
    slug: string
  }
): Promise<Chat> => {
  const known = await findBrowserContact(
    ctx,
    args.organizationId,
    args.buyer,
    args.phone
  )
  const expiresAt = Date.now() + BROWSER_CONTACT_MS

  if (known) {
    const recent = await ctx.db
      .query("conversations")
      .withIndex("by_contact_session_id", (q) =>
        q.eq("contactSessionId", known._id)
      )
      .order("desc")
      .take(5)
    const open = recent.find(
      (conversation) =>
        conversation.status !== "resolved" &&
        !conversation.isArchived &&
        conversation.source !== "workflow"
    )

    await ctx.db.patch(known._id, { name: args.name, expiresAt })

    if (open) {
      return { conversationId: open._id, threadId: open.threadId }
    }
  }

  let contactSessionId = known?._id

  if (!contactSessionId) {
    contactSessionId = (await ctx.runMutation(
      internal.public.contactSessions.createAnonymousRecord,
      {
        organizationId: args.organizationId,
        name: args.name,
        metadata: {
          source: "shop_page",
          visitorId: args.buyer.key.slice(0, 24),
          language: args.language,
          currentUrl: shopUrl(args.slug),
        },
      }
    )) as Id<"contactSessions">
    await ctx.db.patch(contactSessionId, { expiresAt })
  }

  const threadId = await createThread(ctx, components.agent, {
    userId: args.organizationId,
  })
  const now = Date.now()
  const conversationId = await ctx.db.insert("conversations", {
    contactSessionId,
    status: "unresolved",
    organizationId: args.organizationId,
    threadId,
    assignedToId: null,
    assignedToName: null,
    assignedAt: null,
    contactLastReadAt: now,
    lastCustomerMessageAt: null,
    lastOperatorMessageAt: null,
    unreadForContactCount: 0,
    unreadForOperatorCount: 0,
    source: "widget",
  })

  await ctx.runMutation(
    (internal as any).system.integrationWebhooks.dispatchEvent,
    {
      organizationId: args.organizationId,
      eventType: "conversation.created",
      payload: {
        conversationId,
        threadId,
        contactSessionId,
        status: "unresolved",
        source: "shop_page",
      },
    }
  )

  return { conversationId, threadId }
}

const speechIn = (language: "en" | "uz" | "ru") => ({
  language,
  isCyrillicUzbek: false,
})

/**
 * All of it or none of it: when the order cannot be placed this throws, which
 * takes back the contact and the conversation made for it.
 */
export const place = internalMutation({
  args: {
    organizationId: v.string(),
    buyer: buyerValidator,
    key: v.string(),
    items: v.array(
      v.object({
        product: v.string(),
        option: v.optional(v.string()),
        quantity: v.number(),
      })
    ),
    agreedTotal: v.number(),
    quote: v.any(),
    details: v.object({
      name: v.string(),
      phone: v.string(),
      address: v.string(),
      note: v.optional(v.string()),
    }),
    promoCode: v.optional(v.string()),
    useBonus: v.boolean(),
    monthlyMonths: v.optional(v.number()),
    language: languageValidator,
    slug: v.string(),
    /** The post in the shop's channel they came from, as their link says. */
    fromPost: v.optional(v.string()),
  },
  handler: async (
    ctx,
    args
  ): Promise<{
    status: "placed"
    number: number
    total: number
    bonusToEarn?: number
  }> => {
    const { organizationId, buyer, details, language } = args
    const chat: Chat =
      buyer.kind === "telegram"
        ? await ctx.runMutation(
            (internal as any).system.telegram.getOrCreateTelegramConversation,
            {
              integrationId: buyer.integrationId,
              chatId: buyer.user.id,
              userId: buyer.user.id,
              username: buyer.user.username,
              languageCode: buyer.user.languageCode,
              firstName: buyer.user.firstName,
              lastName: buyer.user.lastName,
            }
          )
        : await openBrowserChat(ctx, {
            organizationId,
            buyer,
            name: details.name,
            phone: details.phone,
            language,
            slug: args.slug,
          })

    if (args.fromPost) {
      const conversation = await ctx.db.get(chat.conversationId)

      if (conversation) {
        await noteChannelVisit(ctx, {
          organizationId,
          visitor: conversation.contactSessionId,
          code: args.fromPost,
        })
      }
    }

    const result = await ctx.runMutation(internal.system.shop.placeOrder, {
      organizationId,
      items: args.items,
      threadId: chat.threadId,
      agreedTotal: args.agreedTotal,
      customerName: details.name,
      phone: details.phone,
      address: details.address,
      note: details.note,
      promoCode: args.promoCode,
      ...(args.useBonus ? { useBonus: true } : {}),
      monthlyMonths: args.monthlyMonths,
      source: buyer.kind === "telegram" ? "telegram_app" : "shop_page",
    })

    if (result.status !== "placed") {
      throw new ConvexError({
        code: "NOT_PLACED",
        ...(result.status === "duplicate"
          ? { duplicate: { number: result.number, total: result.total } }
          : result.status === "changed"
            ? result.codeProblem
              ? { isCodeRefused: true }
              : { isChanged: true }
            : {}),
      } satisfies NotPlaced)
    }

    const conversation = (await ctx.db.get(chat.conversationId))!
    const order = (await ctx.db
      .query("orders")
      .withIndex("by_organization_id_and_number", (q) =>
        q.eq("organizationId", organizationId).eq("number", result.number)
      )
      .unique())!
    const now = Date.now()

    await ctx.db.insert("shopCheckouts", {
      organizationId,
      buyer: buyerKey(buyer),
      key: args.key,
      orderId: order._id,
      createdAt: now,
    })
    await saveMessage(ctx, components.agent, {
      threadId: chat.threadId,
      prompt: orderMessage(language, args.quote as Quote, details),
    })
    // Not `touchCustomerMessage`: that would also have a follow-up ask, hours
    // later, whether they still want what they have already ordered.
    await ctx.db.patch(conversation._id, {
      lastCustomerMessageAt: now,
      firstCustomerMessageAt: conversation.firstCustomerMessageAt ?? now,
      unreadForOperatorCount: (conversation.unreadForOperatorCount ?? 0) + 1,
    })

    const text = orderSentences(speechIn(language)).placed(
      result.number,
      result.total,
      { monthlyAsk: result.monthlyAsk }
    )

    if (buyer.kind === "telegram") {
      await ctx.scheduler.runAfter(
        0,
        internal.system.shopCheckout.sendReceipt,
        { orderId: order._id, conversationId: conversation._id, text }
      )
    } else {
      await writeInChat(ctx, conversation._id, text)
    }

    return {
      status: "placed",
      number: result.number,
      total: result.total,
      ...(result.bonusToEarn ? { bonusToEarn: result.bonusToEarn } : {}),
    }
  },
})

/** The order's number in the customer's own chat with the bot, to keep. */
export const sendReceipt = internalAction({
  args: {
    orderId: v.id("orders"),
    conversationId: v.id("conversations"),
    text: v.string(),
  },
  handler: async (ctx, args) => {
    const contact: Doc<"telegramContacts"> | null = await ctx.runQuery(
      internal.system.shopCheckout.getReceiptContact,
      { orderId: args.orderId }
    )

    if (!contact) {
      return
    }

    const outcome = await sendOnChannel(ctx, {
      channel: "telegram",
      channelContactId: contact._id,
      text: args.text,
    })

    if (outcome.sent) {
      await ctx.runMutation(internal.system.shopCheckout.noteReceipt, {
        conversationId: args.conversationId,
        text: args.text,
      })
    } else {
      // Somebody who came by a link may never have allowed the bot to write.
      console.warn("Shop receipt not sent", outcome.error)
    }
  },
})

export const getReceiptContact = internalQuery({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId)

    return order
      ? await ctx.db
          .query("telegramContacts")
          .withIndex("by_contact_session_id", (q) =>
            q.eq("contactSessionId", order.contactSessionId)
          )
          .first()
      : null
  },
})

export const noteReceipt = internalMutation({
  args: { conversationId: v.id("conversations"), text: v.string() },
  handler: async (ctx, args) =>
    await writeInChat(ctx, args.conversationId, args.text),
})

/* ── what the shop wrote back ───────────────────────────────────────────── */

/** Our own "order accepted" lines, which the page already shows as a screen. */
export const placedReceipts = (orders: Doc<"orders">[]) =>
  new Set(
    orders.flatMap((order) =>
      ORDER_UPDATE_LANGUAGES.map((language) =>
        orderSentences(speechIn(language)).placed(order.number, order.total, {
          monthlyAsk: order.monthlyAsk,
        })
      )
    )
  )

/** The shop's latest words after each order, under the newest one they follow. */
export const shopMessagesFor = async (
  ctx: QueryCtx,
  orders: Doc<"orders">[],
  receipts: Set<string>
) => {
  const found = new Map<string, string[]>()
  const threads = new Map<string, Doc<"orders">[]>()

  for (const order of orders.filter(
    (item) => item.createdAt > Date.now() - BROWSER_CONTACT_MS
  )) {
    threads.set(order.conversationId, [
      ...(threads.get(order.conversationId) ?? []),
      order,
    ])
  }

  for (const [conversationId, ordered] of Array.from(threads).slice(0, 3)) {
    const conversation = await ctx.db.get(
      conversationId as Id<"conversations">
    )

    if (!conversation) {
      continue
    }

    const messages = await listMessages(ctx, components.agent, {
      threadId: conversation.threadId,
      excludeToolMessages: true,
      paginationOpts: { numItems: 20, cursor: null },
    })

    for (const message of messages.page) {
      const text =
        message.message?.role === "assistant"
          ? extractAgentMessageText(message)
          : ""
      const order = ordered.find(
        (item) => item.createdAt <= message._creationTime
      )
      const lines = order ? (found.get(order._id) ?? []) : []

      if (
        text &&
        order &&
        !receipts.has(text) &&
        lines.length < MESSAGES_SHOWN
      ) {
        found.set(order._id, [text, ...lines])
      }
    }
  }

  return found
}

/* ── the shop inside the business's own bot ─────────────────────────────── */

/** Telegram opens only https pages, so this is always the public address. */
export const shopUrl = (slug: string) =>
  `${(process.env.SHOP_PAGE_ORIGIN?.trim() || "https://www.osonflow.uz").replace(/\/+$/, "")}/shop/${slug}`

const MENU_TEXT = { uz: "Do'kon", ru: "Магазин", en: "Shop" } as const

const pageOf = async (ctx: QueryCtx, organizationId: string) =>
  await ctx.db
    .query("shopPages")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .unique()

/** The address to open inside Telegram, or null while that is switched off. */
export const getTelegramShopUrl = internalQuery({
  args: { organizationId: v.string() },
  handler: async (ctx, args) => {
    const settings = await getCheckoutSettings(ctx, args.organizationId)

    if (!settings?.telegramShop) {
      return null
    }

    const page = await pageOf(ctx, args.organizationId)

    return page?.isPublished ? shopUrl(page.slug) : null
  },
})

export const getMenuState = internalQuery({
  args: { organizationId: v.string() },
  handler: async (ctx, args) => {
    const [settings, page, integration] = await Promise.all([
      getCheckoutSettings(ctx, args.organizationId),
      pageOf(ctx, args.organizationId),
      getTelegramIntegration(ctx, args.organizationId),
    ])

    return {
      wanted: settings?.telegramShop ?? false,
      applied: settings?.menuButton ?? null,
      page: page?.isPublished
        ? { url: shopUrl(page.slug), text: MENU_TEXT[page.language] }
        : null,
      bot: integration?.isEnabled
        ? { id: integration.botId, token: integration.botToken }
        : null,
    }
  },
})

export const saveMenuState = internalMutation({
  args: {
    organizationId: v.string(),
    telegramShop: v.optional(v.boolean()),
    menuButton: v.optional(
      v.union(v.null(), v.object({ botId: v.number(), url: v.string() }))
    ),
    menuError: v.optional(v.union(v.null(), v.string())),
    hasDirectLink: v.optional(v.boolean()),
  },
  handler: async (ctx, { organizationId, ...args }) => {
    await saveCheckoutSettings(ctx, organizationId, {
      ...(args.telegramShop === undefined
        ? {}
        : { telegramShop: args.telegramShop }),
      ...(args.menuButton === undefined
        ? {}
        : { menuButton: args.menuButton ?? undefined }),
      ...(args.menuError === undefined
        ? {}
        : { menuError: args.menuError ?? undefined }),
      ...(args.hasDirectLink === undefined
        ? {}
        : { hasDirectLink: args.hasDirectLink }),
    })
  },
})

/** The button beside the message box: the shop, or Telegram's own default. */
export const menuButtonBody = (page: { url: string; text: string } | null) => ({
  menu_button: page
    ? { type: "web_app", text: page.text, web_app: { url: page.url } }
    : { type: "default" },
})

/**
 * Makes the bot's button match what the owner chose and where the page now is.
 * Run after the switch, and again when the page or the bot changes. Returns
 * what went wrong, in Telegram's words, or null.
 */
export const applyMenuButton = async (
  ctx: ActionCtx,
  organizationId: string,
  { isForced = false }: { isForced?: boolean } = {}
): Promise<string | null> => {
  const state = await ctx.runQuery(internal.system.shopCheckout.getMenuState, {
    organizationId,
  })

  if (!state.bot) {
    return null
  }

  const target = state.wanted ? state.page : null
  const isApplied =
    target?.url === state.applied?.url &&
    (!target || state.applied?.botId === state.bot.id)

  if (isApplied && !isForced) {
    return null
  }

  const result = await callTelegram(
    state.bot.token,
    "setChatMenuButton",
    menuButtonBody(target)
  )

  await ctx.runMutation(internal.system.shopCheckout.saveMenuState, {
    organizationId,
    menuError: result.ok ? null : result.description,
    ...(result.ok
      ? {
          menuButton: target ? { botId: state.bot.id, url: target.url } : null,
          ...(state.applied && state.applied.botId !== state.bot.id
            ? { hasDirectLink: false }
            : {}),
        }
      : {}),
  })

  return result.ok ? null : result.description
}

export const syncMenuButton = internalAction({
  args: { organizationId: v.string() },
  handler: async (ctx, args) => {
    await applyMenuButton(ctx, args.organizationId)
  },
})

/** For the page's own functions: after its address or its switch changes. */
export const scheduleMenuSync = async (
  ctx: MutationCtx,
  organizationId: string
) => {
  const settings = await getCheckoutSettings(ctx, organizationId)

  if (settings?.telegramShop || settings?.menuButton) {
    await ctx.scheduler.runAfter(
      0,
      internal.system.shopCheckout.syncMenuButton,
      { organizationId }
    )
  }
}
