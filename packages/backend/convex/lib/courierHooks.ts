import type { Doc } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"
import { settleCourierOrder } from "./courierStore"

/** After every change to an order. Safe to run twice. */
export const courierOrderChanged = async (
  ctx: MutationCtx,
  order: Doc<"orders">
) => {
  await settleCourierOrder(ctx, order)
}
