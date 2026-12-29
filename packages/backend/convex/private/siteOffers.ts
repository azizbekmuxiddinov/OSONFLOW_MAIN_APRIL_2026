import { ConvexError, v } from "convex/values"
import type { Doc, Id } from "../_generated/dataModel"
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server"
import {
  getStock,
  offerParts,
  offerProblem,
  offerWindow,
  sellsInWebChat,
  wonCount,
} from "../lib/offerStore"
import {
  dayInTashkent,
  MAX_OFFERS,
  MAX_PRIZE_LIMIT,
  MAX_SLICES,
  MIN_SLICES,
  noLuckChance,
  STATS_DAYS,
  type OfferPrize,
} from "../lib/offers"
import { requireOrganizationIdentity } from "../lib/organizationIdentity"
import { MAX_PRICE } from "../lib/shop"
import {
  offerKindValidator,
  offerPrizeValidator,
  offerWhenValidator,
} from "../lib/tables/siteOffers"
import { resolveWidgetSettings } from "../system/widgetSettings"
import { endOfDay } from "./promos"

const DAY_MS = 24 * 60 * 60 * 1000
const MAX_COUNTED_ORDERS = 500
const WINNERS = 60

const LENGTHS = { title: 60, text: 160, button: 28, question: 200, page: 120 }

const invalid = (message: string) =>
  new ConvexError({ code: "INVALID_INPUT", message })

const offerFields = {
  kind: offerKindValidator,
  title: v.optional(v.string()),
  text: v.optional(v.string()),
  button: v.optional(v.string()),
  question: v.optional(v.string()),
  productId: v.optional(v.id("products")),
  promoCodeId: v.optional(v.id("promoCodes")),
  prizes: v.optional(v.array(offerPrizeValidator)),
  codeDays: v.optional(v.number()),
  when: offerWhenValidator,
  seconds: v.optional(v.number()),
  page: v.optional(v.string()),
  newOnly: v.boolean(),
  /** Calendar days in Uzbekistan, as 2026-12-31. */
  firstDay: v.optional(v.string()),
  lastDay: v.optional(v.string()),
  quietDays: v.number(),
}

type OfferInput = {
  kind: Doc<"siteOffers">["kind"]
  title?: string
  text?: string
  button?: string
  question?: string
  productId?: Id<"products">
  promoCodeId?: Id<"promoCodes">
  prizes?: OfferPrize[]
  codeDays?: number
  when: Doc<"siteOffers">["when"]
  seconds?: number
  page?: string
  newOnly: boolean
  firstDay?: string
  lastDay?: string
  quietDays: number
}

const isWhole = (value: number | undefined, min: number, max: number) =>
  value !== undefined && Number.isInteger(value) && value >= min && value <= max

const cleanPrizes = (prizes: OfferPrize[]): OfferPrize[] => {
  const ids = new Set(prizes.map((prize) => prize.id))
  const slices = prizes.length + (noLuckChance(prizes) > 0 ? 1 : 0)

  if (ids.size !== prizes.length || slices < MIN_SLICES) {
    throw invalid("Add at least two prizes, so the wheel has something on it.")
  }

  if (slices > MAX_SLICES) {
    throw invalid("The wheel has room for 8 slices. Take a prize off.")
  }

  if (prizes.reduce((sum, prize) => sum + prize.chance, 0) > 100) {
    throw invalid("The prizes add up to more than 100 people out of 100.")
  }

  return prizes.map((prize) => {
    if (!isWhole(prize.chance, 1, 100)) {
      throw invalid("Every prize needs at least 1 winner out of 100.")
    }

    if (!isWhole(prize.limit, 1, MAX_PRIZE_LIMIT)) {
      throw invalid("Say how many of each prize you give away.")
    }

    const base = {
      id: prize.id.slice(0, 20),
      kind: prize.kind,
      chance: prize.chance,
      limit: prize.limit,
    }

    if (prize.kind === "gift") {
      const text = prize.text?.replace(/\s+/g, " ").trim().slice(0, 40)

      if (!text) {
        throw invalid("Write what the gift is.")
      }

      return { ...base, text }
    }

    if (
      prize.kind === "percent"
        ? !isWhole(prize.value, 1, 100)
        : !isWhole(prize.value, 1, MAX_PRICE)
    ) {
      throw invalid("Enter how much the prize takes off.")
    }

    if (prize.minOrder && !isWhole(prize.minOrder, 1, MAX_PRICE)) {
      throw invalid("Enter the amount in so'm.")
    }

    return {
      ...base,
      value: prize.value,
      ...(prize.minOrder ? { minOrder: prize.minOrder } : {}),
    }
  })
}

const startOfDay = (day: string) => endOfDay(day) - DAY_MS

