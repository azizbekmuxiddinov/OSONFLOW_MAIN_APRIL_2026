import type { Doc } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"
import { countOrder, openDays, startEarnings } from "./earningsStore"

/**
 * Called after every change to an order, once the other hooks have said what
 * brought it. Makes the earnings match the order as it now stands.
 */
export const earningsOrderChanged = async (
  ctx: MutationCtx,
  order: Doc<"orders">
) => {
  const days = openDays(ctx, order.organizationId)

  await startEarnings(ctx, order.organizationId)
  await countOrder(ctx, days, order._id)
  await days.save()
}
