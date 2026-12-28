import { v } from "convex/values"
import { internalMutation } from "../_generated/server"

/**
 * The customer was shown an exact total and has not agreed yet. Called on every
 * such quote, so it does nothing for a business without the automation.
 */
export const noteQuote = internalMutation({
  args: {
    organizationId: v.string(),
    threadId: v.string(),
    items: v.array(
      v.object({
        product: v.string(),
        option: v.optional(v.string()),
        quantity: v.number(),
      })
    ),
    total: v.number(),
    phone: v.optional(v.string()),
  },
  handler: async () => {},
})

/** Daily: customers who bought once and have been quiet since. */
export const sweepWinBack = internalMutation({
  args: {},
  handler: async () => {},
})
