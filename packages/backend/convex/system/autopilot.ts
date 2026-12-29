import { v } from "convex/values"
import { internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import {
  internalAction,
  internalMutation,
  internalQuery,
  type MutationCtx,
} from "../_generated/server"
import { extractAgentMessageText } from "../lib/agentMessageText"
import {
  agreedToHear,
  DAY_MS,
  ONE_MESSAGE_PER_MS,
  REMINDER_WINDOW_MS,
  reminderTime,
  turnedItDown,
} from "../lib/autopilotRules"
import {
  autopilotSettingsOf,
  describeContact,
  findAutopilotRow,
  listOrdersOfPerson,
  planReminder,
  wroteRecently,
} from "../lib/autopilotStore"
import {
  autopilotMessage,
  productLabel,
  type AutopilotFacts,
  type AutopilotKind,
} from "../lib/autopilotTexts"
import { getContactChannel } from "../lib/conversationChannel"
import { customerPhone } from "../lib/customers"
import { reachOrderCustomer } from "../lib/orderUpdateStore"
import { applyPromo } from "../lib/promoStore"
import {
  chooseOption,
  isAvailable,
  quoteOrder,
  resolveProduct,
  type Quote,
} from "../lib/shop"
import { priceNow } from "../lib/sale"
import { getShopSettings, listContactOrders } from "../lib/shopStore"
import { supportAgent } from "./ai/agents/supportAgent"
import { getCurrentIntegrationId } from "./broadcasts"
import {
  customerLanguage,
  LOST_AFTER_MS,
  sendOnChannel,
  writeInChat,
} from "./orderUpdates"
import { activeProducts, conversationOf } from "./shop"

/**
 * Autopilot: the sales that would have been lost.
 *
 * Each message is decided in one transaction, moments before it goes out, from
 * what is true then: the price, the stock, and what the customer did since. On
 * the website that is the whole job. A messaging app needs one request: `send`
 * makes it once, and `settle` writes down how it went.
 */

/** An order placed this recently for the same things is not unfinished. */
const JUST_ORDERED_MS = 30 * 60 * 1000
const TOLD_PER_BATCH = 10
const WAITS_PER_LOOK = 100
/** Nobody expects to hear about a product they asked for this long ago. */
const WAIT_EXPIRES_MS = 90 * DAY_MS
const MAX_WAITS_PER_CONTACT = 10
/** How far past the quiet threshold the first run looks back. */
const WIN_BACK_REACH_MS = 60 * DAY_MS
const WIN_BACK_PER_DAY = 50
const WIN_BACK_BATCH = 40
const KEEP_QUOTES_MS = 30 * DAY_MS
const SWEEP_BATCH = 100

const functions = (internal as any).system.autopilot

const channelValidator = v.union(
  v.literal("widget"),
  v.literal("telegram"),
  v.literal("instagram"),
  v.literal("whatsapp")
)

/* ── writing to one customer ────────────────────────────────────────────── */

/**
 * Writing first makes no sense when nobody would answer the reply: with the
 * plan ended or orders switched off the assistant takes none.
 */
const canSell = async (ctx: MutationCtx, organizationId: string) => {
  const [subscription, shop] = await Promise.all([
    ctx.db
      .query("subscriptions")
      .withIndex("by_organization_id", (q) =>
        q.eq("organizationId", organizationId)
      )
      .unique(),
    getShopSettings(ctx, organizationId),
  ])

  return subscription?.status === "active" && shop.takesOrders
}

/** Writes to them, or notes why they could not be written to. */
const deliver = async (
  ctx: MutationCtx,
  message: {
    organizationId: string
    kind: AutopilotKind
    channel: Doc<"orders">["channel"]
    contactSessionId: Id<"contactSessions">
    conversationId: Id<"conversations">
    customerName: string
    phone?: string
    about: string
    productId?: Id<"products">
    text: (language: "uz" | "ru" | "en") => string
  }
): Promise<"written" | "unreachable"> => {
  const now = Date.now()
  const { text: write, ...fields } = message
  const reach = await reachOrderCustomer(ctx, message, now)

  if ("reason" in reach) {
    await ctx.db.insert("autopilotMessages", {
      ...fields,
      status: "skipped",
      reason: reach.reason,
      at: now,
    })
    return "unreachable"
  }

  const { conversation, session, channelContactId } = reach
  const text = write(await customerLanguage(ctx, conversation, session))
  const messageId = await ctx.db.insert("autopilotMessages", {
    ...fields,
    conversationId: conversation._id,
    status: channelContactId ? "sending" : "sent",
    text,
    at: now,
  })

  if (!channelContactId) {
    await writeInChat(ctx, conversation._id, text)
    return "written"
  }

  await ctx.scheduler.runAfter(0, functions.send, {
    messageId,
    channel: message.channel,
    channelContactId,
    text,
  })
  await ctx.scheduler.runAfter(LOST_AFTER_MS, functions.settle, {
    messageId,
    sent: false,
    reason: "unsure",
  })

  return "written"
}

export const send = internalAction({
  args: {
    messageId: v.id("autopilotMessages"),
    channel: v.union(
      v.literal("telegram"),
      v.literal("instagram"),
      v.literal("whatsapp")
    ),
    channelContactId: v.string(),
    text: v.string(),
  },
  handler: async (ctx, args) => {
    const outcome = await sendOnChannel(ctx, args)

    await ctx.runMutation(functions.settle, {
      messageId: args.messageId,
      ...outcome,
    })
  },
})

export const settle = internalMutation({
  args: {
    messageId: v.id("autopilotMessages"),
    sent: v.boolean(),
    reason: v.optional(
      v.union(v.literal("blocked"), v.literal("refused"), v.literal("unsure"))
    ),
    error: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const message = await ctx.db.get(args.messageId)

    if (message?.status !== "sending") {
      return
    }

    if (args.sent && message.text) {
      await writeInChat(ctx, message.conversationId, message.text)
    }

    await ctx.db.patch(message._id, {
      status: args.sent ? "sent" : "failed",
      reason: args.sent ? undefined : (args.reason ?? "refused"),
      error: args.error,
    })
  },
})

/* ── unfinished orders ──────────────────────────────────────────────────── */

/**
 * The customer was shown an exact total and has not agreed yet. The last one
 * in a chat is kept whether or not reminders are on, so the owner can see what
 * is being left behind before deciding; only a business that switched them on
 * gets one planned.
 */
export const noteQuote = internalMutation({
  args: {
    organizationId: v.string(),
    threadId: v.string(),
    items: v.array(
      v.object({
        product: v.string(),
        option: v.optional(v.string()),
        quantity: v.number(),
      })
    ),
    total: v.number(),
    phone: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const conversation = await conversationOf(ctx, args.threadId)

    if (
      !conversation ||
      conversation.organizationId !== args.organizationId ||
      conversation.source === "workflow"
    ) {
      return
    }

    const priced = quoteOrder(
      await activeProducts(ctx, args.organizationId),
      args.items,
      await getShopSettings(ctx, args.organizationId)
    )

    if ("problems" in priced) {
      return
    }

    const now = Date.now()
    const items = priced.quote.lines.map(
      ({ productId, name, option, quantity }) => ({
        productId: productId as Id<"products">,
        name,
        ...(option ? { option } : {}),
        quantity,
      })
    )
    const keyOf = (
      lines: Array<{ productId: string; option?: string; quantity: number }>
    ) =>
      lines
        .map(
          (line) => `${line.productId}:${line.option ?? ""}:${line.quantity}`
        )
        .sort()
        .join("|")
    const [lastOrder] = await listContactOrders(
      ctx,
      conversation.contactSessionId,
      1
    )

    // The assistant works a total out once more after placing the order.
    if (
      lastOrder &&
      lastOrder.status !== "cancelled" &&
      now - lastOrder.createdAt < JUST_ORDERED_MS &&
      keyOf(lastOrder.items) === keyOf(items)
    ) {
      return
    }

    const previous = await ctx.db
      .query("autopilotQuotes")
      .withIndex("by_conversation_id", (q) =>
        q.eq("conversationId", conversation._id)
      )
      .order("desc")
      .first()

    // They are answering the reminder: it is the same unfinished order.
    if (
      previous?.status === "reminded" &&
      now - (previous.remindedAt ?? 0) < ONE_MESSAGE_PER_MS
    ) {
      return
    }

    const fields = {
      items,
      total: args.total,
      phone: customerPhone(args.phone) ?? undefined,
      quotedAt: now,
    }
    let quoteId: Id<"autopilotQuotes">

    if (previous?.status === "open") {
      quoteId = previous._id
      await ctx.db.patch(previous._id, fields)
    } else {
      const session = await ctx.db.get(conversation.contactSessionId)

      quoteId = await ctx.db.insert("autopilotQuotes", {
        organizationId: args.organizationId,
        contactSessionId: conversation.contactSessionId,
        conversationId: conversation._id,
        channel: getContactChannel(session),
        status: "open",
        attempt: 0,
        ...fields,
      })
    }

    const { unfinished } = autopilotSettingsOf(
      await findAutopilotRow(ctx, args.organizationId)
    )
    const quote = (await ctx.db.get(quoteId))!

    // One already planned looks again at how long they have been quiet.
    if (unfinished.enabled && (quote.remindAt ?? 0) <= now) {
      await planReminder(ctx, quote, unfinished.delayHours, now)
    }
  },
})

/** What the customer wrote after a moment, and whether anyone answered. */
const chatSince = async (ctx: MutationCtx, threadId: string, since: number) => {
  const { page } = await supportAgent.listMessages(ctx, {
    threadId,
    excludeToolMessages: true,
    paginationOpts: { numItems: 20, cursor: null },
  })
  const lines = page
    .map((item) => ({
      role: item.message?.role,
      text: extractAgentMessageText(item).trim(),
      at: item._creationTime,
    }))
    .filter(
      (line) => (line.role === "user" || line.role === "assistant") && line.text
    )

  return {
    isUnanswered: lines[0]?.role === "user",
    said: lines
      .filter((line) => line.role === "user" && line.at > since)
      .map((line) => line.text),
  }
}

/** The order at today's prices, with the code they typed if it still works. */
const priceAgain = async (
  ctx: MutationCtx,
  quote: Doc<"autopilotQuotes">,
  conversation: Doc<"conversations">
): Promise<Quote | null> => {
  const products = new Map<Id<"products">, Doc<"products">>()

  for (const { productId } of quote.items) {
    const product = await ctx.db.get(productId)

    if (!product?.isActive || product.organizationId !== quote.organizationId) {
      return null
    }

    products.set(productId, product)
  }

  const priced = quoteOrder(
    [...products.values()],
    quote.items.map((item) => ({
      product: products.get(item.productId)!.name,
      option: item.option,
      quantity: item.quantity,
    })),
    await getShopSettings(ctx, quote.organizationId)
  )

  if ("problems" in priced) {
    return null
  }

  const { promoQuote } = conversation

  if (!promoQuote?.promoCode) {
    return priced.quote
  }

  const applied = await applyPromo(ctx, {
    organizationId: quote.organizationId,
    typed: promoQuote.promoCode,
    quote: priced.quote,
    contactSessionId: quote.contactSessionId,
    phone: quote.phone,
  })

  return "quote" in applied ? applied.quote : priced.quote
}

/** The owner's code, only when this very customer can use it on this order. */
const offerCode = async (
  ctx: MutationCtx,
  promoCodeId: Id<"promoCodes"> | undefined,
  person: {
    organizationId: string
    contactSessionId: Id<"contactSessions">
    phone?: string
  },
  quote: Quote
) => {
  const promo = promoCodeId ? await ctx.db.get(promoCodeId) : null

  if (!promo || promo.organizationId !== person.organizationId) {
    return null
  }

  const applied = await applyPromo(ctx, {
    ...person,
    typed: promo.code,
    quote,
  })

  return "quote" in applied && applied.promo._id === promo._id
    ? { promo, quote: applied.quote }
    : null
}

export const remind = internalMutation({
  args: { quoteId: v.id("autopilotQuotes"), attempt: v.number() },
  handler: async (ctx, args) => {
    const quote = await ctx.db.get(args.quoteId)

    if (quote?.status !== "open" || quote.attempt !== args.attempt) {
      return
    }

    const { organizationId, contactSessionId } = quote
    const { unfinished } = autopilotSettingsOf(
      await findAutopilotRow(ctx, organizationId)
    )

    if (!unfinished.enabled || !(await canSell(ctx, organizationId))) {
      await ctx.db.patch(quote._id, { remindAt: undefined })
      return
    }

    const drop = async (reason: string) => {
      await ctx.db.patch(quote._id, {
        status: "dropped",
        reason,
        remindAt: undefined,
      })
    }
    const now = Date.now()
    const conversation = await ctx.db.get(quote.conversationId)
    const session = await ctx.db.get(contactSessionId)

    if (!conversation || !session || conversation.status === "resolved") {
      return await drop("closed")
    }

    // A person has it now; two voices in one chat would only confuse.
    if (conversation.status === "escalated" || conversation.assignedToId) {
      return await drop("with_team")
    }

    const quietSince = Math.max(
      quote.quotedAt,
      conversation.lastCustomerMessageAt ?? 0
    )

    // They kept talking, so the wait starts over from their last word.
    if (reminderTime(quietSince, unfinished.delayHours) > now + 60 * 1000) {
      return await planReminder(ctx, quote, unfinished.delayHours, quietSince)
    }

    if (now - quietSince > REMINDER_WINDOW_MS) {
      return await drop("late")
    }

    const contact = await describeContact(ctx, session)
    const person = {
      organizationId,
      contactSessionId,
      phone: quote.phone ?? contact.phone,
    }
    const orders = await listOrdersOfPerson(ctx, person)

    if (
      orders.some(
        (order) =>
          order.createdAt > quote.quotedAt && order.status !== "cancelled"
      )
    ) {
      await ctx.db.patch(quote._id, { status: "ordered", remindAt: undefined })
      return
    }

    const chat = await chatSince(ctx, conversation.threadId, quote.quotedAt)

    if (turnedItDown(chat.said)) {
      return await drop("said_no")
    }

    if (chat.isUnanswered) {
      return await drop("unanswered")
    }

    const followUp = await ctx.db
      .query("followUps")
      .withIndex("by_conversation_id", (q) =>
        q.eq("conversationId", conversation._id)
      )
      .first()

    if (
      (followUp && followUp.sentAt > quote.quotedAt) ||
      (await wroteRecently(ctx, person, now))
    ) {
      return await drop("already_written")
    }

    const priced = await priceAgain(ctx, quote, conversation)

    if (!priced) {
      return await drop("sold_out")
    }

    const offer = priced.promoCode
      ? null
      : await offerCode(ctx, unfinished.promoCodeId, person, priced)
    const facts: AutopilotFacts = {
      kind: "unfinished",
      name: contact.name,
      lines: priced.lines,
      total: priced.total,
      previousTotal: quote.total,
      usedCode: priced.promoCode,
      ...(offer
        ? { offer: { code: offer.promo.code, total: offer.quote.total } }
        : {}),
    }
    const result = await deliver(ctx, {
      ...person,
      kind: "unfinished",
      channel: quote.channel,
      conversationId: conversation._id,
      customerName: contact.name,
      about: priced.lines.map(productLabel).join(", ").slice(0, 200),
      text: (language) =>
        autopilotMessage(unfinished.texts[language], language, facts),
    })

    await ctx.db.patch(
      quote._id,
      result === "written"
        ? { status: "reminded", remindedAt: now, remindAt: undefined }
        : { status: "dropped", reason: "unreachable", remindAt: undefined }
    )
  },
})

/* ── back in stock ──────────────────────────────────────────────────────── */

/** False unless the automation is on and something is really sold out. */
export const canWaitForProducts = internalQuery({
  args: { organizationId: v.string() },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    const row = await findAutopilotRow(ctx, args.organizationId)

    if (!row?.back_in_stock?.enabled) {
      return false
    }

    return (await activeProducts(ctx, args.organizationId)).some(
      (product) =>
        !isAvailable(product) ||
        product.options?.some((option) => option.stock === 0)
    )
  },
})

