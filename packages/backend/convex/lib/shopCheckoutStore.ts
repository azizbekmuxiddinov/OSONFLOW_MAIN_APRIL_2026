import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { applyBonus, paidForGoods, shareOf } from "./loyalty"
import { bonusOnQuote, getLoyaltySettings } from "./loyaltyStore"
import { findPromo } from "./promoStore"
import { promoProblem } from "./promos"
import {
  applyDiscount,
  isAvailable,
  MAX_LINE_QUANTITY,
  quoteOrder,
  type Quote,
} from "./shop"
import { activeMonthly, monthlyPrices, type MonthlyPrice } from "./monthly"
import { priceNow } from "./sale"
import { MAX_CART_LINES, type CartLine } from "./shopCheckout"
import { getShopSettings } from "./shopStore"
import { toShopItem, type ShopItem } from "./shopWindow"
import {
  toHex,
  verifyInitData,
  type TelegramWebAppUser,
} from "./telegramWebApp"

/** Reading a cart, and who is holding it. */

type Ctx = QueryCtx | MutationCtx

export const publishedPage = async (
  ctx: Ctx,
  slug: string
): Promise<Doc<"shopPages"> | null> => {
  const address = await ctx.db
    .query("shopAddresses")
    .withIndex("by_slug", (q) => q.eq("slug", slug.toLowerCase()))
    .unique()

  if (!address) {
    return null
  }

  const page = await ctx.db
    .query("shopPages")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", address.organizationId)
    )
    .unique()

  return page?.isPublished ? page : null
}

/**
 * Whether the assistant takes orders in this business's chat. A published
 * workflow runs the chat itself and does not sell.
 */
export const sellsInChat = async (ctx: Ctx, organizationId: string) => {
  const settings = await getShopSettings(ctx, organizationId)

  if (!settings.takesOrders) {
    return false
  }

  const workflow = await ctx.db
    .query("workflows")
    .withIndex("by_organization_id_and_active", (q) =>
      q.eq("organizationId", organizationId).eq("isActive", true)
    )
    .first()

  return !workflow?.publishedDefinition
}

export const getCheckoutSettings = async (ctx: Ctx, organizationId: string) =>
  await ctx.db
    .query("shopCheckoutSettings")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .unique()

export const saveCheckoutSettings = async (
  ctx: MutationCtx,
  organizationId: string,
  change: Partial<
    Omit<
      Doc<"shopCheckoutSettings">,
      "_id" | "_creationTime" | "organizationId" | "updatedAt"
    >
  >
) => {
  const row = await getCheckoutSettings(ctx, organizationId)
  const updatedAt = Date.now()

  if (row) {
    await ctx.db.patch(row._id, { ...change, updatedAt })
  } else {
    await ctx.db.insert("shopCheckoutSettings", {
      organizationId,
      ...change,
      updatedAt,
    })
  }
}

/** Until the owner decides, the page takes orders where the chat already does. */
export const ordersOnPage = async (ctx: Ctx, organizationId: string) => {
  const chosen = (await getCheckoutSettings(ctx, organizationId))?.ordersOnPage

  if (chosen === undefined) {
    return await sellsInChat(ctx, organizationId)
  }

  return chosen && (await getShopSettings(ctx, organizationId)).takesOrders
}

export const getTelegramIntegration = async (
  ctx: Ctx,
  organizationId: string
) =>
  await ctx.db
    .query("telegramIntegrations")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .first()

/* ── who is buying ──────────────────────────────────────────────────────── */

export type Buyer =
  | { kind: "browser"; key: string }
  | {
      kind: "telegram"
      integrationId: Id<"telegramIntegrations">
      user: TelegramWebAppUser
    }

const TOKEN = /^[A-Za-z0-9_-]{22,64}$/

/**
 * A customer inside Telegram is known by Telegram's signature; anybody else by
 * the secret their browser made up, which is stored only as a hash. A page
 * opened from some other bot carries a signature that is not ours, and its
 * customer can still buy, just as a browser does.
 */
export const identifyBuyer = async (
  ctx: Ctx,
  organizationId: string,
  proof: { token: string; initData?: string }
): Promise<Buyer | "expired" | null> => {
  if (proof.initData) {
    const integration = await getTelegramIntegration(ctx, organizationId)
    const result = integration?.isEnabled
      ? await verifyInitData(proof.initData, integration.botToken, Date.now())
      : null

    if (integration && result?.ok) {
      return {
        kind: "telegram",
        integrationId: integration._id,
        user: result.user,
      }
    }

    if (result && !result.ok && result.reason === "expired") {
      return "expired"
    }
  }

  if (!TOKEN.test(proof.token)) {
    return null
  }

  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(proof.token)
  )

  return { kind: "browser", key: toHex(new Uint8Array(digest)) }
}

