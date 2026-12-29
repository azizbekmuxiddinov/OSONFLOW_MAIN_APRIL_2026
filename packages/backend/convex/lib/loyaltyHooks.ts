import type { Doc } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"
import { settleOrder } from "./loyaltyStore"

/**
 * Called after every change to an order: placed, sent, delivered, cancelled,
 * restored, edited. Makes the cashback match the order as it now stands, so
 * running it twice changes nothing.
 */
export const loyaltyOrderChanged = async (
  ctx: MutationCtx,
  order: Doc<"orders">
) => {
  await settleOrder(ctx, order)
}
