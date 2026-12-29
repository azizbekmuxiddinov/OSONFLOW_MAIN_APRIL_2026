import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { dayInTashkent, prizesLeft } from "./offers"
import { priceNow } from "./sale"
import { isAvailable } from "./shop"
import { getShopSettings } from "./shopStore"
import { productsOnSale } from "./shopWindow"

/** Reading website offers and counting what became of them. */

type Ctx = QueryCtx | MutationCtx

const COUNT_SHARDS = 4

/**
 * Whether the assistant can take an order in the website's chat. Without that
 * no code works anywhere, so nothing that promises one may be shown.
 */
export const sellsInWebChat = async (ctx: Ctx, organizationId: string) => {
  const settings = await getShopSettings(ctx, organizationId)

  if (!settings.takesOrders) {
    return false
  }

  const [product, workflow] = await Promise.all([
    productsOnSale(ctx, organizationId).first(),
    ctx.db
      .query("workflows")
      .withIndex("by_organization_id_and_active", (q) =>
        q.eq("organizationId", organizationId).eq("isActive", true)
      )
      .first(),
  ])

  return product !== null && !workflow?.publishedDefinition
}

export type OfferProblem =
  | "not_selling"
  | "no_product"
  | "sold_out"
  | "no_code"
  | "prizes_gone"

/** Why an offer would promise something that cannot be had, or null. */
export const offerProblem = (
  offer: Doc<"siteOffers">,
  has: {
    sells: boolean
    product: Doc<"products"> | null
    promo: Doc<"promoCodes"> | null
  }
): OfferProblem | null => {
  if (offer.kind === "message" && !offer.productId) {
    return null
  }

  if (offer.kind === "message" || offer.kind === "product") {
    return !has.product
      ? "no_product"
      : !has.sells
        ? "not_selling"
        : isAvailable(has.product)
          ? null
          : "sold_out"
  }

  if (offer.kind === "discount") {
    return !has.promo?.isActive ||
      (has.promo.maxUses !== undefined &&
        has.promo.usedCount >= has.promo.maxUses)
      ? "no_code"
      : has.sells
        ? null
        : "not_selling"
  }

  return prizesLeft(offer).length === 0
    ? "prizes_gone"
    : has.sells
      ? null
      : "not_selling"
}

/** The product and code an offer points at, if they are still there. */
export const offerParts = async (ctx: Ctx, offer: Doc<"siteOffers">) => {
  const [product, promo] = await Promise.all([
    offer.productId ? ctx.db.get(offer.productId) : null,
    offer.promoCodeId ? ctx.db.get(offer.promoCodeId) : null,
  ])

  return {
    product:
      product?.organizationId === offer.organizationId && product.isActive
        ? priceNow(product)
        : null,
    promo: promo?.organizationId === offer.organizationId ? promo : null,
  }
}

/** The first and last moment it may be shown; a code's own end counts too. */
export const offerWindow = (
  offer: Doc<"siteOffers">,
  promo: Doc<"promoCodes"> | null
) => {
  const ends = [offer.endsAt, promo?.endsAt].filter(
    (at): at is number => at !== undefined
  )

  return {
    startsAt: offer.startsAt,
    endsAt: ends.length ? Math.min(...ends) : undefined,
  }
}

export type OfferCount = "seen" | "taken" | "closed" | "phones"

export const countOffer = async (
  ctx: MutationCtx,
  offer: Pick<Doc<"siteOffers">, "_id" | "organizationId">,
  counts: OfferCount[]
) => {
  if (counts.length === 0) {
    return
  }

  const day = dayInTashkent(Date.now())
  const shard = Math.floor(Math.random() * COUNT_SHARDS)
  const row = await ctx.db
    .query("siteOfferDays")
    .withIndex("by_offer_id_and_day_and_shard", (q) =>
      q.eq("offerId", offer._id).eq("day", day).eq("shard", shard)
    )
    .unique()
  const add = (count: OfferCount) =>
    (row?.[count] ?? 0) + (counts.includes(count) ? 1 : 0)
  const next = {
    seen: add("seen"),
    taken: add("taken"),
    closed: add("closed"),
    phones: add("phones"),
  }

  if (row) {
    await ctx.db.patch(row._id, next)
  } else {
    await ctx.db.insert("siteOfferDays", {
      organizationId: offer.organizationId,
      offerId: offer._id,
      day,
      shard,
      ...next,
    })
  }
}

export const getStock = async (ctx: Ctx, offerId: Id<"siteOffers">) =>
  await ctx.db
    .query("siteOfferStock")
    .withIndex("by_offer_id", (q) => q.eq("offerId", offerId))
    .unique()

export const wonCount = (
  stock: Doc<"siteOfferStock"> | null,
  prizeId: string
) => stock?.won.find((item) => item.id === prizeId)?.count ?? 0
