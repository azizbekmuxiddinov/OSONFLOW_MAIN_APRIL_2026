import { v } from "convex/values"
import { internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import { mutation, type MutationCtx } from "../_generated/server"
import { dayOf, startOfDay } from "../lib/bookingTimes"
import { hashLinkToken } from "../lib/courierLink"
import {
  cashOf,
  COURIER_UNDO_MS,
  getCourierOrder,
  listCarried,
  type CourierOrder,
} from "../lib/courierStore"
import { courierProblemValidator } from "../lib/tables/couriers"
import { checkRateLimit } from "../lib/rateLimits"
import { setOrderStatusForOrganization } from "../private/orders"

/**
 * The courier's own page. The link is the whole key, so what it opens is kept
 * small: the orders this courier has now, and the ones finished today.
 */

/** Long enough that a slip is taken back before the shop's phone rings. */
const ALERT_DELAY_MS = 60 * 1000
const MAX_TAPS = 12

/** Null for a wrong, replaced or paused link: they all look the same. */
const openLink = async (ctx: MutationCtx, token: string) => {
  const linkHash = await hashLinkToken(token)
  const courier = linkHash
    ? await ctx.db
        .query("couriers")
        .withIndex("by_link_hash", (q) => q.eq("linkHash", linkHash))
        .unique()
    : null

  return courier?.isActive && !courier.removedAt ? courier : null
}

const isTooFast = async (ctx: MutationCtx, courier: Doc<"couriers">) =>
  !(await checkRateLimit(ctx, "courierPageByCourier", { key: courier._id })).ok

const readPage = async (ctx: MutationCtx, courierId: Id<"couriers">) => {
  const courier = (await ctx.db.get(courierId))!
  const now = Date.now()
  const [carried, finished, shop] = await Promise.all([
    listCarried(ctx, courierId),
    ctx.db
      .query("courierOrders")
      .withIndex("by_delivered_by_and_delivered_at", (q) =>
        q
          .eq("deliveredBy", courierId)
          .gte("deliveredAt", startOfDay(dayOf(now)))
      )
      .order("desc")
      .take(100),
    ctx.db
      .query("shopPages")
      .withIndex("by_organization_id", (q) =>
        q.eq("organizationId", courier.organizationId)
      )
      .unique(),
  ])
  const stops = await Promise.all(
    carried.map(async (order) => {
      const row = await getCourierOrder(ctx, order._id)

      return {
        position: row?.position ?? 0,
        id: order._id,
        number: order.number,
        name: order.customerName,
        phone: order.phone,
        address: order.address,
        note: order.note ?? null,
        items: order.items.map(({ name, option, quantity }) => ({
          name: option ? `${name}, ${option}` : name,
          quantity,
        })),
        total: order.total,
        /** Why the goods add up to more than the cash to take. */
        bonusUsed: order.bonusUsed ?? 0,
        /** The shop may have agreed on less cash than the total. */
        monthlyAsk: order.monthlyAsk ?? null,
        problem:
          row?.problem && row.problem.reason !== "late"
            ? row.problem.reason
            : null,
      }
    })
  )
  const done = await Promise.all(
    finished.map(async (row) => {
      const order = await ctx.db.get(row.orderId)

      return (
        order && {
          id: order._id,
          number: order.number,
          address: order.address,
          total: order.total,
          /** How much longer they can take it back. */
          undoMs: row.isOwnTap
            ? Math.max(0, row.deliveredAt! + COURIER_UNDO_MS - now)
            : 0,
        }
      )
    })
  )

  return {
    name: courier.name,
    shop: shop?.name ?? null,
    slug: shop?.slug ?? null,
    cash: cashOf(courier),
    stops: stops
      .sort((left, right) => left.position - right.position)
      .map(({ position: _position, ...stop }) => stop),
    done: done.filter((order) => order !== null),
  }
}

/** A mutation, so that reading is counted too. */
export const open = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const courier = await openLink(ctx, args.token)

    if (!courier) {
      return { status: "gone" as const }
    }

    if (await isTooFast(ctx, courier)) {
      return { status: "busy" as const }
    }

    if (!courier.linkOpenedAt) {
      await ctx.db.patch(courier._id, { linkOpenedAt: Date.now() })
    }

    return { status: "ok" as const, page: await readPage(ctx, courier._id) }
  },
})

type TapResult = NonNullable<CourierOrder["taps"]>[number]["result"]

