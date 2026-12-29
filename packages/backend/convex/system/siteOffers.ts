import { v } from "convex/values"
import { internalMutation } from "../_generated/server"
import { retireWonCode } from "../private/promos"

/** Runs when a code won on a wheel ends, so they do not pile up for ever. */
export const retireCode = internalMutation({
  args: { promoCodeId: v.id("promoCodes") },
  handler: async (ctx, args) => await retireWonCode(ctx, args.promoCodeId),
})
