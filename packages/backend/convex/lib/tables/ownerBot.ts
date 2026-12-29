import { defineTable } from "convex/server"
import { v } from "convex/values"

const orderStatusValidator = v.union(
  v.literal("new"),
  v.literal("sent"),
  v.literal("delivered"),
  v.literal("cancelled")
)

/** What the bot asked and is waiting to hear, one thing at a time. */
export const ownerBotQuestionValidator = v.union(
  v.object({ kind: v.literal("draft_price"), draftId: v.id("ownerBotDrafts") }),
  v.object({ kind: v.literal("draft_name"), draftId: v.id("ownerBotDrafts") }),
  v.object({ kind: v.literal("product_price"), productId: v.id("products") }),
  /** A price was typed and is shown back; nothing changes before the tap. */
  v.object({
    kind: v.literal("confirm_price"),
    productId: v.id("products"),
    from: v.number(),
    price: v.number(),
  }),
  v.object({ kind: v.literal("product_stock"), productId: v.id("products") })
)

/** Tables of: Running the shop from the team's Telegram bot. Spread into `schema.ts`. */
export const ownerBotTables = {
  // One private chat with the bot, which may be linked to several shops.
  ownerBotChats: defineTable({
    chatId: v.string(),
    /** The shop picked with /shop. Checked against the links every time. */
    organizationId: v.optional(v.string()),
    question: v.optional(ownerBotQuestionValidator),
    askedAt: v.optional(v.number()),
    /** What was sent before the shop was picked, to go on with afterwards. */
    held: v.optional(
      v.object({ text: v.optional(v.string()), album: v.optional(v.string()) })
    ),
    /** The command menu this chat was last given, so it is set only on change. */
    menu: v.optional(v.string()),
    updatedAt: v.number(),
  }).index("by_chat_id", ["chatId"]),
  // Telegram sends an update again when it is unsure we got it.
  ownerBotUpdates: defineTable({ updateId: v.number() }).index("by_update_id", [
    "updateId",
  ]),
  // Photos of one message or album, gathered before they are read together.
  ownerBotPhotos: defineTable({
    chatId: v.string(),
    album: v.string(),
    messageId: v.number(),
    fileId: v.string(),
    caption: v.optional(v.string()),
  }).index("by_chat_id_and_album", ["chatId", "album"]),
  // A product read from a photo. It is nothing to customers until "Put on sale".
  ownerBotDrafts: defineTable({
    organizationId: v.string(),
    chatId: v.string(),
    album: v.string(),
    messageId: v.optional(v.number()),
    /** Telegram keeps the photo; it is copied here only when put on sale. */
    fileId: v.string(),
    name: v.string(),
    description: v.optional(v.string()),
    price: v.optional(v.number()),
    /** The words the price was read from. Unset once the owner typed one. */
    priceText: v.optional(v.string()),
    sizes: v.array(v.string()),
    status: v.union(
      v.literal("open"),
      v.literal("added"),
      v.literal("dropped")
    ),
    productId: v.optional(v.id("products")),
  })
    .index("by_chat_id", ["chatId"])
    .index("by_chat_id_and_message_id", ["chatId", "messageId"]),
  // The last move made to an order from Telegram: who, and what Undo returns to.
  ownerBotMoves: defineTable({
    organizationId: v.string(),
    orderId: v.id("orders"),
    from: orderStatusValidator,
    to: orderStatusValidator,
    userName: v.string(),
    at: v.number(),
  }).index("by_order_id", ["orderId"]),
}