/** In a private chat Telegram gives the chat the person's own id. */
export const telegramContactOf = async (
  ctx: Ctx,
  buyer: Extract<Buyer, { kind: "telegram" }>
) =>
  await ctx.db
    .query("telegramContacts")
    .withIndex("by_integration_id_and_chat_id", (q) =>
      q.eq("integrationId", buyer.integrationId).eq("chatId", buyer.user.id)
    )
    .unique()

export const buyerKey = (buyer: Buyer) =>
  buyer.kind === "browser"
    ? buyer.key
    : `telegram:${buyer.integrationId}:${buyer.user.id}`

export const listCheckouts = async (
  ctx: Ctx,
  organizationId: string,
  buyer: Buyer,
  limit: number
) =>
  await ctx.db
    .query("shopCheckouts")
    .withIndex("by_buyer_and_created_at", (q) =>
      q.eq("organizationId", organizationId).eq("buyer", buyerKey(buyer))
    )
    .order("desc")
    .take(limit)

/* ── what is in the cart ────────────────────────────────────────────────── */

export type LineProblem = "gone" | "sold_out" | "few" | "option"

export type CartReviewLine = {
  id: string
  option: string | null
  quantity: number
  /** Null when the product has been taken off sale. */
  item: ShopItem | null
  problem: LineProblem | null
  /** How many there are, only when that is fewer than were asked for. */
  left: number | null
}

export type PromoIssue =
  | { kind: "unknown" | "ended" | "used" | "used_up" }
  | { kind: "min"; from: number }

export type CartReview = {
  lines: CartReviewLine[]
  /** For what can be bought right now; null when nothing can. */
  quote: Quote | null
  promoIssue: PromoIssue | null
  /** Null when this shop gives no cashback. */
  bonus: { canUse: number; toEarn: number } | null
  /** Ways to pay the goods monthly, on the shop's own terms. */
  monthly: MonthlyPrice[]
  suggestions: ShopItem[]
}

const MAX_SUGGESTIONS = 4

const readLine = async (
  ctx: Ctx,
  organizationId: string,
  line: CartLine
): Promise<{ row: CartReviewLine; product: Doc<"products"> | null }> => {
  const id = ctx.db.normalizeId("products", line.id)
  const found = id ? await ctx.db.get(id) : null
  const product =
    found?.organizationId === organizationId && found.isActive
      ? priceNow(found)
      : null
  const row: CartReviewLine = {
    id: line.id,
    option: line.option ?? null,
    quantity: line.quantity,
    item: product ? await toShopItem(ctx, product) : null,
    problem: null,
    left: null,
  }

  if (!product) {
    return { row: { ...row, problem: "gone" }, product }
  }

  const option = product.options?.find((item) => item.name === line.option)

  if (product.options?.length && !option) {
    return {
      row: { ...row, problem: isAvailable(product) ? "option" : "sold_out" },
      product,
    }
  }

  const stock = product.options?.length ? option?.stock : product.stock

  return {
    row:
      stock === 0
        ? { ...row, problem: "sold_out" }
        : stock !== undefined && stock < line.quantity
          ? { ...row, problem: "few", left: stock }
          : row,
    product,
  }
}

/** Two rows for the same size would each pass for stock only one of them has. */
export const mergeLines = (lines: CartLine[]): CartLine[] => {
  const merged = new Map<string, CartLine>()

  for (const line of lines.slice(0, MAX_CART_LINES)) {
    const key = `${line.id}:${line.option ?? ""}`
    const quantity = Math.floor(line.quantity)

    if (!(quantity >= 1)) {
      continue
    }

    merged.set(key, {
      ...line,
      quantity: Math.min(
        MAX_LINE_QUANTITY,
        (merged.get(key)?.quantity ?? 0) + quantity
      ),
    })
  }

  return Array.from(merged.values())
}

/** The lines as the order functions take them: by the name on the list. */
export const orderLines = (review: CartReview) =>
  review.lines.flatMap(({ item, option, quantity, problem }) =>
    item && !problem
      ? [{ product: item.name, ...(option ? { option } : {}), quantity }]
      : []
  )

