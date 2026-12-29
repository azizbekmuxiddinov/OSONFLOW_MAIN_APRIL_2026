import type { Doc } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"

/** After every change to an order. Safe to run twice. */
export const courierOrderChanged = async (
  _ctx: MutationCtx,
  _order: Doc<"orders">
) => {}