export type WaitResult =
  | {
      status: "offer" | "saved" | "already" | "phone_saved"
      product: string
      /** A website visitor who left no number can only be told in this chat. */
      asksPhone: boolean
    }
  | { status: "available"; product: string }
  | { status: "which"; choices: string[] }
  | { status: "unknown" | "full" | "off" }

/** Remembers that a customer wants to hear when something is back. */
export const waitForProduct = internalMutation({
  args: {
    organizationId: v.string(),
    threadId: v.string(),
    product: v.string(),
    option: v.optional(v.string()),
    phone: v.optional(v.string()),
    /** The chat decides whether they agreed, not the assistant. */
    chat: v.array(
      v.object({
        role: v.union(v.literal("user"), v.literal("assistant")),
        text: v.string(),
        turn: v.optional(v.number()),
      })
    ),
  },
  handler: async (ctx, args): Promise<WaitResult> => {
    const conversation = await conversationOf(ctx, args.threadId)
    const row = await findAutopilotRow(ctx, args.organizationId)

    if (
      !conversation ||
      conversation.organizationId !== args.organizationId ||
      !row?.back_in_stock?.enabled
    ) {
      return { status: "off" }
    }

    const found = resolveProduct(
      await activeProducts(ctx, args.organizationId),
      args.product
    )
    const choices = "product" in found ? [found.product] : found.candidates

    // Asked for in another language, the one it could be is the one.
    if (choices.length !== 1) {
      return choices.length
        ? { status: "which", choices: choices.map(({ name }) => name) }
        : { status: "unknown" }
    }

    const product = choices[0]!
    const options = product.options?.length ? product.options : null
    const option = options
      ? (chooseOption(options, args.option, args.chat) ?? undefined)
      : undefined
    const label = productLabel({ name: product.name, option })
    const which = {
      status: "which" as const,
      choices: options?.map(({ name }) => name) ?? [],
    }

    if (options && args.option?.trim() && !option) {
      return which
    }

    const isInStock = option
      ? options!.find(({ name }) => name === option)?.stock !== 0
      : isAvailable(product)

    // One size is left and another gone: it takes asking which one they want.
    if (isInStock) {
      return options && !option && options.some(({ stock }) => stock === 0)
        ? which
        : { status: "available", product: label }
    }

    const waiting = await ctx.db
      .query("autopilotWaits")
      .withIndex("by_contact_session_id_and_status", (q) =>
        q
          .eq("contactSessionId", conversation.contactSessionId)
          .eq("status", "waiting")
      )
      .take(MAX_WAITS_PER_CONTACT)
    const existing = waiting.find(
      (wait) => wait.productId === product._id && wait.option === option
    )
    const typedPhone = customerPhone(args.phone) ?? undefined

    if (existing) {
      if (typedPhone && existing.phone !== typedPhone) {
        await ctx.db.patch(existing._id, { phone: typedPhone })
        return { status: "phone_saved", product: label, asksPhone: false }
      }

      return {
        status: "already",
        product: label,
        asksPhone: existing.channel === "widget" && !existing.phone,
      }
    }

    if (!agreedToHear(product.name, args.chat)) {
      return { status: "offer", product: label, asksPhone: false }
    }

    if (waiting.length >= MAX_WAITS_PER_CONTACT) {
      return { status: "full" }
    }

    const session = await ctx.db.get(conversation.contactSessionId)
    const channel = getContactChannel(session)
    const phone =
      typedPhone ??
      (session ? (await describeContact(ctx, session)).phone : undefined)

    await ctx.db.insert("autopilotWaits", {
      organizationId: args.organizationId,
      productId: product._id,
      ...(option ? { option } : {}),
      contactSessionId: conversation.contactSessionId,
      conversationId: conversation._id,
      channel,
      ...(phone ? { phone } : {}),
      status: "waiting",
    })

    return {
      status: "saved",
      product: label,
      asksPhone: channel === "widget" && !phone,
    }
  },
})

