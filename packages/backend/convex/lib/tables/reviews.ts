import { defineTable } from "convex/server"
import { v } from "convex/values"

/** Tables of: What customers say about what they bought. Spread into `schema.ts`. */

export const reviewPublishValidator = v.union(
  /** Four and five stars without photos or links; the rest waits. */
  v.literal("good"),
  v.literal("all"),
  v.literal("none")
)

export const reviewHiddenReasonValidator = v.union(
  v.literal("spam"),
  v.literal("insult"),
  /** The words are taken down; the stars still count. */
  v.literal("personal")
)

export const reviewAskReasonValidator = v.union(
  v.literal("window_closed"),
  v.literal("not_connected"),
  v.literal("left"),
  v.literal("blocked"),
  v.literal("refused"),
  v.literal("unsure"),
  /** Other messages kept going to them until it was too late to ask. */
  v.literal("busy")
)

export const reviewsTables = {
  /** No row means off. */
  reviewSettings: defineTable({
    organizationId: v.string(),
    asking: v.boolean(),
    afterDays: v.union(v.literal(1), v.literal(2), v.literal(3)),
    publish: reviewPublishValidator,
    updatedAt: v.number(),
  }).index("by_organization_id", ["organizationId"]),

  // One row per order, which is what keeps a customer from being asked twice.
  reviewAsks: defineTable({
    organizationId: v.string(),
    orderId: v.id("orders"),
    contactSessionId: v.id("contactSessions"),
    phone: v.optional(v.string()),
    channel: v.union(
      v.literal("widget"),
      v.literal("telegram"),
      v.literal("instagram"),
      v.literal("whatsapp")
    ),
    status: v.union(
      v.literal("waiting"),
      v.literal("sending"),
      v.literal("sent"),
      v.literal("failed"),
      v.literal("skipped")
    ),
    reason: v.optional(reviewAskReasonValidator),
    error: v.optional(v.string()),
    deliveredAt: v.number(),
    /** A planned run with an older number does nothing. */
    attempt: v.number(),
    /** As the customer writes; set when they were asked. */
    language: v.optional(
      v.union(v.literal("uz"), v.literal("ru"), v.literal("en"))
    ),
    text: v.optional(v.string()),
    /** When it was written, or given up on. */
    at: v.optional(v.number()),
    /** The message in Telegram whose answer is the words of this product. */
    wordsMessageId: v.optional(v.number()),
    wordsProductId: v.optional(v.id("products")),
  })
    .index("by_order_id", ["orderId"])
    .index("by_contact_session_id_and_at", ["contactSessionId", "at"])
    .index("by_organization_id_and_phone_and_at", [
      "organizationId",
      "phone",
      "at",
    ])
    .index("by_organization_id_and_at", ["organizationId", "at"]),

  // The secret in a customer's link opens one order. Only its hash is kept.
  reviewLinks: defineTable({
    organizationId: v.string(),
    orderId: v.id("orders"),
    hash: v.string(),
    from: v.union(v.literal("message"), v.literal("page")),
    expiresAt: v.number(),
  })
    .index("by_hash", ["hash"])
    .index("by_order_id_and_from", ["orderId", "from"]),

  // One row per product of an order. Written only by `storeReview`, which
  // keeps the sums on the product exact.
  reviews: defineTable({
    organizationId: v.string(),
    orderId: v.id("orders"),
    productId: v.id("products"),
    productName: v.string(),
    option: v.optional(v.string()),
    stars: v.number(),
    text: v.optional(v.string()),
    photos: v.array(v.id("_storage")),
    /** The name they chose to be shown under. */
    shownName: v.string(),
    status: v.union(
      v.literal("waiting"),
      v.literal("published"),
      v.literal("hidden")
    ),
    hiddenReason: v.optional(reviewHiddenReasonValidator),
    /** What the shop answered, for everyone to read. */
    answer: v.optional(v.string()),
    answeredAt: v.optional(v.number()),
    /** The team was told about a bad one. */
    alertedAt: v.optional(v.number()),
    writtenAt: v.number(),
    /** The customer's last change. */
    changedAt: v.number(),
  })
    .index("by_order_id", ["orderId"])
    .index("by_product_id_and_status_and_written_at", [
      "productId",
      "status",
      "writtenAt",
    ])
    .index("by_organization_id_and_status_and_written_at", [
      "organizationId",
      "status",
      "writtenAt",
    ])
    .index("by_organization_id_and_written_at", [
      "organizationId",
      "writtenAt",
    ]),

  // Photos sent for an order. One that no review took is deleted a day later.
  reviewPhotos: defineTable({
    organizationId: v.string(),
    orderId: v.id("orders"),
    storageId: v.id("_storage"),
  })
    .index("by_order_id", ["orderId"])
    .index("by_storage_id", ["storageId"]),
}
