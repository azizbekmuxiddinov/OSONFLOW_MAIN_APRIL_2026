import { defineTable } from "convex/server"
import { v } from "convex/values"

/** Tables of: Website offers and the lucky wheel. Spread into `schema.ts`. */

export const offerKindValidator = v.union(
  v.literal("message"),
  v.literal("product"),
  v.literal("discount"),
  v.literal("wheel")
)

export const offerWhenValidator = v.union(
  v.literal("seconds"),
  v.literal("scroll"),
  v.literal("leaving"),
  v.literal("return")
)

export const offerPrizeValidator = v.object({
  id: v.string(),
  /** A gift is something the shop hands over itself; no code can carry it. */
  kind: v.union(v.literal("percent"), v.literal("fixed"), v.literal("gift")),
  value: v.optional(v.number()),
  text: v.optional(v.string()),
  minOrder: v.optional(v.number()),
  /** Out of 100 spins. What the prizes leave over is "no luck". */
  chance: v.number(),
  /** How many of these there are in all. */
  limit: v.number(),
})

export const siteOffersTables = {
  siteOffers: defineTable({
    organizationId: v.string(),
    kind: offerKindValidator,
    isActive: v.boolean(),
    /** The owner's own words. Unset: ours, in the visitor's language. */
    title: v.optional(v.string()),
    text: v.optional(v.string()),
    button: v.optional(v.string()),
    /** What a message's button sends into the chat. Unset: it only opens. */
    question: v.optional(v.string()),
    productId: v.optional(v.id("products")),
    promoCodeId: v.optional(v.id("promoCodes")),
    prizes: v.optional(v.array(offerPrizeValidator)),
    /** Prizes that have all been won. Kept here so the wheel drops them. */
    goneIds: v.optional(v.array(v.string())),
    /** How many days a code from the wheel works. */
    codeDays: v.optional(v.number()),
    when: offerWhenValidator,
    seconds: v.optional(v.number()),
    /** Only on pages whose address contains this. */
    page: v.optional(v.string()),
    newOnly: v.boolean(),
    startsAt: v.optional(v.number()),
    endsAt: v.optional(v.number()),
    /** Days it stays away from somebody who closed it. */
    quietDays: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_organization_id_and_is_active", ["organizationId", "isActive"]),
  // How many of each prize are gone. Apart from the offer, because every open
  // website listens to the offer and would reload it after every spin.
  siteOfferStock: defineTable({
    offerId: v.id("siteOffers"),
    won: v.array(v.object({ id: v.string(), count: v.number() })),
  }).index("by_offer_id", ["offerId"]),
  // One row per offer, day and shard, so many visitors never queue for one row.
  siteOfferDays: defineTable({
    organizationId: v.string(),
    offerId: v.id("siteOffers"),
    /** A calendar day in Uzbekistan: 2026-12-31. */
    day: v.string(),
    shard: v.number(),
    seen: v.number(),
    taken: v.number(),
    closed: v.number(),
    phones: v.number(),
  }).index("by_offer_id_and_day_and_shard", ["offerId", "day", "shard"]),
  siteOfferSpins: defineTable({
    organizationId: v.string(),
    offerId: v.id("siteOffers"),
    phone: v.string(),
    /** A secret only that visitor's browser holds. */
    browserId: v.string(),
    prizeId: v.union(v.string(), v.null()),
    kind: v.union(
      v.literal("percent"),
      v.literal("fixed"),
      v.literal("gift"),
      v.literal("none")
    ),
    value: v.optional(v.number()),
    text: v.optional(v.string()),
    minOrder: v.optional(v.number()),
    code: v.optional(v.string()),
    promoCodeId: v.optional(v.id("promoCodes")),
    endsAt: v.optional(v.number()),
    contactSessionId: v.optional(v.id("contactSessions")),
    /** The order a gift went out with, or the moment the owner ticked it. */
    orderNumber: v.optional(v.number()),
    givenAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_offer_id_and_phone", ["offerId", "phone"])
    .index("by_offer_id_and_browser_id", ["offerId", "browserId"])
    .index("by_offer_id_and_created_at", ["offerId", "createdAt"])
    .index("by_organization_id_and_phone", ["organizationId", "phone"]),
  // Which offer opened this visitor's chat, and when.
  siteOfferArrivals: defineTable({
    organizationId: v.string(),
    contactSessionId: v.id("contactSessions"),
    offerId: v.id("siteOffers"),
    at: v.number(),
  }).index("by_contact_session_id", ["contactSessionId"]),
  siteOfferOrders: defineTable({
    organizationId: v.string(),
    offerId: v.id("siteOffers"),
    orderId: v.id("orders"),
    createdAt: v.number(),
  })
    .index("by_offer_id_and_created_at", ["offerId", "createdAt"])
    .index("by_order_id", ["orderId"]),
}