/**
 * Tells those waiting for a product, whoever asked first. No more people than
 * there are pieces: the ones told in the last day still have first claim, and
 * the next in line hear about whatever is left tomorrow.
 */
export const tellWaiting = internalMutation({
  args: { productId: v.id("products") },
  handler: async (ctx, args) => {
    const product = await ctx.db.get(args.productId)

    if (!product?.isActive) {
      return
    }

    const { organizationId } = product
    const { back_in_stock: settings } = autopilotSettingsOf(
      await findAutopilotRow(ctx, organizationId)
    )

    if (!settings.enabled || !(await canSell(ctx, organizationId))) {
      return
    }

    const now = Date.now()
    const waitsWith = (status: "waiting" | "told") =>
      ctx.db
        .query("autopilotWaits")
        .withIndex("by_product_id_and_status", (q) =>
          q.eq("productId", product._id).eq("status", status)
        )
    const [waits, told] = await Promise.all([
      waitsWith("waiting").take(WAITS_PER_LOOK),
      waitsWith("told").order("desc").take(WAITS_PER_LOOK),
    ])
    const claimed = told
      .filter((wait) => (wait.toldAt ?? 0) > now - DAY_MS)
      .map((wait) => wait.option)
    const options = product.options?.length ? product.options : null
    /** How many more people it makes sense to tell; uncounted stock is endless. */
    const leftOf = (option: string | undefined) => {
      if (option) {
        const match = options?.find(({ name }) => name === option)

        return match
          ? (match.stock ?? Infinity) -
              claimed.filter((item) => item === option).length
          : 0
      }

      return (
        (options ?? [product]).reduce(
          (sum, { stock }) => sum + (stock ?? Infinity),
          0
        ) - claimed.length
      )
    }
    let tries = 0

    for (const wait of waits) {
      if (wait._creationTime < now - WAIT_EXPIRES_MS) {
        await ctx.db.patch(wait._id, { status: "expired" })
        continue
      }

      if (leftOf(wait.option) <= 0) {
        continue
      }

      const session = await ctx.db.get(wait.contactSessionId)

      if (!session) {
        await ctx.db.patch(wait._id, { status: "expired" })
        continue
      }

      const contact = await describeContact(ctx, session)
      const person = {
        organizationId,
        contactSessionId: wait.contactSessionId,
        phone: wait.phone ?? contact.phone,
      }

      // They keep their place, and the daily run comes back to them.
      if (await wroteRecently(ctx, person, now)) {
        continue
      }

      if (tries >= TOLD_PER_BATCH) {
        await ctx.scheduler.runAfter(5000, functions.tellWaiting, args)
        break
      }

      tries += 1

      const label = productLabel({ name: product.name, option: wait.option })
      const result = await deliver(ctx, {
        ...person,
        kind: "back_in_stock",
        channel: wait.channel,
        conversationId: wait.conversationId,
        customerName: contact.name,
        about: label,
        productId: product._id,
        text: (language) =>
          autopilotMessage(settings.texts[language], language, {
            kind: "back_in_stock",
            name: contact.name,
            product: label,
            price: priceNow(product).price,
          }),
      })

      if (result === "written") {
        await ctx.db.patch(wait._id, { status: "told", toldAt: now })
        claimed.push(wait.option)
      } else {
        await ctx.db.patch(wait._id, { status: "missed" })
      }
    }
  },
})

