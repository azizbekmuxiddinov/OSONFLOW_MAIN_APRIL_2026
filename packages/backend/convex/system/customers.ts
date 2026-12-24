import { v } from "convex/values"
import { internal } from "../_generated/api"
import { internalMutation, type MutationCtx } from "../_generated/server"
import {
  assignContact,
  assignOrder,
  getCustomerSync,
} from "../lib/customerStore"

/**
 * Reads the orders and contacts a business already had into its customer
 * rows, a batch at a time. Each batch saves where it got to in the same
 * transaction as its rows, so a stop anywhere is picked up from there, and
 * doing a part twice changes nothing.
 */

const ORDERS_PER_BATCH = 40
const CONTACTS_PER_BATCH = 80
/** Leaves room between batches for the chats going on meanwhile. */
const PAUSE_MS = 250

export const scheduleFill = async (
  ctx: MutationCtx,
  organizationId: string,
  step: number,
  delayMs = 0
) => {
  await ctx.scheduler.runAfter(delayMs, internal.system.customers.fill, {
    organizationId,
    step,
  })
}

export const fill = internalMutation({
  args: { organizationId: v.string(), step: v.number() },
  handler: async (ctx, args): Promise<void> => {
    const sync = await getCustomerSync(ctx, args.organizationId)

    // Another run already did this batch.
    if (!sync || sync.phase === "done" || sync.step !== args.step) {
      return
    }

    let isDone: boolean
    let cursor: string

    if (sync.phase === "orders") {
      const batch = await ctx.db
        .query("orders")
        .withIndex("by_organization_id_and_number", (q) =>
          q.eq("organizationId", args.organizationId)
        )
        .paginate({ numItems: ORDERS_PER_BATCH, cursor: sync.cursor })

      for (const order of batch.page) {
        await assignOrder(ctx, order)
      }

      isDone = batch.isDone
      cursor = batch.continueCursor
    } else {
      const batch = await ctx.db
        .query("contactSessions")
        .withIndex("by_organization_id", (q) =>
          q.eq("organizationId", args.organizationId)
        )
        .paginate({ numItems: CONTACTS_PER_BATCH, cursor: sync.cursor })

      for (const session of batch.page) {
        await assignContact(ctx, session)
      }

      isDone = batch.isDone
      cursor = batch.continueCursor
    }

    const phase = !isDone
      ? sync.phase
      : sync.phase === "orders"
        ? ("contacts" as const)
        : ("done" as const)

    await ctx.db.patch(sync._id, {
      phase,
      cursor: isDone ? null : cursor,
      step: sync.step + 1,
      updatedAt: Date.now(),
    })

    if (phase !== "done") {
      await scheduleFill(ctx, args.organizationId, sync.step + 1, PAUSE_MS)
    }
  },
})
