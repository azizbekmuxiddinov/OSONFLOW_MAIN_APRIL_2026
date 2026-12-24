import { ConvexError, v } from "convex/values"
import type { Id } from "../_generated/dataModel"
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server"
import { requireOrganizationIdentity } from "../lib/organizationIdentity"
import {
  checkOrderUpdateText,
  DEFAULT_ORDER_UPDATES,
  MAX_ORDER_UPDATE_LENGTH,
  ORDER_UPDATE_KINDS,
  ORDER_UPDATE_LANGUAGES,
} from "../lib/orderUpdates"
import {
  getOrderUpdateSettings,
  reachOrderCustomer,
} from "../lib/orderUpdateStore"

const DAY_MS = 24 * 60 * 60 * 1000
/** After this a customer who was never told has the order, or has called. */
const UNTOLD_DAYS = 3
const UNTOLD_LIMIT = 200

const textsValidator = v.object({
  uz: v.string(),
  ru: v.string(),
  en: v.string(),
})
const updateValidator = v.object({
  enabled: v.boolean(),
  texts: textsValidator,
})

const invalid = (message: string) =>
  new ConvexError({ code: "INVALID_INPUT", message })

const getOwnedOrder = async (
  ctx: QueryCtx | MutationCtx,
  orderId: Id<"orders">
) => {
  const { orgId } = await requireOrganizationIdentity(ctx)
  const order = await ctx.db.get(orderId)

  if (!order || order.organizationId !== orgId) {
    throw new ConvexError({ code: "NOT_FOUND", message: "Order not found" })
  }

  return order
}

export const getSettings = query({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)

    return await getOrderUpdateSettings(ctx, orgId)
  },
})

export const saveSettings = mutation({
  args: {
    sent: updateValidator,
    delivered: updateValidator,
    cancelled: updateValidator,
  },
  handler: async (ctx, args) => {
    const { identity, orgId } = await requireOrganizationIdentity(ctx)
    const row = {
      organizationId: orgId,
      sent: { enabled: args.sent.enabled, texts: {} },
      delivered: { enabled: args.delivered.enabled, texts: {} },
      cancelled: { enabled: args.cancelled.enabled, texts: {} },
      updatedAt: Date.now(),
      updatedBy: identity.subject,
    }

    for (const kind of ORDER_UPDATE_KINDS) {
      const texts: Partial<
        Record<(typeof ORDER_UPDATE_LANGUAGES)[number], string>
      > = row[kind].texts

      for (const language of ORDER_UPDATE_LANGUAGES) {
        const text = args[kind].texts[language].trim()
        const problem = checkOrderUpdateText(text)

        // An empty text on a message that is off just means ours.
        if (problem?.problem === "empty" && !args[kind].enabled) {
          continue
        }

        if (problem) {
          throw invalid(
            problem.problem === "empty"
              ? "Write the message, or switch it off."
              : problem.problem === "too_long"
                ? `Keep the message under ${MAX_ORDER_UPDATE_LENGTH} characters.`
                : `We can't fill in “${problem.blank}”. Use the buttons below the message.`
          )
        }

        // Only the owner's own words are kept; ours can still improve.
        if (text !== DEFAULT_ORDER_UPDATES[kind].texts[language]) {
          texts[language] = text
        }
      }
    }

    const existing = await ctx.db
      .query("orderUpdateSettings")
      .withIndex("by_organization_id", (q) => q.eq("organizationId", orgId))
      .unique()

    if (existing) {
      await ctx.db.replace(existing._id, row)
    } else {
      await ctx.db.insert("orderUpdateSettings", row)
    }
  },
})

/** What this order's customer has been told, and whether they still can be. */
export const getForOrder = query({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const order = await getOwnedOrder(ctx, args.orderId)
    const [updates, settings, reach] = await Promise.all([
      ctx.db
        .query("orderUpdates")
        .withIndex("by_order_id_and_kind", (q) => q.eq("orderId", order._id))
        .take(ORDER_UPDATE_KINDS.length),
      getOrderUpdateSettings(ctx, order.organizationId),
      reachOrderCustomer(ctx, order, Date.now()),
    ])

    return {
      updates: updates.map(({ kind, status, reason, updatedAt }) => ({
        kind,
        status,
        reason,
        updatedAt,
      })),
      /** What cancelling now would do, for the question before it. */
      onCancel: !settings.cancelled.enabled
        ? ("off" as const)
        : updates.some(
              (update) =>
                update.kind === "cancelled" &&
                update.status !== "waiting" &&
                update.status !== "skipped"
            )
          ? ("off" as const)
          : "reason" in reach
            ? ("unreachable" as const)
            : ("told" as const),
    }
  },
})

/** Orders whose customer still has to be told by a person, for the list. */
export const getUntold = query({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const since = Date.now() - UNTOLD_DAYS * DAY_MS
    const rows = await Promise.all(
      (["failed", "skipped"] as const).map((status) =>
        ctx.db
          .query("orderUpdates")
          .withIndex("by_organization_id_and_status_and_updated_at", (q) =>
            q
              .eq("organizationId", orgId)
              .eq("status", status)
              .gt("updatedAt", since)
          )
          .order("desc")
          .take(UNTOLD_LIMIT)
      )
    )

    return rows.flat().map(({ orderId, kind }) => ({ orderId, kind }))
  },
})

/** Someone called the customer, so the reminder can go. */
export const markTold = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const order = await getOwnedOrder(ctx, args.orderId)
    const updates = await ctx.db
      .query("orderUpdates")
      .withIndex("by_order_id_and_kind", (q) => q.eq("orderId", order._id))
      .take(ORDER_UPDATE_KINDS.length)

    for (const update of updates) {
      if (update.status === "failed" || update.status === "skipped") {
        await ctx.db.patch(update._id, {
          status: "told",
          updatedAt: Date.now(),
        })
      }
    }
  },
})