/* ── every day ──────────────────────────────────────────────────────────── */

/**
 * Daily: customers who bought and have been quiet since, and the people still
 * waiting for a product that is on the shelf.
 */
export const sweepWinBack = internalMutation({
  args: { cursor: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const batch = await ctx.db
      .query("autopilotSettings")
      .paginate({ numItems: SWEEP_BATCH, cursor: args.cursor ?? null })

    for (const row of batch.page) {
      if (row.win_back?.enabled) {
        await ctx.scheduler.runAfter(0, functions.winBack, {
          organizationId: row.organizationId,
          left: WIN_BACK_PER_DAY,
        })
      }

      if (row.back_in_stock?.enabled) {
        await ctx.scheduler.runAfter(0, functions.recheckWaits, {
          organizationId: row.organizationId,
          done: [],
        })
      }
    }

    if (!args.cursor) {
      await ctx.scheduler.runAfter(0, functions.forgetQuotes, {})
    }

    if (!batch.isDone) {
      await ctx.scheduler.runAfter(0, functions.sweepWinBack, {
        cursor: batch.continueCursor,
      })
    }
  },
})

export const recheckWaits = internalMutation({
  args: {
    organizationId: v.string(),
    cursor: v.optional(v.string()),
    /** Products an earlier batch of this run already sent off. */
    done: v.array(v.id("products")),
  },
  handler: async (ctx, args) => {
    const batch = await ctx.db
      .query("autopilotWaits")
      .withIndex("by_organization_id_and_status", (q) =>
        q.eq("organizationId", args.organizationId).eq("status", "waiting")
      )
      .paginate({ numItems: 200, cursor: args.cursor ?? null })
    const done = new Set(args.done)

    for (const { productId } of batch.page) {
      if (!done.has(productId)) {
        done.add(productId)
        await ctx.scheduler.runAfter(0, functions.tellWaiting, { productId })
      }
    }

    if (!batch.isDone) {
      await ctx.scheduler.runAfter(0, functions.recheckWaits, {
        organizationId: args.organizationId,
        cursor: batch.continueCursor,
        done: [...done],
      })
    }
  },
})

