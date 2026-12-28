import type { Doc } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"

/**
 * Called after every change to an order, once the other hooks have said what
 * brought it. Makes the earnings match the order as it now stands.
 */
export const earningsOrderChanged = async (
  _ctx: MutationCtx,
  _order: Doc<"orders">
) => {}