const cleanOffer = async (
  ctx: MutationCtx,
  organizationId: string,
  input: OfferInput
) => {
  const words = (field: keyof typeof LENGTHS) =>
    input[field]?.trim().slice(0, LENGTHS[field]) || undefined
  const { kind } = input
  const [product, promo] = await Promise.all([
    input.productId ? ctx.db.get(input.productId) : null,
    input.promoCodeId ? ctx.db.get(input.promoCodeId) : null,
  ])

  if (
    (input.productId && product?.organizationId !== organizationId) ||
    (kind === "product" && !product)
  ) {
    throw invalid("Choose a product.")
  }

  if (
    kind === "discount" &&
    (promo?.organizationId !== organizationId || promo.fromOfferId)
  ) {
    throw invalid("Choose one of your promo codes.")
  }

  if (kind === "wheel" && !isWhole(input.codeDays, 1, 90)) {
    throw invalid("A code from the wheel can work from 1 to 90 days.")
  }

  if (input.when === "seconds" && !isWhole(input.seconds, 1, 600)) {
    throw invalid("Enter from 1 to 600 seconds.")
  }

  if (!isWhole(input.quietDays, 1, 90)) {
    throw invalid("Enter from 1 to 90 days.")
  }

  const startsAt = input.firstDay ? startOfDay(input.firstDay) : undefined
  const endsAt = input.lastDay ? endOfDay(input.lastDay) : undefined

  if (startsAt !== undefined && endsAt !== undefined && endsAt <= startsAt) {
    throw invalid("The last day is before the first one.")
  }

  return {
    kind,
    title: words("title"),
    text: words("text"),
    button: words("button"),
    question: kind === "message" && !product ? words("question") : undefined,
    productId:
      kind === "product" || kind === "message" ? input.productId : undefined,
    promoCodeId: kind === "discount" ? input.promoCodeId : undefined,
    prizes: kind === "wheel" ? cleanPrizes(input.prizes ?? []) : undefined,
    codeDays: kind === "wheel" ? input.codeDays : undefined,
    when: input.when,
    seconds: input.when === "seconds" ? input.seconds : undefined,
    page: words("page"),
    newOnly: input.newOnly,
    startsAt,
    endsAt,
    quietDays: input.quietDays,
  }
}

const getOwned = async (
  ctx: QueryCtx | MutationCtx,
  offerId: Id<"siteOffers">
) => {
  const { orgId } = await requireOrganizationIdentity(ctx)
  const offer = await ctx.db.get(offerId)

  if (!offer || offer.organizationId !== orgId) {
    throw new ConvexError({ code: "NOT_FOUND", message: "Offer not found" })
  }

  return offer
}

/** What became of an offer in the last 30 days. */
const numbersOf = async (ctx: QueryCtx, offer: Doc<"siteOffers">) => {
  const since = Date.now() - STATS_DAYS * DAY_MS
  const [days, sales] = await Promise.all([
    ctx.db
      .query("siteOfferDays")
      .withIndex("by_offer_id_and_day_and_shard", (q) =>
        q.eq("offerId", offer._id).gt("day", dayInTashkent(since))
      )
      .collect(),
    ctx.db
      .query("siteOfferOrders")
      .withIndex("by_offer_id_and_created_at", (q) =>
        q.eq("offerId", offer._id).gt("createdAt", since)
      )
      .take(MAX_COUNTED_ORDERS),
  ])
  // Read from the orders themselves, so one that is cancelled stops counting.
  const orders = (
    await Promise.all(sales.map((sale) => ctx.db.get(sale.orderId)))
  ).filter((order) => order && order.status !== "cancelled")
  const sum = (field: "seen" | "taken" | "closed" | "phones") =>
    days.reduce((total, day) => total + day[field], 0)

  return {
    seen: sum("seen"),
    taken: sum("taken"),
    closed: sum("closed"),
    phones: sum("phones"),
    orders: orders.length,
    sold: orders.reduce((total, order) => total + order!.total, 0),
  }
}

export const getAll = query({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const [offers, sells, widget] = await Promise.all([
      ctx.db
        .query("siteOffers")
        .withIndex("by_organization_id", (q) => q.eq("organizationId", orgId))
        .order("desc")
        .take(MAX_OFFERS),
      sellsInWebChat(ctx, orgId),
      resolveWidgetSettings(ctx, { organizationId: orgId }),
    ])

    return {
      sells,
      /** The look the chat button already has on their website. */
      button: {
        color: widget?.appearance?.launcherColor ?? null,
        isLeft: widget?.appearance?.launcherPosition === "bottom-left",
      },
      offers: await Promise.all(
        offers.map(async ({ organizationId: _, ...offer }) => {
          const doc = { ...offer, organizationId: orgId }
          const [parts, numbers, stock] = await Promise.all([
            offerParts(ctx, doc),
            numbersOf(ctx, doc),
            offer.kind === "wheel" ? getStock(ctx, offer._id) : null,
          ])

          return {
            ...offer,
            ...numbers,
            problem: offerProblem(doc, { sells, ...parts }),
            /** A promo code's own last day also ends its offer. */
            stopsAt: offerWindow(doc, parts.promo).endsAt,
            won: (offer.prizes ?? []).map((prize) => ({
              id: prize.id,
              count: wonCount(stock, prize.id),
            })),
            product: parts.product
              ? {
                  name: parts.product.name,
                  price: parts.product.price,
                  imageUrl: parts.product.imageStorageId
                    ? await ctx.storage.getUrl(parts.product.imageStorageId)
                    : null,
                }
              : null,
            promo: parts.promo
              ? {
                  code: parts.promo.code,
                  kind: parts.promo.kind,
                  value: parts.promo.value,
                  minOrder: parts.promo.minOrder,
                  endsAt: parts.promo.endsAt,
                }
              : null,
          }
        })
      ),
    }
  },
})

