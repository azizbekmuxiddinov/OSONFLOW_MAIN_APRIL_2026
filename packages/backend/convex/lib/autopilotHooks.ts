import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"

/** Called in the transaction that places an order. Must never throw. */
export const autopilotOrderPlaced = async (
  _ctx: MutationCtx,
  _order: Doc<"orders">
) => {}

/** A product may have come back on sale. Called after its stock went up. */
export const autopilotStockChanged = async (
  _ctx: MutationCtx,
  _productId: Id<"products">
) => {}