/** Unfinished orders older than a month say nothing any more. */
export const forgetQuotes = internalMutation({
  args: {},
  handler: async (ctx) => {
    const old = await ctx.db
      .query("autopilotQuotes")
      .withIndex("by_quoted_at", (q) =>
        q.lt("quotedAt", Date.now() - KEEP_QUOTES_MS)
      )
      .take(200)

    for (const quote of old) {
      await ctx.db.delete(quote._id)
    }

    if (old.length === 200) {
      await ctx.scheduler.runAfter(0, functions.forgetQuotes, {})
    }
  },
})

/* ── quiet customers ────────────────────────────────────────────────────── */

/**
 * Where a quiet customer can still be written to. After this long only
 * Telegram allows it, or a website chat they still have open.
 */
const findQuietContact = async (
  ctx: MutationCtx,
  customer: Doc<"customers">,
  hasTelegram: boolean
) => {
  const links = await ctx.db
    .query("customerContacts")
    .withIndex("by_customer_id", (q) => q.eq("customerId", customer._id))
    .take(5)
  const sessions = await Promise.all(
    links.map((link) => ctx.db.get(link.contactSessionId))
  )

  for (const channel of ["telegram", "widget"] as const) {
    for (const session of sessions) {
      if (
        !session ||
        session.organizationId !== customer.organizationId ||
        getContactChannel(session) !== channel ||
        (channel === "telegram" && !hasTelegram) ||
        (channel === "widget" && session.expiresAt <= Date.now())
      ) {
        continue
      }

      const recent = await ctx.db
        .query("conversations")
        .withIndex("by_contact_session_id", (q) =>
          q.eq("contactSessionId", session._id)
        )
        .order("desc")
        .take(5)
      const conversation = recent.find((item) => item.source !== "workflow")

      if (conversation) {
        return {
          channel,
          contactSessionId: session._id,
          conversationId: conversation._id,
        }
      }
    }
  }

  return null
}