/** Always made switched off. */
export const create = mutation({
  args: offerFields,
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const fields = await cleanOffer(ctx, orgId, args)
    const existing = await ctx.db
      .query("siteOffers")
      .withIndex("by_organization_id", (q) => q.eq("organizationId", orgId))
      .take(MAX_OFFERS)

    if (existing.length >= MAX_OFFERS) {
      throw invalid("You can have up to 20 offers. Delete an old one first.")
    }

    const now = Date.now()

    return await ctx.db.insert("siteOffers", {
      organizationId: orgId,
      ...fields,
      isActive: false,
      createdAt: now,
      updatedAt: now,
    })
  },
})

export const update = mutation({
  args: { offerId: v.id("siteOffers"), ...offerFields },
  handler: async (ctx, { offerId, ...args }) => {
    const offer = await getOwned(ctx, offerId)
    const fields = await cleanOffer(ctx, offer.organizationId, {
      ...args,
      kind: offer.kind,
    })
    const stock = fields.prizes ? await getStock(ctx, offer._id) : null

    await ctx.db.patch(offer._id, {
      ...fields,
      // A raised limit puts a prize back on the wheel.
      goneIds: fields.prizes
        ?.filter((prize) => wonCount(stock, prize.id) >= prize.limit)
        .map((prize) => prize.id),
      updatedAt: Date.now(),
    })
  },
})

const PROBLEM_TEXT = {
  not_selling:
    "Your assistant doesn't take orders in the website chat yet, so this offer can't be used.",
  no_product: "This product is no longer on sale. Choose another one.",
  sold_out: "This product is sold out. Choose another one.",
  no_code: "This promo code no longer works. Choose another one.",
  prizes_gone: "All the prizes have been won. Add more first.",
}

export const setActive = mutation({
  args: { offerId: v.id("siteOffers"), isActive: v.boolean() },
  handler: async (ctx, args) => {
    const offer = await getOwned(ctx, args.offerId)

    if (args.isActive) {
      const parts = await offerParts(ctx, offer)
      const problem = offerProblem(offer, {
        sells: await sellsInWebChat(ctx, offer.organizationId),
        ...parts,
      })

      if (problem) {
        throw invalid(PROBLEM_TEXT[problem])
      }

      const { endsAt } = offerWindow(offer, parts.promo)

      if (endsAt !== undefined && endsAt <= Date.now()) {
        throw invalid("Its last day has already passed. Choose a new one.")
      }
    }

    await ctx.db.patch(offer._id, {
      isActive: args.isActive,
      updatedAt: Date.now(),
    })
  },
})

/** Codes already won keep working: they were promised. */
export const remove = mutation({
  args: { offerId: v.id("siteOffers") },
  handler: async (ctx, args) => {
    const offer = await getOwned(ctx, args.offerId)
    const stock = await getStock(ctx, offer._id)

    if (stock) {
      await ctx.db.delete(stock._id)
    }

    await ctx.db.delete(offer._id)
  },
})

/** The latest people who spun a wheel, for the owner to call and reward. */
export const getSpins = query({
  args: { offerId: v.id("siteOffers") },
  handler: async (ctx, args) => {
    const offer = await getOwned(ctx, args.offerId)
    const spins = await ctx.db
      .query("siteOfferSpins")
      .withIndex("by_offer_id_and_created_at", (q) =>
        q.eq("offerId", offer._id)
      )
      .order("desc")
      .take(WINNERS)

    return await Promise.all(
      spins.map(async (spin) => {
        const promo = spin.promoCodeId
          ? await ctx.db.get(spin.promoCodeId)
          : null

        return {
          _id: spin._id,
          phone: spin.phone,
          kind: spin.kind,
          value: spin.value,
          text: spin.text,
          code: spin.code,
          isUsed: (promo?.usedCount ?? 0) > 0,
          endsAt: spin.endsAt,
          orderNumber: spin.orderNumber,
          givenAt: spin.givenAt,
          createdAt: spin.createdAt,
        }
      })
    )
  },
})

export const setGiven = mutation({
  args: { spinId: v.id("siteOfferSpins"), given: v.boolean() },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const spin = await ctx.db.get(args.spinId)

    if (!spin || spin.organizationId !== orgId || spin.kind !== "gift") {
      throw new ConvexError({ code: "NOT_FOUND", message: "Prize not found" })
    }

    await ctx.db.patch(spin._id, {
      givenAt: args.given ? Date.now() : undefined,
    })
  },
})
