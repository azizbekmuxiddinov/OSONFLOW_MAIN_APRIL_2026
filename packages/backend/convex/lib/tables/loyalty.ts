import { defineTable } from "convex/server"
import { v } from "convex/values"

/** Tables of: Cashback and goes-well-with. Spread into `schema.ts`. */
export const loyaltyTables = {
  // No row: the business has never switched cashback on.
  loyaltySettings: defineTable({
    organizationId: v.string(),
    isActive: v.boolean(),
    /** Whole percent of the goods paid for that comes back, 1 to 30. */
    percent: v.number(),
    /** How much of the next order's goods it may pay for, in percent. */
    maxShare: v.number(),
    /** Unused cashback ends this long after the customer's last order. */
    expiresAfterDays: v.optional(v.number()),
    /** Those days are never counted from before this moment. */
    countsFrom: v.number(),
    updatedAt: v.number(),
  }).index("by_organization_id", ["organizationId"]),
  // given - used - ended = owed, always.
  loyaltyTotals: defineTable({
    organizationId: v.string(),
    given: v.number(),
    used: v.number(),
    ended: v.number(),
    owed: v.number(),
    /** Orders partly paid with cashback, and the cash they brought. */
    paidOrders: v.number(),
    paidOrdersTotal: v.number(),
    /** Customers with at least one such order. */
    customersBack: v.number(),
  }).index("by_organization_id", ["organizationId"]),
  // One balance per phone number. It equals the sum of its entries.
  loyaltyAccounts: defineTable({
    organizationId: v.string(),
    phone: v.string(),
    balance: v.number(),
    paidOrders: v.number(),
    /** The last order or gift; unused cashback ends counting from here. */
    activeAt: v.number(),
    /** What ended unused, so undoing an order from before does not ask for it. */
    lapsed: v.number(),
    lapsedAt: v.optional(v.number()),
    /** When the one scheduled look at whether it has ended will run. */
    expiryCheckAt: v.optional(v.number()),
  })
    .index("by_organization_id_and_phone", ["organizationId", "phone"])
    .index("by_organization_id_and_balance", ["organizationId", "balance"]),
  // Every plus and minus. Never changed or deleted.
  loyaltyEntries: defineTable({
    organizationId: v.string(),
    accountId: v.id("loyaltyAccounts"),
    kind: v.union(
      v.literal("earned"),
      v.literal("earned_undone"),
      v.literal("used"),
      v.literal("used_returned"),
      v.literal("added"),
      v.literal("removed"),
      v.literal("ended")
    ),
    amount: v.number(),
    orderId: v.optional(v.id("orders")),
    orderNumber: v.optional(v.number()),
    /** Why the team changed it by hand, and who. */
    reason: v.optional(v.string()),
    byUserId: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_account_id", ["accountId"])
    .index("by_organization_id", ["organizationId"]),
  // What one order has put on and taken off balances so far.
  loyaltyOrders: defineTable({
    organizationId: v.string(),
    orderId: v.id("orders"),
    /** The percent that was on when it was placed: what the customer was told. */
    percent: v.number(),
    used: v.number(),
    usedAccountId: v.optional(v.id("loyaltyAccounts")),
    earned: v.number(),
    earnedAccountId: v.optional(v.id("loyaltyAccounts")),
    earnedAt: v.optional(v.number()),
    /** The part of `earned` that ended unused before the order was undone. */
    lapsed: v.number(),
    /** Undone after the customer had spent it: taken from what comes next. */
    owes: v.boolean(),
  })
    .index("by_order_id", ["orderId"])
    .index("by_earned_account_id_and_owes", ["earnedAccountId", "owes"]),
  // What has been brought up while an order is put together in a chat.
  loyaltyChats: defineTable({
    organizationId: v.string(),
    conversationId: v.id("conversations"),
    offeredBonus: v.optional(v.boolean()),
    declinedBonus: v.optional(v.boolean()),
    suggestedProductId: v.optional(v.id("products")),
    updatedAt: v.number(),
  }).index("by_conversation_id", ["conversationId"]),
}