/**
 * Walks the customers of one business in the order they went quiet and
 * remembers how far it got, so nobody is looked at twice for the same silence.
 */
export const winBack = internalMutation({
  args: { organizationId: v.string(), left: v.number() },
  handler: async (ctx, args) => {
    const row = await findAutopilotRow(ctx, args.organizationId)

    if (
      !row?.win_back?.enabled ||
      args.left <= 0 ||
      !(await canSell(ctx, args.organizationId))
    ) {
      return
    }

    const quietBefore = Date.now() - row.win_back.quietDays * DAY_MS
    const from = Math.max(
      row.winBackThrough ?? 0,
      quietBefore - WIN_BACK_REACH_MS
    )
    const customers = await ctx.db
      .query("customers")
      .withIndex("by_organization_id_and_stage_and_last_active_at", (q) =>
        q
          .eq("organizationId", args.organizationId)
          .eq("stage", "bought")
          .gt("lastActiveAt", from)
          .lte("lastActiveAt", quietBefore)
      )
      .take(WIN_BACK_BATCH)
    const hasTelegram =
      (await getCurrentIntegrationId(ctx, args.organizationId, "telegram")) !==
      null
    let left = args.left
    let through = from

    for (const customer of customers) {
      if (left <= 0) {
        break
      }

      through = customer.lastActiveAt

      const target = await findQuietContact(ctx, customer, hasTelegram)

      if (target) {
        // Apart from each other: a bot may only send so many a second.
        await ctx.scheduler.runAfter(
          (args.left - left) * 1500,
          functions.writeToQuiet,
          { customerId: customer._id, ...target }
        )
        left -= 1
      }
    }

    await ctx.db.patch(row._id, { winBackThrough: through })

    if (customers.length === WIN_BACK_BATCH && left > 0) {
      await ctx.scheduler.runAfter(60 * 1000, functions.winBack, {
        organizationId: args.organizationId,
        left,
      })
    }
  },
})

