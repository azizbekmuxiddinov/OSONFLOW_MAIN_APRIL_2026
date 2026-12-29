import { defineTable } from "convex/server"
import { v } from "convex/values"

/** Tables of: Couriers, their page and the cash they bring back. */

export const courierProblemValidator = v.union(
  v.literal("no_answer"),
  v.literal("refused"),
  v.literal("wrong_address"),
  v.literal("tomorrow")
)

export const courierTapResultValidator = v.union(
  v.literal("ok"),
  /** The order is no longer theirs, or has moved on: nothing was done. */
  v.literal("changed"),
  /** They delivered it, but by then the shop had taken it back or given it on. */
  v.literal("late"),
  v.literal("too_late")
)

export const couriersTables = {
  couriers: defineTable({
    organizationId: v.string(),
    name: v.string(),
    phone: v.optional(v.string()),
    isActive: v.boolean(),
    /** Their link carries the secret; only its hash is kept. */
    linkHash: v.optional(v.string()),
    linkMadeAt: v.optional(v.number()),
    linkOpenedAt: v.optional(v.number()),
    /** What they hold now: always the sum of their `courierCash`. */
    cash: v.optional(v.number()),
    /** Gone from every list. Kept for the orders they carried. */
    removedAt: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_link_hash", ["linkHash"]),

  // Every move of cash, one row each. Rows are only ever added: a mistake is
  // put right by another row.
  courierCash: defineTable({
    organizationId: v.string(),
    courierId: v.id("couriers"),
    /** More in the courier's hands, or less. */
    amount: v.number(),
    kind: v.union(
      /** Took it from the customer. */
      v.literal("delivered"),
      /** That order turned out not to be delivered, or not by them. */
      v.literal("undone"),
      v.literal("handover"),
      /** What was left at a handover and is not counted any more. */
      v.literal("settled"),
      v.literal("handover_undone")
    ),
    orderId: v.optional(v.id("orders")),
    orderNumber: v.optional(v.number()),
    /** The handover that `settled` belongs to or `handover_undone` cancels. */
    handoverId: v.optional(v.id("courierCash")),
    byUserId: v.optional(v.string()),
    byName: v.optional(v.string()),
    note: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_courier_id", ["courierId"])
    .index("by_courier_id_and_kind", ["courierId", "kind"])
    .index("by_handover_id", ["handoverId"]),

  // What couriers have to do with one order, and what it has put in whose hands.
  courierOrders: defineTable({
    organizationId: v.string(),
    orderId: v.id("orders"),
    /** Who has it now, and since when. */
    courierId: v.optional(v.id("couriers")),
    givenAt: v.optional(v.number()),
    /** Its place on the courier's list; a new one goes to the end. */
    position: v.number(),
    /** Everyone it was given to: only they may say anything about it. */
    carriers: v.array(v.id("couriers")),
    /** Set together while it stands as delivered by a courier. */
    deliveredBy: v.optional(v.id("couriers")),
    deliveredAt: v.optional(v.number()),
    amount: v.optional(v.number()),
    /** The courier pressed the button, so the courier may take it back. */
    isOwnTap: v.optional(v.boolean()),
    problem: v.optional(
      v.object({
        reason: v.union(courierProblemValidator, v.literal("late")),
        byCourierId: v.id("couriers"),
        /** As the order stood then. Once it moves, the problem is over. */
        status: v.string(),
        courierId: v.optional(v.id("couriers")),
      })
    ),
    problemAt: v.optional(v.number()),
    /** The last taps, so one sent twice is done once. */
    taps: v.optional(
      v.array(v.object({ key: v.string(), result: courierTapResultValidator }))
    ),
  })
    .index("by_order_id", ["orderId"])
    .index("by_delivered_by_and_delivered_at", ["deliveredBy", "deliveredAt"])
    .index("by_organization_id_and_problem_at", [
      "organizationId",
      "problemAt",
    ]),

  courierSettings: defineTable({
    organizationId: v.string(),
    /** Puts the courier's name and phone in the "on its way" message. */
    tellCustomer: v.boolean(),
    updatedAt: v.number(),
  }).index("by_organization_id", ["organizationId"]),
}
