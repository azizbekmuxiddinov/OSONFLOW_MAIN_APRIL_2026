import { defineTable } from "convex/server"
import { v } from "convex/values"

/** Tables of: Autopilot. Spread into `schema.ts`. */

export const autopilotKindValidator = v.union(
  v.literal("unfinished"),
  v.literal("back_in_stock"),
  v.literal("win_back")
)

const channelValidator = v.union(
  v.literal("widget"),
  v.literal("telegram"),
  v.literal("instagram"),
  v.literal("whatsapp")
)

/** Only the owner's own words; a missing language uses Osonflow's text. */
const textsValidator = v.object({
  uz: v.optional(v.string()),
  ru: v.optional(v.string()),
  en: v.optional(v.string()),
})

export const autopilotTables = {
  /** An automation the owner never set up has no field, which means off. */
  autopilotSettings: defineTable({
    organizationId: v.string(),
    unfinished: v.optional(
      v.object({
        enabled: v.boolean(),
        texts: textsValidator,
        delayHours: v.number(),
        promoCodeId: v.optional(v.id("promoCodes")),
      })
    ),
    back_in_stock: v.optional(
      v.object({ enabled: v.boolean(), texts: textsValidator })
    ),
    win_back: v.optional(
      v.object({
        enabled: v.boolean(),
        texts: textsValidator,
        quietDays: v.number(),
        promoCodeId: v.optional(v.id("promoCodes")),
      })
    ),
    /**
     * Customers who last wrote before this were already looked at, so each one
     * is written to once for each time they go quiet.
     */
    winBackThrough: v.optional(v.number()),
    updatedAt: v.number(),
    updatedBy: v.optional(v.string()),
  }).index("by_organization_id", ["organizationId"]),

  /** The last total a customer was shown in a chat and has not agreed to. */
  autopilotQuotes: defineTable({
    organizationId: v.string(),
    contactSessionId: v.id("contactSessions"),
    conversationId: v.id("conversations"),
    channel: channelValidator,
    items: v.array(
      v.object({
        productId: v.id("products"),
        name: v.string(),
        option: v.optional(v.string()),
        quantity: v.number(),
      })
    ),
    total: v.number(),
    phone: v.optional(v.string()),
    status: v.union(
      v.literal("open"),
      v.literal("reminded"),
      v.literal("ordered"),
      /** Nothing to remind them of any more; `reason` says why. */
      v.literal("dropped")
    ),
    reason: v.optional(v.string()),
    quotedAt: v.number(),
    remindedAt: v.optional(v.number()),
    /** When the reminder is planned, and which plan is the current one. */
    remindAt: v.optional(v.number()),
    attempt: v.number(),
  })
    .index("by_conversation_id", ["conversationId"])
    .index("by_contact_session_id_and_status", ["contactSessionId", "status"])
    .index("by_organization_id_and_status_and_quoted_at", [
      "organizationId",
      "status",
      "quotedAt",
    ])
    .index("by_quoted_at", ["quotedAt"]),

  /** Someone who said yes to hearing when a sold out product is back. */
  autopilotWaits: defineTable({
    organizationId: v.string(),
    productId: v.id("products"),
    option: v.optional(v.string()),
    contactSessionId: v.id("contactSessions"),
    conversationId: v.id("conversations"),
    channel: channelValidator,
    phone: v.optional(v.string()),
    status: v.union(
      v.literal("waiting"),
      v.literal("told"),
      /** It came back, but they could not be written to. */
      v.literal("missed"),
      v.literal("ordered"),
      v.literal("expired")
    ),
    toldAt: v.optional(v.number()),
  })
    .index("by_product_id_and_status", ["productId", "status"])
    .index("by_contact_session_id_and_status", ["contactSessionId", "status"])
    .index("by_organization_id_and_status", ["organizationId", "status"]),

  /** Every message Autopilot sent or could not send. */
  autopilotMessages: defineTable({
    organizationId: v.string(),
    kind: autopilotKindValidator,
    status: v.union(
      v.literal("sending"),
      v.literal("sent"),
      /** Tried once; it did not arrive, or nobody can say that it did. */
      v.literal("failed"),
      /** Not tried: the channel would not have allowed it. */
      v.literal("skipped")
    ),
    reason: v.optional(
      v.union(
        v.literal("window_closed"),
        v.literal("not_connected"),
        v.literal("left"),
        v.literal("blocked"),
        v.literal("refused"),
        v.literal("unsure")
      )
    ),
    error: v.optional(v.string()),
    text: v.optional(v.string()),
    /** Set once the words were carried into the chat that answers them. */
    carriedAt: v.optional(v.number()),
    channel: channelValidator,
    contactSessionId: v.id("contactSessions"),
    conversationId: v.id("conversations"),
    customerName: v.string(),
    phone: v.optional(v.string()),
    /** What the message was about, as it was called then. */
    about: v.optional(v.string()),
    productId: v.optional(v.id("products")),
    at: v.number(),
    /** The order it brought. Its worth is read from the order itself. */
    orderId: v.optional(v.id("orders")),
    wonAt: v.optional(v.number()),
  })
    .index("by_organization_id_and_at", ["organizationId", "at"])
    .index("by_organization_id_and_won_at", ["organizationId", "wonAt"])
    .index("by_organization_id_and_phone_and_at", [
      "organizationId",
      "phone",
      "at",
    ])
    .index("by_contact_session_id_and_at", ["contactSessionId", "at"]),
}
