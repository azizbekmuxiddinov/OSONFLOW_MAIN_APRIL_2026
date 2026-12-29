import { defineTable } from "convex/server"
import { v } from "convex/values"

const languageValidator = v.union(
  v.literal("uz"),
  v.literal("ru"),
  v.literal("en")
)

export const instantProductValidator = v.object({
  /** The number of the post, which is also what the photo is asked for by. */
  id: v.string(),
  /** Empty when the words do not say what it is. */
  name: v.string(),
  description: v.string(),
  price: v.number(),
  priceText: v.optional(v.string()),
  sizes: v.array(v.string()),
  /** On Telegram's servers; the address stops working after a while. */
  photo: v.optional(v.string()),
  /** The post as it is, phone numbers and all: never sent to a browser. */
  caption: v.string(),
})

/** Tables of: A shop shown to a visitor before they sign up. Spread into `schema.ts`. */
export const instantShopTables = {
  // One preview, seen only by whoever holds its secret, and gone in two days.
  instantShops: defineTable({
    tokenHash: v.string(),
    /** As typed, until Telegram says how it is written. Empty for the example. */
    channel: v.string(),
    title: v.optional(v.string()),
    /** The visitor's, then the channel's own. */
    language: languageValidator,
    status: v.union(
      v.literal("reading"),
      v.literal("ready"),
      v.literal("problem")
    ),
    /** What has been done so far, shown while it is being done. */
    step: v.union(v.literal("posts"), v.literal("names")),
    posts: v.number(),
    /** Posts with a photo, and those whose price is not one plain sum. */
    withPhoto: v.optional(v.number()),
    unclearPrice: v.optional(v.number()),
    products: v.array(instantProductValidator),
    problem: v.optional(v.string()),
    isExample: v.optional(v.boolean()),
    /** Where the visitor came from: a shop's address, "homepage" or "direct". */
    from: v.string(),
    questions: v.number(),
    photosReadAt: v.optional(v.number()),
    claimedBy: v.optional(v.string()),
    expiresAt: v.number(),
  })
    .index("by_token_hash", ["tokenHash"])
    .index("by_expires_at", ["expiresAt"]),
  // Names the model tidied, so a channel costs one small call a day.
  instantShopNames: defineTable({
    channel: v.string(),
    names: v.array(
      v.object({ id: v.string(), name: v.string(), isProduct: v.boolean() })
    ),
    at: v.number(),
  })
    .index("by_channel", ["channel"])
    .index("by_at", ["at"]),
  // Numbers only: how many tried and how many saw a shop, by day and by where
  // they came from.
  instantShopDays: defineTable({
    /** "2026-12-29", Tashkent time. */
    day: v.string(),
    from: v.string(),
    tried: v.number(),
    saw: v.number(),
  }).index("by_day_and_from", ["day", "from"]),
  // Where an organization came from.
  instantShopOrigins: defineTable({
    organizationId: v.string(),
    from: v.string(),
    day: v.string(),
    /** False for a shop that was with us before it looked at a preview. */
    isNew: v.boolean(),
    /** Suggested when the owner opens the shop page. */
    channel: v.optional(v.string()),
    title: v.optional(v.string()),
    /** How many products were brought over to be checked. */
    products: v.number(),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_day", ["day"]),
}