const setProblem = async (
  ctx: MutationCtx,
  order: Doc<"orders">,
  row: CourierOrder,
  courierId: Id<"couriers">,
  reason: NonNullable<CourierOrder["problem"]>["reason"]
) => {
  const problemAt = Date.now()

  await ctx.db.patch(row._id, {
    problem: {
      reason,
      byCourierId: courierId,
      status: order.status,
      courierId: order.courierId,
    },
    problemAt,
  })
  await ctx.scheduler.runAfter(
    reason === "late" ? 0 : ALERT_DELAY_MS,
    internal.system.couriers.alertProblem,
    { orderId: order._id, problemAt }
  )
}

const applyTap = async (
  ctx: MutationCtx,
  courier: Doc<"couriers">,
  order: Doc<"orders">,
  row: CourierOrder,
  tap: {
    kind: "delivered" | "problem" | "undo"
    reason?: typeof courierProblemValidator.type
  }
): Promise<TapResult> => {
  const isTheirs = order.courierId === courier._id

  switch (tap.kind) {
    case "delivered": {
      if (isTheirs && order.status === "delivered") {
        return "ok"
      }

      if (!isTheirs || order.status !== "sent") {
        // They may well be holding its cash, so the shop has to hear of it.
        await setProblem(ctx, order, row, courier._id, "late")
        return "late"
      }

      // The customer hears of it once it can no longer be taken back.
      await setOrderStatusForOrganization(
        ctx,
        order,
        "delivered",
        COURIER_UNDO_MS
      )
      await ctx.db.patch(row._id, { isOwnTap: true })
      return "ok"
    }
    case "problem": {
      if (!isTheirs || order.status !== "sent" || !tap.reason) {
        return "changed"
      }

      if (row.problem?.reason !== tap.reason) {
        await setProblem(ctx, order, row, courier._id, tap.reason)
      }
      return "ok"
    }
    case "undo": {
      if (!isTheirs) {
        return "changed"
      }

      if (order.status === "sent") {
        if (row.problem?.byCourierId === courier._id) {
          await ctx.db.patch(row._id, {
            problem: undefined,
            problemAt: undefined,
          })
        }
        return "ok"
      }

      if (order.status !== "delivered") {
        return "changed"
      }

      if (
        !row.isOwnTap ||
        row.deliveredAt! + COURIER_UNDO_MS < Date.now()
      ) {
        return "too_late"
      }

      await setOrderStatusForOrganization(ctx, order, "sent")
      return "ok"
    }
  }
}

/**
 * One press of a button on the page. It may arrive late, twice, or after the
 * shop has changed its mind; `key` is what makes it count once.
 */
export const tap = mutation({
  args: {
    token: v.string(),
    key: v.string(),
    orderId: v.string(),
    kind: v.union(
      v.literal("delivered"),
      v.literal("problem"),
      v.literal("undo")
    ),
    reason: v.optional(courierProblemValidator),
  },
  handler: async (ctx, args) => {
    const courier = await openLink(ctx, args.token)

    if (!courier) {
      return { status: "gone" as const }
    }

    if (await isTooFast(ctx, courier)) {
      return { status: "busy" as const }
    }

    const orderId = ctx.db.normalizeId("orders", args.orderId)
    const order = orderId ? await ctx.db.get(orderId) : null
    const row = order ? await getCourierOrder(ctx, order._id) : null
    let result: TapResult = "changed"

    // Only an order this courier was given at some point is theirs to speak of.
    if (
      order &&
      row?.carriers.includes(courier._id) &&
      order.organizationId === courier.organizationId
    ) {
      const key = args.key.slice(0, 64)
      const known = row.taps?.find((earlier) => earlier.key === key)

      if (known) {
        result = known.result
      } else {
        result = await applyTap(ctx, courier, order, row, args)
        await ctx.db.patch(row._id, {
          taps: [...(row.taps ?? []), { key, result }].slice(-MAX_TAPS),
        })
      }
    }

    return {
      status: "ok" as const,
      result,
      page: await readPage(ctx, courier._id),
    }
  },
})

/** The courier's own order of stops. */
export const arrange = mutation({
  args: { token: v.string(), orderIds: v.array(v.string()) },
  handler: async (ctx, args) => {
    const courier = await openLink(ctx, args.token)

    if (!courier) {
      return { status: "gone" as const }
    }

    if (await isTooFast(ctx, courier)) {
      return { status: "busy" as const }
    }

    for (const [index, id] of args.orderIds.slice(0, 200).entries()) {
      const orderId = ctx.db.normalizeId("orders", id)
      const row = orderId ? await getCourierOrder(ctx, orderId) : null

      if (row?.courierId === courier._id && row.position !== index) {
        await ctx.db.patch(row._id, { position: index })
      }
    }

    return { status: "ok" as const, page: await readPage(ctx, courier._id) }
  },
})
