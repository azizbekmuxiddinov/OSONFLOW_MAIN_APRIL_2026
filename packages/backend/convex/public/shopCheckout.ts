import { ConvexError, v } from "convex/values"
import { internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server"
import { getContactChannel } from "../lib/conversationChannel"
import { checkRateLimit } from "../lib/rateLimits"
import { getReviewSettings } from "../lib/reviewStore"
import { readDetails, readPhone } from "../lib/shopCheckout"
import { readPromo } from "../lib/shopCheckoutText"
import {
  buyerKey,
  identifyBuyer,
  listCheckouts,
  mergeLines,
  orderLines,
  ordersOnPage,
  publishedPage,
  reviewCart,
  telegramContactOf,
  type Buyer,
  type CartReview,
} from "../lib/shopCheckoutStore"
import { listContactOrders } from "../lib/shopStore"
import {
  placedReceipts,
  shopMessagesFor,
  type NotPlaced,
} from "../system/shopCheckout"

/**
 * The cart on a shop page, for people without an account. The page only ever
 * names products and amounts; every price, discount and total comes from here,
 * and an order is placed only for the total its customer was looking at.
 */

const languageValidator = v.union(
  v.literal("en"),
  v.literal("uz"),
  v.literal("ru")
)

const proofFields = {
  slug: v.string(),
  /** A secret this browser made up; it finds its own orders again. */
  token: v.string(),
  /** Set inside Telegram, signed by Telegram. */
  initData: v.optional(v.string()),
}

const cartFields = {
  lines: v.array(
    v.object({
      id: v.string(),
      option: v.optional(v.string()),
      quantity: v.number(),
    })
  ),
  promoCode: v.optional(v.string()),
  /** Pay with cashback; only ever honoured inside Telegram. */
  useBonus: v.optional(v.boolean()),
}

const MAX_LINES_SENT = 60
const ORDERS_SHOWN = 10

/** The contact an earlier order of this buyer belongs to. */
const contactOf = async (
  ctx: MutationCtx,
  organizationId: string,
  buyer: Buyer
): Promise<Id<"contactSessions"> | undefined> => {
  if (buyer.kind === "telegram") {
    return (await telegramContactOf(ctx, buyer))?.contactSessionId
  }

  const [last] = await listCheckouts(ctx, organizationId, buyer, 1)

  return last ? (await ctx.db.get(last.orderId))?.contactSessionId : undefined
}

/** A browser proves nothing about whose phone was typed in, so it gets none. */
const bonusOf = (buyer: Buyer, args: { phone?: string; useBonus?: boolean }) =>
  buyer.kind === "telegram"
    ? {
        bonusPhone: readPhone(args.phone ?? "") ?? undefined,
        useBonus: args.useBonus,
      }
    : {}

const isWithinCartLimits = async (
  ctx: MutationCtx,
  organizationId: string,
  key: string
) =>
  (await checkRateLimit(ctx, "shopCartByBuyer", { key })).ok &&
  (await checkRateLimit(ctx, "shopCartByOrg", { key: organizationId })).ok

/** Only codes that do not exist are counted, or a flyer would lock people out. */
const mayTryCodes = async (
  ctx: MutationCtx,
  organizationId: string,
  key: string,
  review: CartReview
) =>
  review.promoIssue?.kind !== "unknown" ||
  ((await checkRateLimit(ctx, "promoWrongCodeByContact", { key })).ok &&
    (await checkRateLimit(ctx, "promoWrongCodeByOrg", { key: organizationId }))
      .ok)

/** What the cart costs right now, and what in it can no longer be bought. */
export const review = mutation({
  args: { ...proofFields, ...cartFields, phone: v.optional(v.string()) },
  handler: async (
    ctx,
    args
  ): Promise<
    | { status: "ok"; review: CartReview }
    | { status: "closed" | "busy" | "refused" }
  > => {
    const page = await publishedPage(ctx, args.slug)

    if (!page || !(await ordersOnPage(ctx, page.organizationId))) {
      return { status: "closed" }
    }

    const found = await identifyBuyer(ctx, page.organizationId, args)
    // Looking at a cart needs no fresh signature; ordering does.
    const buyer =
      found === "expired"
        ? await identifyBuyer(ctx, page.organizationId, { token: args.token })
        : found

    if (!buyer || buyer === "expired" || args.lines.length > MAX_LINES_SENT) {
      return { status: "refused" }
    }

    const key = `${page.organizationId}:${buyerKey(buyer)}`

    if (!(await isWithinCartLimits(ctx, page.organizationId, key))) {
      return { status: "busy" }
    }

    const result = await reviewCart(ctx, page.organizationId, {
      lines: args.lines,
      promoCode: readPromo(args.promoCode),
      contactSessionId: await contactOf(ctx, page.organizationId, buyer),
      ...bonusOf(buyer, args),
    })

    return (await mayTryCodes(ctx, page.organizationId, key, result))
      ? { status: "ok", review: result }
      : { status: "busy" }
  },
})

type PlaceResult =
  | {
      status: "placed" | "duplicate"
      number: number
      total: number
      bonusToEarn?: number
    }
  | { status: "changed"; review: CartReview }
  | { status: "missing"; field: "name" | "phone" | "address" }
  | { status: "closed" | "expired" | "busy" | "refused" }

export const place = mutation({
  args: {
    ...proofFields,
    ...cartFields,
    /** Made once per checkout: the same key is the same order. */
    key: v.string(),
    agreedTotal: v.number(),
    name: v.string(),
    phone: v.string(),
    address: v.string(),
    note: v.optional(v.string()),
    /** They ask the shop to let them pay over this many months. */
    monthlyMonths: v.optional(v.number()),
    language: languageValidator,
    /** The post in the shop's Telegram channel that led here. */
    from: v.optional(v.string()),
    /** A field no person can see. Only a script fills it in. */
    website: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<PlaceResult> => {
    const page = await publishedPage(ctx, args.slug)

    if (!page || !(await ordersOnPage(ctx, page.organizationId))) {
      return { status: "closed" }
    }

    const { organizationId } = page
    const buyer = await identifyBuyer(ctx, organizationId, args)

    if (buyer === "expired") {
      return { status: "expired" }
    }

    if (
      !buyer ||
      args.website ||
      !/^[A-Za-z0-9-]{16,64}$/.test(args.key) ||
      args.lines.length > MAX_LINES_SENT
    ) {
      return { status: "refused" }
    }

    const done = await ctx.db
      .query("shopCheckouts")
      .withIndex("by_buyer_and_key", (q) =>
        q
          .eq("organizationId", organizationId)
          .eq("buyer", buyerKey(buyer))
          .eq("key", args.key)
      )
      .unique()
    const doneOrder = done ? await ctx.db.get(done.orderId) : null

    if (doneOrder) {
      return {
        status: "placed",
        number: doneOrder.number,
        total: doneOrder.total,
      }
    }

    const read = readDetails(args)

    if ("missing" in read) {
      return { status: "missing", field: read.missing }
    }

    const limitKey = `${organizationId}:${buyerKey(buyer)}`

    if (!(await isWithinCartLimits(ctx, organizationId, limitKey))) {
      return { status: "busy" }
    }

    const { details } = read
    const promoCode = readPromo(args.promoCode)
    const lines = mergeLines(args.lines)
    const cart = {
      lines,
      promoCode,
      contactSessionId: await contactOf(ctx, organizationId, buyer),
      ...bonusOf(buyer, args),
    }
    const result = await reviewCart(ctx, organizationId, cart)

    if (!(await mayTryCodes(ctx, organizationId, limitKey, result))) {
      return { status: "busy" }
    }

    if (
      !result.quote ||
      result.promoIssue ||
      result.lines.some((line) => line.problem) ||
      result.quote.total !== args.agreedTotal
    ) {
      return { status: "changed", review: result }
    }

    for (const [name, key] of [
      ["shopOrderByBuyer", limitKey],
      ["shopOrderByPhone", `${organizationId}:${details.phone}`],
      ["shopOrderByShop", organizationId],
    ] as const) {
      if (!(await checkRateLimit(ctx, name, { key })).ok) {
        return { status: "busy" }
      }
    }

    try {
      return await ctx.runMutation(internal.system.shopCheckout.place, {
        organizationId,
        buyer,
        key: args.key,
        items: orderLines(result),
        agreedTotal: args.agreedTotal,
        quote: result.quote,
        details,
        promoCode,
        useBonus: Boolean(result.quote.bonusUsed),
        monthlyMonths: args.monthlyMonths,
        language: args.language,
        slug: page.slug,
        fromPost: args.from?.slice(0, 16),
      })
    } catch (error) {
      // Thrown rather than returned, so that nothing written for an order that
      // did not go through is left behind.
      const problem =
        error instanceof ConvexError ? (error.data as NotPlaced) : null

      if (problem?.code !== "NOT_PLACED") {
        throw error
      }

      if (problem.duplicate) {
        return { status: "duplicate", ...problem.duplicate }
      }

      if (problem.isCodeRefused) {
        return {
          status: "changed",
          review: {
            ...(await reviewCart(ctx, organizationId, {
              ...cart,
              promoCode: undefined,
            })),
            promoIssue: { kind: "used" },
          },
        }
      }

      return problem.isChanged
        ? {
            status: "changed",
            review: await reviewCart(ctx, organizationId, cart),
          }
        : { status: "busy" }
    }
  },
})

/** The latest orders of whoever proved to be this buyer, newest first. */
export const ordersOfBuyer = async (
  ctx: QueryCtx | MutationCtx,
  organizationId: string,
  buyer: Buyer
): Promise<Doc<"orders">[]> => {
  const contact =
    buyer.kind === "telegram" ? await telegramContactOf(ctx, buyer) : null
  const found =
    buyer.kind === "telegram"
      ? contact
        ? await listContactOrders(ctx, contact.contactSessionId, ORDERS_SHOWN)
        : []
      : await Promise.all(
          (await listCheckouts(ctx, organizationId, buyer, ORDERS_SHOWN)).map(
            ({ orderId }) => ctx.db.get(orderId)
          )
        )

  return found.filter(
    (order): order is Doc<"orders"> => order?.organizationId === organizationId
  )
}

const browserSession = async (
  ctx: QueryCtx,
  organizationId: string,
  token: string
) => {
  const buyer = await identifyBuyer(ctx, organizationId, { token })

  if (!buyer || buyer === "expired") {
    return null
  }

  const [last] = await listCheckouts(ctx, organizationId, buyer, 1)
  const order = last ? await ctx.db.get(last.orderId) : null
  const session = order ? await ctx.db.get(order.contactSessionId) : null

  return session?.organizationId === organizationId &&
    getContactChannel(session) === "widget" &&
    session.expiresAt > Date.now()
    ? session
    : null
}

/**
 * Who this browser is in the shop's chat: the contact behind its last order.
 * Asked by the widget's own server when somebody comes over from the shop page
 * (`apps/widget/app/api/visitor`), with the secret that already shows them
 * those orders. A session they have ended stays ended.
 */
export const chatContact = query({
  args: { organizationId: v.string(), token: v.string() },
  returns: v.union(v.null(), v.id("contactSessions")),
  handler: async (ctx, args) =>
    (await browserSession(ctx, args.organizationId, args.token))?._id ?? null,
})

/** "This is not me" on the shop page: its chat closes on this device too. */
export const forget = mutation({
  args: { slug: v.string(), token: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const page = await publishedPage(ctx, args.slug)
    const session = page
      ? await browserSession(ctx, page.organizationId, args.token)
      : null

    if (session) {
      await ctx.db.patch(session._id, { expiresAt: Date.now() })
    }

    return null
  },
})

/**
 * This customer's own orders and how far each has got. In a browser it also
 * brings what the shop wrote about them, which otherwise nobody would see: the
 * chat an order opens lives in the shop's inbox, not in this browser.
 */
export const orders = query({
  args: proofFields,
  handler: async (ctx, args) => {
    const page = await publishedPage(ctx, args.slug)
    const buyer = page
      ? await identifyBuyer(ctx, page.organizationId, args)
      : null

    if (!page || !buyer || buyer === "expired") {
      return []
    }

    const { organizationId } = page
    const mine = await ordersOfBuyer(ctx, organizationId, buyer)
    const { asking } = await getReviewSettings(ctx, organizationId)
    const messages =
      buyer.kind === "browser"
        ? await shopMessagesFor(ctx, mine, placedReceipts(mine))
        : new Map<string, string[]>()

    return mine.map((order) => ({
      number: order.number,
      status: order.status,
      canReview: asking && order.status === "delivered",
      items: order.items.map(({ name, option, price, quantity }) => ({
        name,
        option: option ?? null,
        price,
        quantity,
      })),
      subtotal: order.subtotal,
      discount: order.discount ?? 0,
      bonusUsed: order.bonusUsed ?? 0,
      monthlyAsk: order.monthlyAsk ?? null,
      deliveryFee: order.deliveryFee,
      total: order.total,
      address: order.address,
      createdAt: order.createdAt,
      messages: messages.get(order._id) ?? [],
    }))
  },
})
