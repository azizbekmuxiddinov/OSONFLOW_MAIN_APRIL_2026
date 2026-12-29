import { internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"
import { politeTime } from "./autopilotRules"
import { findAutopilotRow, findWinningMessage } from "./autopilotStore"

/** Time to notice a typo in the stock before anyone is told. */
const SETTLE_MS = 60 * 1000

/** Called in the transaction that places an order. Must never throw. */
export const autopilotOrderPlaced = async (
  ctx: MutationCtx,
  order: Doc<"orders">
) => {
  try {
    const [quotes, waits] = await Promise.all([
      ctx.db
        .query("autopilotQuotes")
        .withIndex("by_contact_session_id_and_status", (q) =>
          q.eq("contactSessionId", order.contactSessionId).eq("status", "open")
        )
        .take(10),
      Promise.all(
        (["waiting", "told"] as const).map((status) =>
          ctx.db
            .query("autopilotWaits")
            .withIndex("by_contact_session_id_and_status", (q) =>
              q
                .eq("contactSessionId", order.contactSessionId)
                .eq("status", status)
            )
            .take(30)
        )
      ),
    ])

    for (const quote of quotes) {
      await ctx.db.patch(quote._id, { status: "ordered", remindAt: undefined })
    }

    for (const wait of waits.flat()) {
      if (order.items.some((item) => item.productId === wait.productId)) {
        await ctx.db.patch(wait._id, { status: "ordered" })
      }
    }

    // Whoever claimed the order first keeps it.
    const message = order.broughtBy
      ? null
      : await findWinningMessage(ctx, order)

    if (message) {
      await ctx.db.patch(message._id, {
        orderId: order._id,
        wonAt: order.createdAt,
        // Often the order is where they first give their name.
        ...(message.customerName ? {} : { customerName: order.customerName }),
      })
      await ctx.db.patch(order._id, { broughtBy: message.kind })
    }
  } catch (error) {
    console.error("Autopilot could not note an order", error)
  }
}

/** A product may have come back on sale. Called after its stock went up. */
export const autopilotStockChanged = async (
  ctx: MutationCtx,
  productId: Id<"products">
) => {
  const wait = await ctx.db
    .query("autopilotWaits")
    .withIndex("by_product_id_and_status", (q) =>
      q.eq("productId", productId).eq("status", "waiting")
    )
    .first()

  if (
    !wait ||
    !(await findAutopilotRow(ctx, wait.organizationId))?.back_in_stock?.enabled
  ) {
    return
  }

  await ctx.scheduler.runAt(
    politeTime(Date.now() + SETTLE_MS),
    (internal as any).system.autopilot.tellWaiting,
    { productId }
  )
}