export const writeToQuiet = internalMutation({
  args: {
    customerId: v.id("customers"),
    contactSessionId: v.id("contactSessions"),
    conversationId: v.id("conversations"),
    channel: channelValidator,
  },
  handler: async (ctx, args) => {
    const customer = await ctx.db.get(args.customerId)

    if (!customer) {
      return
    }

    const now = Date.now()
    const { organizationId } = customer
    const { win_back: settings } = autopilotSettingsOf(
      await findAutopilotRow(ctx, organizationId)
    )

    if (
      !settings.enabled ||
      customer.lastActiveAt > now - settings.quietDays * DAY_MS
    ) {
      return
    }

    const orders = await ctx.db
      .query("orders")
      .withIndex("by_customer_id", (q) => q.eq("customerId", customer._id))
      .order("desc")
      .take(10)
    // Sent a month ago and never marked delivered has long arrived.
    const bought = orders.find(
      (order) => order.status === "delivered" || order.status === "sent"
    )

    // "Come back" is the wrong thing to say to someone whose order never left.
    if (!bought || orders.some((order) => order.status === "new")) {
      return
    }

    const person = {
      organizationId,
      contactSessionId: args.contactSessionId,
      phone: customer.phone,
    }

    if (await wroteRecently(ctx, person, now)) {
      return
    }

    const promo = settings.promoCodeId
      ? await ctx.db.get(settings.promoCodeId)
      : null
    // Judged on an order just large enough for it.
    const goods = promo?.minOrder ?? 0
    const offer = await offerCode(ctx, settings.promoCodeId, person, {
      lines: [],
      subtotal: goods,
      deliveryFee: 0,
      total: goods,
    })
    const name = bought.customerName.trim() || customer.name
    const product = bought.items[0]!.name

    await deliver(ctx, {
      ...person,
      kind: "win_back",
      channel: args.channel,
      conversationId: args.conversationId,
      customerName: name,
      about: product,
      text: (language) =>
        autopilotMessage(settings.texts[language], language, {
          kind: "win_back",
          name,
          product,
          ...(offer ? { offer: offer.promo } : {}),
        }),
    })
  },
})
