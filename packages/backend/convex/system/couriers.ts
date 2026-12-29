import { ConvexError, v } from "convex/values"
import { internal } from "../_generated/api"
import type { Id } from "../_generated/dataModel"
import {
  internalAction,
  internalMutation,
  internalQuery,
} from "../_generated/server"
import { hashLinkToken, newLinkToken } from "../lib/courierLink"
import {
  cashOf,
  getCourierOrder,
  listCouriers,
  MAX_COURIERS,
} from "../lib/courierStore"
import { problemAlert } from "../lib/courierTexts"
import { enforceRateLimit } from "../lib/rateLimits"
import { groupDigits, normalizePhone } from "../lib/shop"
import { escapeTelegramHtml, getDashboardUrl } from "../lib/teamTelegram"
import { deliver } from "./teamAlerts"

const invalid = (message: string) =>
  new ConvexError({ code: "INVALID_INPUT", message })

/** Adds a courier, or changes the one it is given. */
export const save = internalMutation({
  args: {
    organizationId: v.string(),
    courierId: v.optional(v.id("couriers")),
    name: v.string(),
    phone: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<Id<"couriers">> => {
    const name = args.name.trim().slice(0, 60)
    const phone = args.phone?.trim()
      ? normalizePhone(args.phone)
      : undefined

    if (!name) {
      throw invalid("Enter the courier's name.")
    }

    if (phone === null) {
      throw invalid("Check the phone number.")
    }

    if (args.courierId) {
      await ctx.db.patch(args.courierId, { name, phone })
      return args.courierId
    }

    const couriers = (await listCouriers(ctx, args.organizationId)).filter(
      (courier) => !courier.removedAt
    )

    if (couriers.length >= MAX_COURIERS) {
      throw invalid(`You can have up to ${MAX_COURIERS} couriers.`)
    }

    return await ctx.db.insert("couriers", {
      organizationId: args.organizationId,
      name,
      phone,
      isActive: true,
      createdAt: Date.now(),
    })
  },
})

export const setLink = internalMutation({
  args: {
    organizationId: v.string(),
    courierId: v.id("couriers"),
    linkHash: v.string(),
  },
  handler: async (ctx, args) => {
    const courier = await ctx.db.get(args.courierId)

    if (
      !courier ||
      courier.organizationId !== args.organizationId ||
      courier.removedAt
    ) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Courier not found" })
    }

    await enforceRateLimit(ctx, "courierLinkByOrg", {
      key: args.organizationId,
    })
    await ctx.db.patch(courier._id, {
      linkHash: args.linkHash,
      linkMadeAt: Date.now(),
      linkOpenedAt: undefined,
    })
  },
})

/** An action, because a secret needs real randomness. The old link dies. */
export const makeLink = internalAction({
  args: { organizationId: v.string(), courierId: v.id("couriers") },
  handler: async (ctx, args): Promise<{ token: string }> => {
    const token = newLinkToken()

    await ctx.runMutation(internal.system.couriers.setLink, {
      ...args,
      linkHash: (await hashLinkToken(token))!,
    })

    return { token }
  },
})

export const createWithLink = internalAction({
  args: {
    organizationId: v.string(),
    name: v.string(),
    phone: v.optional(v.string()),
  },
  handler: async (
    ctx,
    args
  ): Promise<{ courierId: Id<"couriers">; token: string }> => {
    const courierId: Id<"couriers"> = await ctx.runMutation(
      internal.system.couriers.save,
      args
    )
    const { token } = await ctx.runAction(internal.system.couriers.makeLink, {
      organizationId: args.organizationId,
      courierId,
    })

    return { courierId, token }
  },
})

/* ── telling the team ───────────────────────────────────────────────────── */

export const getProblem = internalQuery({
  args: { orderId: v.id("orders"), problemAt: v.number() },
  handler: async (ctx, args) => {
    const row = await getCourierOrder(ctx, args.orderId)
    const order = await ctx.db.get(args.orderId)

    // Taken back meanwhile, or dealt with.
    if (!order || !row?.problem || row.problemAt !== args.problemAt) {
      return null
    }

    return {
      organizationId: order.organizationId,
      reason: row.problem.reason,
      number: order.number,
      total: order.total,
      name: (await ctx.db.get(row.problem.byCourierId))?.name ?? "",
    }
  },
})

/** To the same people who hear about new orders. */
export const alertProblem = internalAction({
  args: { orderId: v.id("orders"), problemAt: v.number() },
  handler: async (ctx, args): Promise<void> => {
    const problem = await ctx.runQuery(
      internal.system.couriers.getProblem,
      args
    )

    if (!problem) {
      return
    }

    await deliver(ctx, {
      organizationId: problem.organizationId,
      alertType: "order",
      preference: "order",
      build: (copy, language) => ({
        html: problemAlert(language, {
          ...problem,
          name: escapeTelegramHtml(problem.name),
          cash: `${groupDigits(problem.total)} ${language === "ru" ? "сум" : "so'm"}`,
        }),
        buttons: [
          [{ text: copy.ordersButton, url: `${getDashboardUrl()}/orders` }],
        ],
      }),
    })
  },
})

/* ── checking the books ─────────────────────────────────────────────────── */

/**
 * Counts a courier's cash again two other ways: from the entries, and from the
 * orders themselves less what was handed over. All three must be the same.
 */
export const recount = internalQuery({
  args: { courierId: v.id("couriers") },
  handler: async (ctx, args) => {
    const courier = await ctx.db.get(args.courierId)
    const entries = await ctx.db
      .query("courierCash")
      .withIndex("by_courier_id", (q) => q.eq("courierId", args.courierId))
      .take(8000)
    const delivered = await ctx.db
      .query("orders")
      .withIndex("by_courier_id_and_status", (q) =>
        q.eq("courierId", args.courierId).eq("status", "delivered")
      )
      .take(4000)
    const sum = (rows: { amount: number }[]) =>
      rows.reduce((total, { amount }) => total + amount, 0)

    return {
      cash: courier ? cashOf(courier) : 0,
      fromEntries: sum(entries),
      fromOrders:
        delivered.reduce((total, order) => total + order.total, 0) +
        sum(
          entries.filter(
            ({ kind }) => kind !== "delivered" && kind !== "undone"
          )
        ),
    }
  },
})
