import { defineTable } from "convex/server"
import { v } from "convex/values"
import { orderBroughtByValidator, orderSourceValidator } from "../orderOrigin"

export const earningsChannelValidator = v.union(
  v.literal("widget"),
  v.literal("telegram"),
  v.literal("instagram"),
  v.literal("whatsapp")
)

const sums = { orders: v.number(), total: v.number() }

/** Tables of: What Osonflow earned, and the daily summary. Spread into `schema.ts`. */
export const earningsTables = {
  /**
   * What each order currently adds to its day, so that however often an order
   * changes, only the difference is applied. Nothing is counted for a
   * cancelled order, but its row stays: it is how the order is known.
   */
  earningsOrders: defineTable({
    organizationId: v.string(),
    orderId: v.id("orders"),
    /** Who bought. Unset while the order does not count. */
    buyer: v.optional(v.string()),
    orderedAt: v.number(),
    counted: v.optional(
      v.object({
        day: v.string(),
        /** Minutes after midnight, rounded down to five. */
        minute: v.number(),
        total: v.number(),
        isDelivered: v.boolean(),
        /** The buyer had already bought something before. */
        isRepeat: v.boolean(),
        source: orderSourceValidator,
        channel: earningsChannelValidator,
        broughtBy: v.optional(orderBroughtByValidator),
        items: v.array(
          v.object({
            productId: v.id("products"),
            name: v.string(),
            quantity: v.number(),
            total: v.number(),
          })
        ),
      })
    ),
  })
    .index("by_order_id", ["orderId"])
    .index("by_organization_id_and_buyer", [
      "organizationId",
      "buyer",
      "orderedAt",
    ]),
  /** One row per Tashkent day that had an order. */
  earningsDays: defineTable({
    organizationId: v.string(),
    day: v.string(),
    ...sums,
    delivered: v.object(sums),
    repeat: v.object(sums),
    places: v.array(
      v.object({
        source: orderSourceValidator,
        channel: earningsChannelValidator,
        ...sums,
      })
    ),
    brought: v.array(v.object({ by: orderBroughtByValidator, ...sums })),
    /** By time of day, so changed working hours need no recount. */
    times: v.array(v.object({ minute: v.number(), ...sums })),
    products: v.array(
      v.object({
        productId: v.id("products"),
        name: v.string(),
        quantity: v.number(),
        total: v.number(),
      })
    ),
  }).index("by_organization_id_and_day", ["organizationId", "day"]),
  /** How far reading the orders from before this page existed has got. */
  earningsSync: defineTable({
    organizationId: v.string(),
    isDone: v.boolean(),
    cursor: v.union(v.string(), v.null()),
    /** Which batch is next, so a batch that runs twice counts once. */
    step: v.number(),
    updatedAt: v.number(),
  }).index("by_organization_id", ["organizationId"]),
  earningsSettings: defineTable({
    organizationId: v.string(),
    /** The owner's own dollar rate; Osonflow never supplies one. */
    somPerDollar: v.optional(v.number()),
    updatedAt: v.number(),
  }).index("by_organization_id", ["organizationId"]),
  /** Who asked for something that was sold out: once per person and day. */
  earningsWanted: defineTable({
    organizationId: v.string(),
    productId: v.id("products"),
    contactSessionId: v.id("contactSessions"),
    day: v.string(),
  })
    .index("by_organization_id_and_day", ["organizationId", "day"])
    .index("by_contact_session_id_and_product_id_and_day", [
      "contactSessionId",
      "productId",
      "day",
    ]),
}
