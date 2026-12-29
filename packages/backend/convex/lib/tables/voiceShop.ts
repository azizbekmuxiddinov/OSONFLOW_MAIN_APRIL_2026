import { defineTable } from "convex/server"
import { v } from "convex/values"

/** Tables of: Selling during a voice call. Spread into `schema.ts`. */
export const voiceShopTables = {
  // One row for each call in which products came up: what was on the screen,
  // what is in the basket and what was ordered. The basket lives here and not
  // in the browser, because the voice and the customer's finger both change it.
  voiceShopCalls: defineTable({
    organizationId: v.string(),
    contactSessionId: v.id("contactSessions"),
    conversationId: v.id("aiVoiceConversations"),
    /** What the customer is looking at now, best match first. */
    shelf: v.array(v.id("products")),
    /** Everything that was on the screen during the call. */
    seen: v.array(v.id("products")),
    items: v.array(
      v.object({
        productId: v.id("products"),
        name: v.string(),
        option: v.optional(v.string()),
        quantity: v.number(),
      })
    ),
    /** Goes up with every change, so an order is only for what was on screen. */
    version: v.number(),
    language: v.optional(
      v.union(v.literal("uz"), v.literal("ru"), v.literal("en"))
    ),
    orders: v.array(
      v.object({
        orderId: v.id("orders"),
        number: v.number(),
        total: v.number(),
        version: v.number(),
      })
    ),
    updatedAt: v.number(),
  }).index("by_conversation_id", ["conversationId"]),
}
