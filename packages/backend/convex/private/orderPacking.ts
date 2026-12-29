import { ConvexError, v } from "convex/values"
import type { Doc, Id } from "../_generated/dataModel"
import { mutation, query, type MutationCtx } from "../_generated/server"
import { syncOrderCustomer } from "../lib/customerStore"
import { afterOrderChanged } from "../lib/orderHooks"
import { requireOrganizationIdentity } from "../lib/organizationIdentity"
import { scheduleOrderUpdate } from "../lib/orderUpdateStore"
import { matches, statusValidator } from "./orders"

/** Sending the day's orders in one go: marking, printing, downloading. */

export const MAX_BULK_ORDERS = 50
const EXPORT_LIMIT = 2000

/** Apart enough that a full batch stays under Telegram's limit per bot. */
export const UPDATE_SPACING_MS = 100

/** Every order asked for, all of this business, or an error and no change. */
export const getOwnedMany = async (ctx: MutationCtx, orderIds: Id<"orders">[]) => {
  const { orgId } = await requireOrganizationIdentity(ctx)
  const unique = Array.from(new Set(orderIds))

  if (unique.length > MAX_BULK_ORDERS) {
    throw new ConvexError({
      code: "INVALID_INPUT",
      message: `Choose up to ${MAX_BULK_ORDERS} orders at a time.`,
    })
  }

  const orders: Doc<"orders">[] = []

  for (const orderId of unique) {
    const order = await ctx.db.get(orderId)

    if (!order || order.organizationId !== orgId) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Order not found" })
    }

    orders.push(order)
  }

  return orders
}

/**
 * Marks the ones still waiting as sent and says which they were: an order a
 * teammate has just sent or cancelled is left as it is.
 */
export const markSent = mutation({
  args: { orderIds: v.array(v.id("orders")) },
  handler: async (ctx, args) => {
    const orders = (await getOwnedMany(ctx, args.orderIds)).filter(
      (order) => order.status === "new"
    )

    for (const [index, order] of orders.entries()) {
      await ctx.db.patch(order._id, { status: "sent", updatedAt: Date.now() })
      await scheduleOrderUpdate(ctx, order, "sent", index * UPDATE_SPACING_MS)
      await syncOrderCustomer(ctx, order._id)
      await afterOrderChanged(ctx, order._id)
    }

    return { orderIds: orders.map((order) => order._id) }
  },
})

/** The other half of "Undo". */
export const undoMarkSent = mutation({
  args: { orderIds: v.array(v.id("orders")) },
  handler: async (ctx, args) => {
    for (const order of await getOwnedMany(ctx, args.orderIds)) {
      if (order.status === "sent") {
        await ctx.db.patch(order._id, { status: "new", updatedAt: Date.now() })
        await syncOrderCustomer(ctx, order._id)
        await afterOrderChanged(ctx, order._id)
      }
    }
  },
})

/** Every order the list is showing, newest first, for the spreadsheet. */
export const getForExport = query({
  args: {
    status: v.optional(statusValidator),
    search: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const status = args.status
    const search = args.search?.trim()
    const orders = await (
      status
        ? ctx.db
            .query("orders")
            .withIndex("by_organization_id_and_status", (q) =>
              q.eq("organizationId", orgId).eq("status", status)
            )
        : ctx.db
            .query("orders")
            .withIndex("by_organization_id_and_created_at", (q) =>
              q.eq("organizationId", orgId)
            )
    )
      .order("desc")
      .take(EXPORT_LIMIT)

    return search ? orders.filter((order) => matches(order, search)) : orders
  },
})
