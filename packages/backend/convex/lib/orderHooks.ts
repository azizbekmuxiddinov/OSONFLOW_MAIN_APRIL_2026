import type { Id } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"
import { autopilotOrderPlaced, autopilotStockChanged } from "./autopilotHooks"
import { channelOrderPlaced, channelProductChanged } from "./channelHooks"
import { commentOrderPlaced } from "./commentHooks"
import { rememberVisitor } from "./contactSessionIdentity"
import { courierOrderChanged } from "./courierHooks"
import { earningsOrderChanged } from "./earningsHooks"
import { loyaltyOrderChanged } from "./loyaltyHooks"
import { offerOrderPlaced } from "./offerHooks"
import { reviewOrderChanged } from "./reviewHooks"

/**
 * The one place other features hear about orders and stock. Each feature owns
 * its own hook file; nothing else in the shop knows they exist.
 */

/** After every change to an order, including the first. */
export const afterOrderChanged = async (
  ctx: MutationCtx,
  orderId: Id<"orders">
) => {
  const order = await ctx.db.get(orderId)

  if (order) {
    await loyaltyOrderChanged(ctx, order)
    await earningsOrderChanged(ctx, order)
    await courierOrderChanged(ctx, order)
    await reviewOrderChanged(ctx, order)
  }
}

/**
 * Once, when an order is placed. Whoever brought the customer writes
 * `broughtBy` on the order; the first one to claim it wins.
 */
export const afterOrderPlaced = async (
  ctx: MutationCtx,
  orderId: Id<"orders">
) => {
  for (const hook of [
    autopilotOrderPlaced,
    offerOrderPlaced,
    commentOrderPlaced,
    channelOrderPlaced,
  ]) {
    // Read again each time: an earlier hook may have claimed the order.
    const order = await ctx.db.get(orderId)

    if (order) {
      await hook(ctx, order)
    }
  }

  const order = await ctx.db.get(orderId)

  if (order) {
    await rememberVisitor(ctx, order.contactSessionId)
  }

  await afterOrderChanged(ctx, orderId)
}

export const afterStockChanged = async (
  ctx: MutationCtx,
  productId: Id<"products">
) => {
  await autopilotStockChanged(ctx, productId)
  await channelProductChanged(ctx, productId)
}
