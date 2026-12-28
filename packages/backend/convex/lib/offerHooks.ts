import type { Doc } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"

/** Called in the transaction that places an order. Must never throw. */
export const offerOrderPlaced = async (
  _ctx: MutationCtx,
  _order: Doc<"orders">
) => {}
