import { v } from "convex/values"
import { orderSourceValidator } from "../lib/orderOrigin"
import type { Doc } from "../_generated/dataModel"
import {
  internalMutation,
  internalQuery,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server"
import { getContactChannel } from "../lib/conversationChannel"
import { applyPromo, listLivePromoKeys, takePromoUse } from "../lib/promoStore"
import { syncOrderCustomer } from "../lib/customerStore"
import { applyBonus } from "../lib/loyalty"
import {
  bonusEarnedBy,
  bonusOfContact,
  bonusOnQuote,
  promiseBonus,
  type QuoteBonus,
} from "../lib/loyaltyStore"
import { afterOrderPlaced } from "../lib/orderHooks"
import { checkRateLimit } from "../lib/rateLimits"
import {
  monthlySentences,
  saleListIn,
  fewReviewsIn,
  reviewsIn,
  salePriceIn,
  sendThis,
} from "../lib/chatSentences"
import { activeMonthly, monthlyPrices, type MonthlyPrice } from "../lib/monthly"
import { ENOUGH_REVIEWS, ratingOf } from "../lib/reviewRules"
import { quoteReview } from "../lib/reviewStore"
import { isDiscounted } from "../lib/sale"
import {
  chooseOption,
  describeProduct,
  isAvailable,
  MAX_LINE_QUANTITY,
  normalizeWords,
  quoteOrder,
  resolveProduct,
  searchProducts,
  type Quote,
} from "../lib/shop"
import {
  cancelOrder,
  getShopSettings,
  listContactOrders,
  listProducts,
  moveStock,
} from "../lib/shopStore"
import { scheduleTeamAlert } from "../lib/teamAlertHooks"
import { forgetOrderTalk, getOrderTalk } from "./loyalty"

/**
 * The shop as the assistant sees it: whether there is one, what is on the
 * shelf, and the one way an order gets placed.
 */

/** Below this the whole list fits in an answer, so nothing can be missed. */
const SHORT_CATALOGUE = 30
const MAX_MATCHES = 8
const MAX_NAMES = 60

/** A chat this old may still have the price of a sale that is over. */
const SALE_ECHO_MS = 14 * 24 * 60 * 60 * 1000

/** An identical order this soon after the last one is the same order twice. */
const DUPLICATE_WINDOW_MS = 30 * 60 * 1000

const lineValidator = v.object({
  product: v.string(),
  option: v.optional(v.string()),
  quantity: v.number(),
})

export const conversationOf = async (
  ctx: QueryCtx | MutationCtx,
  threadId: string
) =>
  await ctx.db
    .query("conversations")
    .withIndex("by_thread_id", (q) => q.eq("threadId", threadId))
    .unique()

/** The same lines with every size or variant spelled as on the list. */
export const settleOptions = internalQuery({
  args: {
    organizationId: v.string(),
    items: v.array(lineValidator),
    chat: v.array(
      v.object({
        role: v.union(v.literal("user"), v.literal("assistant")),
        text: v.string(),
        turn: v.optional(v.number()),
      })
    ),
  },
  returns: v.array(lineValidator),
  handler: async (ctx, args) => {
    const products = await activeProducts(ctx, args.organizationId)

    return args.items.map((item) => {
      const found = resolveProduct(products, item.product)
      const options = "product" in found ? found.product.options : undefined

      if (!options?.length) {
        return item
      }

      const option = chooseOption(options, item.option, args.chat)

      return option ? { ...item, option } : item
    })
  },
})

const speechValidator = v.object({
  language: v.union(v.literal("uz"), v.literal("ru"), v.literal("en")),
  isCyrillicUzbek: v.boolean(),
})

const ENGLISH = { language: "en" as const, isCyrillicUzbek: false }

/** "What's on sale?", asked in general. */
const ASKS_FOR_SALES =
  /(^| )(chegirma\p{L}*|aksiya\p{L}*|akts?iya\p{L}*|aksi[iyue]\p{L}*|skidk\p{L}*|skidok|raspro\p{L}*|arzonlash\p{L}*|sale|sales|discount\p{L}*)(?= |$)/u

export const activeProducts = async (
  ctx: QueryCtx | MutationCtx,
  organizationId: string
) => (await listProducts(ctx, organizationId)).filter((item) => item.isActive)

/**
 * Null for an organization with nothing to sell, which is most of them: no
 * tools, no extra prompt, nothing on the token bill.
 */
export const getChatContext = internalQuery({
  args: { organizationId: v.string(), threadId: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const settings = await getShopSettings(ctx, args.organizationId)

    if (!settings.takesOrders) {
      return null
    }

    const products = await activeProducts(ctx, args.organizationId)

    if (products.length === 0) {
      return null
    }

    const conversation = args.threadId
      ? await conversationOf(ctx, args.threadId)
      : null
    const orders =
      conversation?.organizationId === args.organizationId
        ? await listContactOrders(ctx, conversation.contactSessionId, 3)
        : []

    const bonus = conversation
      ? await bonusOfContact(ctx, {
          organizationId: args.organizationId,
          contactSessionId: conversation.contactSessionId,
        })
      : null

    return {
      settings,
      ...(bonus
        ? {
            cashback: { percent: bonus.percent, hasBalance: bonus.balance > 0 },
          }
        : {}),
      productCount: products.length,
      hasSale:
        products.some(isDiscounted) ||
        Date.now() - (settings.lastSaleAt ?? 0) < SALE_ECHO_MS,
      hasReviews: products.some(
        (product) => (product.ratingCount ?? 0) >= ENOUGH_REVIEWS
      ),
      promoKeys: args.threadId
        ? await listLivePromoKeys(ctx, args.organizationId)
        : [],
      orders: orders.map((order) => ({
        number: order.number,
        status: order.status,
        items: order.items,
        total: order.total,
        phone: order.phone,
        address: order.address,
        customerName: order.customerName,
        createdAt: order.createdAt,
      })),
    }
  },
})

export const findProducts = internalQuery({
  args: {
    organizationId: v.string(),
    query: v.string(),
    withPhotos: v.boolean(),
    /** Only sent when something is on sale: how to word its price. */
    speech: v.optional(speechValidator),
    /** The assistant named a sale price earlier in this chat. */
    saidSale: v.optional(v.boolean()),
    /** The customer wants to know whether something is good. */
    asksIfGood: v.optional(v.boolean()),
  },
  returns: v.string(),
  handler: async (ctx, args): Promise<string> => {
    const products = await activeProducts(ctx, args.organizationId)
    const found = searchProducts(products, args.query)
    const onSale = products.filter(isDiscounted)
    const asksForSales = ASKS_FOR_SALES.test(normalizeWords(args.query))
    const matches = asksForSales
      ? [...onSale, ...found.filter((product) => !isDiscounted(product))]
      : found
    const saleWords = (product: Doc<"products">) =>
      isDiscounted(product)
        ? { saleWords: salePriceIn(args.speech ?? ENGLISH, product) }
        : {}
    const shown = matches.slice(0, MAX_MATCHES)

    if (asksForSales && onSale.length > 0 && args.speech) {
      return `${onSale.length} on sale, and nothing else is.${sendThis(saleListIn(args.speech, onSale.filter(isAvailable).slice(0, MAX_MATCHES)))}`
    }

    const lines: string[] = []

    for (const [index, product] of shown.entries()) {
      const photo =
        args.withPhotos && index < 3 && product.imageStorageId
          ? await ctx.storage.getUrl(product.imageStorageId)
          : null
      lines.push(
        `- ${describeProduct(product, saleWords(product))}${photo ? `; photo: ![${product.name}](${photo})` : ""}`
      )
    }

    // The customer's word for a thing is often not the one on the list, so
    // whatever did not match is still named for the assistant to judge.
    const rest = products.filter((product) => !shown.includes(product))
    const others = rest
      .slice(0, products.length <= SHORT_CATALOGUE ? rest.length : MAX_NAMES)
      .map((product) =>
        products.length <= SHORT_CATALOGUE
          ? `- ${describeProduct(product, { withDetails: false, ...saleWords(product) })}`
          : `- ${product.name}${isAvailable(product) ? "" : " (sold out)"}`
      )

    const asked = args.asksIfGood ? found[0] : undefined
    const rating = asked ? ratingOf(asked) : null

    return [
      shown.length
        ? `Best matches:\n${lines.join("\n")}`
        : "Nothing matched those words directly.",
      others.length
        ? `Also on the product list${rest.length > others.length ? ` (${rest.length - others.length} more not shown, search again with other words)` : ""}:\n${others.join("\n")}`
        : "There are no other products.",
      ...(onSale.length
        ? [
            "Where a price has its own words in quotes, copy them whole: both prices and the day. Nothing else is on sale.",
          ]
        : asksForSales
          ? ["Nothing is on sale right now. Say so."]
          : []),
      ...(asked
        ? [
            `They ask whether it is good. Put this sentence in your answer whole, changing nothing, and add no opinion of buyers besides it:\n${
              rating && rating.count >= ENOUGH_REVIEWS
                ? reviewsIn(
                    args.speech ?? ENGLISH,
                    { name: asked.name, rating },
                    await quoteReview(ctx, asked)
                  )
                : fewReviewsIn(args.speech ?? ENGLISH, asked.name)
            }`,
          ]
        : []),
      ...(args.saidSale
        ? [
            "Prices above are the ones right now and win over anything said earlier in this chat. A product without sale words above is NOT on sale any more: if you named a lower price for it before, tell the customer that sale has ended and give the price above.",
          ]
        : []),
    ].join("\n\n")
  },
})

/**
 * What to answer about paying monthly: finished sentences with the sums worked
 * out here, on the owner's own terms. Null when the shop does not offer it.
 */
export const monthlyAnswer = internalQuery({
  args: {
    organizationId: v.string(),
    product: v.optional(v.string()),
    quantity: v.optional(v.number()),
    /** Whether it will be approved, or what it is in law. */
    asksApproval: v.optional(v.boolean()),
    speech: v.optional(speechValidator),
  },
  handler: async (
    ctx,
    args
  ): Promise<{ text: string } | { problem: string } | null> => {
    const terms = activeMonthly(
      (await getShopSettings(ctx, args.organizationId)).monthly
    )

    if (!terms) {
      return null
    }

    const say = monthlySentences(args.speech ?? ENGLISH)

    if (args.asksApproval) {
      return { text: say.approval(terms) }
    }

    if (!args.product?.trim()) {
      return { text: say.terms(terms) }
    }

    const found = resolveProduct(
      await activeProducts(ctx, args.organizationId),
      args.product
    )

    if (!("product" in found)) {
      return {
        problem: found.candidates.length
          ? `"${args.product}" could be: ${found.candidates.map((item) => item.name).join(" / ")}. Ask which one.`
          : `"${args.product}" is not on the product list.`,
      }
    }

    const quantity =
      Number.isInteger(args.quantity) && args.quantity! > 0
        ? Math.min(args.quantity!, MAX_LINE_QUANTITY)
        : 1
    const cash = found.product.price * quantity

    return {
      text: say.prices(
        {
          name:
            quantity > 1
              ? `${quantity} × ${found.product.name}`
              : found.product.name,
          cash,
          prices: monthlyPrices(terms, cash),
        },
        terms
      ),
    }
  },
})

export const orderFields = {
  organizationId: v.string(),
  items: v.array(lineValidator),
}

/** A product the shop likes to suggest next to what is being ordered. */
export type Suggestion = {
  productId: Doc<"products">["_id"]
  name: string
  price: number
}

/**
 * One product the owner paired with something in this order, on sale and not
 * in it yet. Nothing once one has been suggested for this order. A shop
 * without pairs costs no read at all.
 */
export const suggestionFor = async (
  ctx: QueryCtx | MutationCtx,
  products: Doc<"products">[],
  lines: Quote["lines"],
  conversationId: Doc<"conversations">["_id"] | undefined
): Promise<Suggestion | undefined> => {
  const byId = new Map(products.map((product) => [product._id, product]))
  const inOrder = new Set(lines.map((line) => line.productId))
  const pair = lines
    .flatMap(
      (line) =>
        byId.get(line.productId as Doc<"products">["_id"])?.goesWith ?? []
    )
    .map((id) => byId.get(id))
    .find(
      (product) => product && !inOrder.has(product._id) && isAvailable(product)
    )

  if (
    !pair ||
    (conversationId &&
      (await getOrderTalk(ctx, conversationId))?.suggestedProductId)
  ) {
    return undefined
  }

  return { productId: pair._id, name: pair.name, price: pair.price }
}

/**
 * Prices an order without placing it. With `phone` it also says what cashback
 * this contact can use, and with `useBonus` takes it off; see the top of
 * system/loyalty.ts.
 */
export const quote = internalQuery({
  args: {
    ...orderFields,
    threadId: v.optional(v.string()),
    phone: v.optional(v.string()),
    useBonus: v.optional(v.boolean()),
  },
  handler: async (
    ctx,
    args
  ): Promise<
    | {
        quote: Quote
        shown: Doc<"conversations">["promoQuote"] | null
        suggestion?: Suggestion
        bonus?: QuoteBonus
      }
    | { problems: string[] }
  > => {
    const products = await activeProducts(ctx, args.organizationId)
    const priced = quoteOrder(
      products,
      args.items,
      await getShopSettings(ctx, args.organizationId)
    )

    if ("problems" in priced) {
      return priced
    }

    const found = args.threadId
      ? await conversationOf(ctx, args.threadId)
      : null
    const conversation =
      found?.organizationId === args.organizationId ? found : null
    const suggestion = await suggestionFor(
      ctx,
      products,
      priced.quote.lines,
      conversation?._id
    )
    const bonus =
      conversation && args.phone
        ? await bonusOnQuote(ctx, {
            organizationId: args.organizationId,
            contactSessionId: conversation.contactSessionId,
            phone: args.phone,
            quote: priced.quote,
          })
        : null

    return {
      quote:
        args.useBonus && bonus
          ? applyBonus(priced.quote, bonus.canUse)
          : priced.quote,
      shown: conversation?.promoQuote ?? null,
      ...(suggestion ? { suggestion } : {}),
      ...(bonus ? { bonus } : {}),
    }
  },
})

const sameItems = (
  left: Doc<"orders">["items"],
  right: Doc<"orders">["items"]
) => {
  const keyOf = (items: Doc<"orders">["items"]) =>
    items
      .map((item) => `${item.productId}:${item.option ?? ""}:${item.quantity}`)
      .sort()
      .join("|")

  return keyOf(left) === keyOf(right)
}

/** The order this customer has just placed for exactly the same things. */
export const findRepeat = async (
  ctx: QueryCtx | MutationCtx,
  contactSessionId: Doc<"contactSessions">["_id"],
  lines: Quote["lines"]
) => {
  const now = Date.now()

  return (await listContactOrders(ctx, contactSessionId, 5)).find(
    (order) =>
      order.status === "new" &&
      now - order.createdAt < DUPLICATE_WINDOW_MS &&
      sameItems(order.items, lines as Doc<"orders">["items"])
  )
}

/**
 * Places the order in one transaction: the price is worked out again here and
 * must still be the one the customer agreed to, and the stock is taken in the
 * same breath, so two customers cannot buy the last pair.
 */
export const placeOrder = internalMutation({
  args: {
    ...orderFields,
    threadId: v.string(),
    agreedTotal: v.number(),
    customerName: v.string(),
    phone: v.string(),
    address: v.string(),
    note: v.optional(v.string()),
    promoCode: v.optional(v.string()),
    /** The customer agreed to pay with their cashback. */
    useBonus: v.optional(v.boolean()),
    /** They asked to pay over this many months; a note for the team. */
    monthlyMonths: v.optional(v.number()),
    /** Unset: the customer ordered in a chat with the assistant. */
    source: v.optional(orderSourceValidator),
  },
  handler: async (
    ctx,
    args
  ): Promise<
    | {
        status: "placed" | "duplicate"
        number: number
        total: number
        bonusUsed?: number
        /** What will be added to the customer's balance once delivered. */
        bonusToEarn?: number
        monthlyAsk?: MonthlyPrice
      }
    | { status: "changed"; quote: Quote; codeProblem?: string }
    | { status: "refused"; problems: string[] }
  > => {
    const conversation = await conversationOf(ctx, args.threadId)

    if (!conversation || conversation.organizationId !== args.organizationId) {
      return { status: "refused", problems: ["This chat was not found."] }
    }

    const settings = await getShopSettings(ctx, args.organizationId)

    if (!settings.takesOrders) {
      return { status: "refused", problems: ["Orders are switched off."] }
    }

    const priced = quoteOrder(
      await activeProducts(ctx, args.organizationId),
      args.items,
      settings
    )
    const now = Date.now()
    const recent = await listContactOrders(
      ctx,
      conversation.contactSessionId,
      5
    )

    // Checked before stock: a repeat of the order that took the last one
    // would otherwise be told it is sold out.
    const requestedLines = args.items.length
    const repeat = recent.find(
      (order) =>
        order.status === "new" &&
        now - order.createdAt < DUPLICATE_WINDOW_MS &&
        ("quote" in priced
          ? sameItems(order.items, priced.quote.lines as Doc<"orders">["items"])
          : order.items.length === requestedLines &&
            order.total === args.agreedTotal)
    )

    if (repeat) {
      return {
        status: "duplicate",
        number: repeat.number,
        total: repeat.total,
      }
    }

    if ("problems" in priced) {
      return { status: "refused", problems: priced.problems }
    }

    // The code is judged again here, in the transaction that counts its use:
    // it may have ended or run out since the customer was shown the total.
    const applied = args.promoCode
      ? await applyPromo(ctx, {
          organizationId: args.organizationId,
          typed: args.promoCode,
          quote: priced.quote,
          contactSessionId: conversation.contactSessionId,
          phone: args.phone,
        })
      : null

    if (applied && "problem" in applied) {
      return {
        status: "changed",
        quote: priced.quote,
        codeProblem: applied.problem,
      }
    }

    const discounted = applied?.quote ?? priced.quote
    // So is the cashback: another order may have spent it a moment ago.
    const bonus = args.useBonus
      ? await bonusOnQuote(ctx, {
          organizationId: args.organizationId,
          contactSessionId: conversation.contactSessionId,
          phone: args.phone,
          quote: discounted,
        })
      : null
    const agreed = applyBonus(discounted, bonus?.canUse ?? 0)

    if (agreed.total !== args.agreedTotal) {
      return { status: "changed", quote: agreed }
    }

    const limit = await checkRateLimit(ctx, "shopOrderByContact", {
      key: conversation.contactSessionId,
    })

    if (!limit.ok) {
      return {
        status: "refused",
        problems: [
          "This customer has placed many orders in the last hour. Hand the conversation to a person.",
        ],
      }
    }

    const last = await ctx.db
      .query("orders")
      .withIndex("by_organization_id_and_number", (q) =>
        q.eq("organizationId", args.organizationId)
      )
      .order("desc")
      .first()
    const number = (last?.number ?? 1000) + 1
    const items = priced.quote.lines as Doc<"orders">["items"]
    const session = await ctx.db.get(conversation.contactSessionId)

    // For the goods alone: delivery is the courier's, paid on the day.
    const monthlyAsk = monthlyPrices(
      activeMonthly(settings.monthly),
      agreed.total - agreed.deliveryFee
    ).find((item) => item.months === args.monthlyMonths)

    await moveStock(ctx, items, -1)

    const orderId = await ctx.db.insert("orders", {
      organizationId: args.organizationId,
      number,
      status: "new",
      items,
      subtotal: priced.quote.subtotal,
      ...(applied
        ? {
            promoCodeId: applied.promo._id,
            promoCode: agreed.promoCode,
            discount: agreed.discount,
          }
        : {}),
      ...(agreed.bonusUsed ? { bonusUsed: agreed.bonusUsed } : {}),
      deliveryFee: agreed.deliveryFee,
      total: agreed.total,
      customerName: args.customerName,
      phone: args.phone,
      address: args.address,
      ...(args.note ? { note: args.note } : {}),
      ...(monthlyAsk ? { monthlyAsk } : {}),
      ...(args.source ? { source: args.source } : {}),
      channel: getContactChannel(session),
      conversationId: conversation._id,
      contactSessionId: conversation.contactSessionId,
      createdAt: now,
      updatedAt: now,
    })

    if (applied) {
      await takePromoUse(ctx, applied.promo, agreed.total)
    }

    if (conversation.promoQuote) {
      await ctx.db.patch(conversation._id, { promoQuote: undefined })
    }

    await forgetOrderTalk(ctx, conversation._id)
    await syncOrderCustomer(ctx, orderId)
    await afterOrderPlaced(ctx, orderId)
    await scheduleTeamAlert(ctx, args.organizationId, {
      kind: "order",
      orderId,
    })

    const order = (await ctx.db.get(orderId))!
    const promise = await promiseBonus(ctx, order)
    const bonusToEarn = promise ? bonusEarnedBy(order, promise.percent) : 0

    return {
      status: "placed",
      number,
      total: agreed.total,
      ...(order.bonusUsed ? { bonusUsed: order.bonusUsed } : {}),
      ...(bonusToEarn ? { bonusToEarn } : {}),
      ...(monthlyAsk ? { monthlyAsk } : {}),
    }
  },
})

/** A customer may take back an order nobody has sent yet. */
export const cancelByCustomer = internalMutation({
  args: {
    organizationId: v.string(),
    threadId: v.string(),
    number: v.optional(v.number()),
  },
  handler: async (
    ctx,
    args
  ): Promise<{
    status: "cancelled" | "too_late" | "not_found" | "which"
    numbers: number[]
  }> => {
    const conversation = await conversationOf(ctx, args.threadId)

    if (!conversation || conversation.organizationId !== args.organizationId) {
      return { status: "not_found", numbers: [] }
    }

    const orders = await listContactOrders(
      ctx,
      conversation.contactSessionId,
      20
    )
    const open = orders.filter((order) => order.status === "new")
    const order = args.number
      ? orders.find((item) => item.number === args.number)
      : open.length === 1
        ? open[0]
        : undefined

    if (!order) {
      return open.length > 1
        ? { status: "which", numbers: open.map((item) => item.number) }
        : orders.some((item) => item.status === "sent")
          ? { status: "too_late", numbers: [] }
          : { status: "not_found", numbers: [] }
    }

    if (order.status === "cancelled") {
      return { status: "cancelled", numbers: [order.number] }
    }

    if (order.status !== "new") {
      return { status: "too_late", numbers: [order.number] }
    }

    await cancelOrder(ctx, order, "customer")
    await scheduleTeamAlert(ctx, args.organizationId, {
      kind: "order",
      orderId: order._id,
    })

    return { status: "cancelled", numbers: [order.number] }
  },
})

export const getOrderForAlert = internalQuery({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => await ctx.db.get(args.orderId),
})
