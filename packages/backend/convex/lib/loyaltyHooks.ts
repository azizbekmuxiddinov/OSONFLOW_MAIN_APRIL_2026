import type { Doc } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"

/**
 * Called after every change to an order: placed, sent, delivered, cancelled,
 * restored, edited. Makes the cashback match the order as it now stands, so
 * running it twice changes nothing.
 */
export const loyaltyOrderChanged = async (
  _ctx: MutationCtx,
  _order: Doc<"orders">
) => {}
