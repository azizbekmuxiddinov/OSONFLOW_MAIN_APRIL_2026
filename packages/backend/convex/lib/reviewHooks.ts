import { internal } from "../_generated/api"
import type { Doc } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"
import { DAY_MS, politeTime } from "./autopilotRules"
import { customerPhone } from "./customers"
import { findReviewAsk, getReviewSettings } from "./reviewStore"

/** An old order whose address is corrected today was not delivered today. */
const TOO_OLD_MS = 30 * DAY_MS

/**
 * After every change to an order. Safe to run twice. Reviews already written
 * stay: calling an order cancelled must not be a way to lose a bad one.
 */
export const reviewOrderChanged = async (
  ctx: MutationCtx,
  order: Doc<"orders">
) => {
  const ask = await findReviewAsk(ctx, order._id)

  if (order.status !== "delivered") {
    if (ask?.status === "waiting") {
      await ctx.db.delete(ask._id)
    }

    return
  }

  const now = Date.now()

  if (ask || order.createdAt < now - TOO_OLD_MS) {
    return
  }

  const settings = await getReviewSettings(ctx, order.organizationId)

  if (!settings.asking) {
    return
  }

  const askId = await ctx.db.insert("reviewAsks", {
    organizationId: order.organizationId,
    orderId: order._id,
    contactSessionId: order.contactSessionId,
    phone: customerPhone(order.phone) ?? undefined,
    channel: order.channel,
    status: "waiting",
    deliveredAt: now,
    attempt: 1,
  })

  await ctx.scheduler.runAt(
    politeTime(now + settings.afterDays * DAY_MS),
    internal.system.reviews.ask,
    { askId, attempt: 1 }
  )
}
