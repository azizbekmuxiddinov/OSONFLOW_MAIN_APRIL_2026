import type { Doc } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"

/** Called in the transaction that places an order. Must never throw. */
export const commentOrderPlaced = async (
  _ctx: MutationCtx,
  _order: Doc<"orders">
) => {}
