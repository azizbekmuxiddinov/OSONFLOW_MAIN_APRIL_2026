import { defineTable } from "convex/server"
import { v } from "convex/values"

export const channelLanguageValidator = v.union(
  v.literal("uz"),
  v.literal("ru"),
  v.literal("en")
)

export const channelDraftValidator = v.object({
  name: v.string(),
  description: v.string(),
  price: v.optional(v.number()),
  priceText: v.optional(v.string()),
  priceNote: v.optional(v.string()),
  sizes: v.array(v.string()),
  caption: v.string(),
  isExact: v.boolean(),
})

/** Tables of: The shop's own Telegram channel: importing products from it and posting to it. Spread into `schema.ts`. */
export const telegramChannelTables = {
  // Public pages of channels as last read, so that looking twice in a few
  // minutes asks Telegram once. `page` is a `ChannelPage` as JSON.
  telegramChannelPages: defineTable({
    channel: v.string(),
    /** 0 for the newest posts. */
    before: v.number(),
    page: v.string(),
    readAt: v.number(),
  })
    .index("by_channel_and_before", ["channel", "before"])
    .index("by_read_at", ["readAt"]),
  channelSettings: defineTable({
    organizationId: v.string(),
    /** The public name, without the @. */
    channel: v.string(),
    title: v.optional(v.string()),
    /** Which bot may post there, and Telegram's own id for the channel. */
    bot: v.optional(v.object({ id: v.number(), chatId: v.string() })),
    /** The language of the posts, and the owner's own line under each. */
    language: channelLanguageValidator,
    words: v.optional(v.string()),
    /** New posts of the channel become drafts. Unset time: switched off. */
    nextReadAt: v.optional(v.number()),
    lastPostId: v.optional(v.number()),
    readProblem: v.optional(v.string()),
    /** One product a day at this hour, Tashkent time. Unset time: off. */
    dailyHour: v.optional(v.number()),
    nextDailyAt: v.optional(v.number()),
    updatedAt: v.number(),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_next_read_at", ["nextReadAt"])
    .index("by_next_daily_at", ["nextDailyAt"]),
  // What became of a post of the channel, so that it is offered once.
  channelDrafts: defineTable({
    organizationId: v.string(),
    channel: v.string(),
    postId: v.number(),
    status: v.union(
      v.literal("waiting"),
      v.literal("added"),
      v.literal("skipped")
    ),
    /** Only while it waits for the owner. */
    draft: v.optional(channelDraftValidator),
    createdAt: v.number(),
  })
    .index("by_post", ["organizationId", "channel", "postId"])
    .index("by_status", ["organizationId", "status", "postId"]),
  // Products posted to the channel. `text` is what is on Telegram now.
  channelPosts: defineTable({
    organizationId: v.string(),
    productId: v.id("products"),
    productName: v.string(),
    /** Carried by the button, and from there into the order. */
    code: v.string(),
    channel: v.string(),
    chatId: v.string(),
    status: v.union(
      v.literal("waiting"),
      v.literal("sending"),
      v.literal("sent"),
      v.literal("failed"),
      /** The owner deleted it in Telegram. */
      v.literal("gone")
    ),
    isDaily: v.optional(v.boolean()),
    language: channelLanguageValidator,
    words: v.optional(v.string()),
    /** When it goes out, or went out. */
    sendAt: v.number(),
    messageId: v.optional(v.number()),
    hasPhoto: v.optional(v.boolean()),
    text: v.optional(v.string()),
    /** An edit is on its way at this moment, and will see what is true then. */
    refreshAt: v.optional(v.number()),
    /** Telegram's own words, or one of ours: sold_out, no_bot. */
    problem: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_code", ["code"])
    .index("by_product_id", ["productId", "status"])
    .index("by_organization_id_and_send_at", ["organizationId", "sendAt"])
    .index("by_status_and_send_at", ["organizationId", "status", "sendAt"])
    .index("by_message_id", ["organizationId", "channel", "messageId"]),
  // The last post whose button somebody pressed.
  channelVisits: defineTable({
    organizationId: v.string(),
    /** A contact session, or `telegram:<integration>:<chat>` before there is one. */
    visitor: v.string(),
    postId: v.id("channelPosts"),
    /** What the bot said about it, for a conversation that has not begun. */
    carry: v.optional(v.string()),
    at: v.number(),
  }).index("by_visitor", ["organizationId", "visitor"]),
  channelPostOrders: defineTable({
    organizationId: v.string(),
    postId: v.id("channelPosts"),
    orderId: v.id("orders"),
  }).index("by_post_id", ["postId"]),
}
