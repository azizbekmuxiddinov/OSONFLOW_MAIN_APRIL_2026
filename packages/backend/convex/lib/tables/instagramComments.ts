import { defineTable } from "convex/server"
import { v } from "convex/values"

/** Tables of: Instagram comments to Direct, and product import. Spread into `schema.ts`. */
export const instagramCommentsTables = {
  /** What the owner wants answered, and with what. */
  commentRules: defineTable({
    organizationId: v.string(),
    isEnabled: v.boolean(),
    /** Unset means every post. */
    post: v.optional(
      v.object({
        mediaId: v.string(),
        caption: v.optional(v.string()),
        permalink: v.optional(v.string()),
        /** Our own copy: Instagram's picture links stop working after a while. */
        imageStorageId: v.optional(v.id("_storage")),
      })
    ),
    anyComment: v.boolean(),
    asksPrice: v.boolean(),
    words: v.array(v.string()),
    /** Told with its name, price and sizes as they are when someone comments. */
    productId: v.optional(v.id("products")),
    message: v.optional(v.string()),
    publicReply: v.optional(v.string()),
    answeredCount: v.number(),
    wroteBackCount: v.number(),
    orderCount: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_organization_id_and_enabled", ["organizationId", "isEnabled"]),
  /** Every comment a rule matched, once, and what came of it. */
  commentReplies: defineTable({
    organizationId: v.string(),
    integrationId: v.id("instagramIntegrations"),
    ruleId: v.id("commentRules"),
    commentId: v.string(),
    mediaId: v.optional(v.string()),
    senderId: v.string(),
    /** Who the Direct went to, and will answer as; the sender until it is sent. */
    recipientId: v.string(),
    username: v.optional(v.string()),
    commentText: v.string(),
    /** What the post says, for the assistant; only when no product does. */
    caption: v.optional(v.string()),
    text: v.optional(v.string()),
    status: v.union(
      v.literal("sending"),
      v.literal("sent"),
      v.literal("skipped"),
      v.literal("failed")
    ),
    reason: v.optional(
      v.union(
        /** Already answered this person under this post today. */
        v.literal("already_today"),
        v.literal("product_gone"),
        v.literal("too_many"),
        v.literal("reconnect"),
        v.literal("no_permission"),
        v.literal("refused"),
        v.literal("unsure")
      )
    ),
    error: v.optional(v.string()),
    publicReplyStatus: v.optional(
      v.union(v.literal("sent"), v.literal("failed"))
    ),
    /** Set once they answer in Direct; from then on it is a normal chat. */
    wroteBackAt: v.optional(v.number()),
    contactSessionId: v.optional(v.id("contactSessions")),
    orderId: v.optional(v.id("orders")),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_organization_id_and_comment_id", ["organizationId", "commentId"])
    .index("by_organization_id_and_created_at", ["organizationId", "createdAt"])
    .index("by_organization_id_and_sender_id_and_created_at", [
      "organizationId",
      "senderId",
      "createdAt",
    ])
    .index("by_integration_id_and_recipient_id_and_wrote_back_at", [
      "integrationId",
      "recipientId",
      "wroteBackAt",
    ])
    .index("by_contact_session_id_and_wrote_back_at", [
      "contactSessionId",
      "wroteBackAt",
    ]),
  /** Whether Instagram agreed to tell us about comments, and when it last did. */
  commentDelivery: defineTable({
    organizationId: v.string(),
    isSubscribed: v.boolean(),
    error: v.optional(v.string()),
    checkedAt: v.number(),
    lastCommentAt: v.optional(v.number()),
  }).index("by_organization_id", ["organizationId"]),
}