export const reviewCart = async (
  ctx: Ctx,
  organizationId: string,
  args: {
    lines: CartLine[]
    promoCode?: string
    contactSessionId?: Id<"contactSessions">
    /** Set only for somebody Telegram vouched for: whose cashback to look at. */
    bonusPhone?: string
    useBonus?: boolean
  }
): Promise<CartReview> => {
  const read = await Promise.all(
    mergeLines(args.lines).map((line) => readLine(ctx, organizationId, line))
  )
  const lines = read.map(({ row }) => row)
  const products = new Map(
    read.flatMap(({ product }) =>
      product ? [[product._id as string, product] as const] : []
    )
  )
  const review: CartReview = {
    lines,
    quote: null,
    promoIssue: null,
    bonus: null,
    monthly: [],
    suggestions: await suggestionsFor(ctx, organizationId, products),
  }
  const requested = orderLines(review)

  if (requested.length === 0) {
    return review
  }

  const settings = await getShopSettings(ctx, organizationId)
  const priced = quoteOrder(Array.from(products.values()), requested, settings)

  if ("problems" in priced) {
    return review
  }

  review.quote = priced.quote

  if (args.promoCode) {
    const applied = await usePromo(ctx, organizationId, {
      typed: args.promoCode,
      quote: priced.quote,
      contactSessionId: args.contactSessionId,
    })

    if ("issue" in applied) {
      review.promoIssue = applied.issue
    } else {
      review.quote = applied.quote
    }
  }

  const loyalty = await getLoyaltySettings(ctx, organizationId)

  if (loyalty?.isActive) {
    const mine =
      args.bonusPhone && args.contactSessionId
        ? await bonusOnQuote(ctx, {
            organizationId,
            contactSessionId: args.contactSessionId,
            phone: args.bonusPhone,
            quote: review.quote,
          })
        : null
    const canUse = mine?.canUse ?? 0

    if (args.useBonus) {
      review.quote = applyBonus(review.quote, canUse)
    }

    review.bonus = {
      canUse,
      toEarn: shareOf(paidForGoods(review.quote), loyalty.percent),
    }
  }

  review.monthly = monthlyPrices(
    activeMonthly(settings.monthly),
    review.quote.total - review.quote.deliveryFee
  )

  return review
}

const suggestionsFor = async (
  ctx: Ctx,
  organizationId: string,
  inCart: Map<string, Doc<"products">>
) => {
  const wanted = new Set(
    Array.from(inCart.values())
      .flatMap((product) => product.goesWith ?? [])
      .filter((id) => !inCart.has(id))
      .slice(0, 12)
  )
  const found: ShopItem[] = []

  for (const id of wanted) {
    const product = await ctx.db.get(id)

    if (
      found.length < MAX_SUGGESTIONS &&
      product?.organizationId === organizationId &&
      product.isActive &&
      isAvailable(product)
    ) {
      found.push(await toShopItem(ctx, product))
    }
  }

  return found
}

/**
 * Whether a code works on this cart, and if not, why, for the page to say in
 * the customer's language. Whether the phone number has used it before comes
 * out only when ordering: here it would answer that about anybody's phone.
 */
const usePromo = async (
  ctx: Ctx,
  organizationId: string,
  args: {
    typed: string
    quote: Quote
    contactSessionId?: Id<"contactSessions">
  }
): Promise<{ quote: Quote } | { issue: PromoIssue }> => {
  const promo = await findPromo(ctx, organizationId, args.typed)

  if (!promo?.isActive) {
    return { issue: { kind: "unknown" } }
  }

  const contactSessionId = args.contactSessionId
  const isUsed =
    promo.oncePerCustomer && contactSessionId
      ? (await ctx.db
          .query("orders")
          .withIndex("by_promo_code_id_and_contact_session_id", (q) =>
            q
              .eq("promoCodeId", promo._id)
              .eq("contactSessionId", contactSessionId)
          )
          .filter((q) => q.neq(q.field("status"), "cancelled"))
          .first()) !== null
      : false
  const now = Date.now()

  if (
    !promoProblem(promo, {
      typed: args.typed,
      subtotal: args.quote.subtotal,
      now,
      usedByCustomer: isUsed,
    })
  ) {
    return { quote: applyDiscount(args.quote, promo) }
  }

  return {
    issue:
      promo.endsAt !== undefined && now >= promo.endsAt
        ? { kind: "ended" }
        : isUsed
          ? { kind: "used" }
          : promo.maxUses !== undefined && promo.usedCount >= promo.maxUses
            ? { kind: "used_up" }
            : { kind: "min", from: promo.minOrder ?? 0 },
  }
}
