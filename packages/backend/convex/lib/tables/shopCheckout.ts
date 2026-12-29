import { defineTable } from "convex/server"
import { v } from "convex/values"

/** Tables of: Cart and checkout on the shop page and inside Telegram. Spread into `schema.ts`. */
export const shopCheckoutTables = {
  shopCheckoutSettings: defineTable({
    organizationId: v.string(),
    /** Orders without a chat. Unset: wherever the assistant takes orders. */
    ordersOnPage: v.optional(v.boolean()),
    /** The owner wants the shop to open inside their Telegram bot. */
    telegramShop: v.optional(v.boolean()),
    /** What Telegram last accepted, so a changed address or bot is noticed. */
    menuButton: v.optional(v.object({ botId: v.number(), url: v.string() })),
    menuError: v.optional(v.string()),
    /** Whether a t.me/<bot>?startapp link works; only @BotFather can allow it. */
    hasDirectLink: v.optional(v.boolean()),
    updatedAt: v.number(),
  }).index("by_organization_id", ["organizationId"]),
  // Orders placed in a browser, under a hash of the secret only that browser
  // holds. It finds a customer's own orders again, and makes a second tap of
  // the same checkout (`key`) the same order.
  shopCheckouts: defineTable({
    organizationId: v.string(),
    buyer: v.string(),
    key: v.string(),
    orderId: v.id("orders"),
    createdAt: v.number(),
  })
    .index("by_buyer_and_key", ["organizationId", "buyer", "key"])
    .index("by_buyer_and_created_at", ["organizationId", "buyer", "createdAt"]),
}
