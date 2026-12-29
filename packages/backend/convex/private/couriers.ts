import { ConvexError, v } from "convex/values"
import { internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import {
  action,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server"
import { dayOf, startOfDay } from "../lib/bookingTimes"
import {
  cashOf,
  getCourierOrder,
  getTellCustomer,
  listCarried,
  listCouriers,
  post,
  readReceipt,
  settleCourierOrder,
} from "../lib/courierStore"
import { getOrderUpdateSettings } from "../lib/orderUpdateStore"
import { requireOrganizationIdentity } from "../lib/organizationIdentity"
import { getOwnedMany, UPDATE_SPACING_MS } from "./orderPacking"
import { setOrderStatusForOrganization } from "./orders"

const HANDOVERS_SHOWN = 20
const MAX_AMOUNT = 1_000_000_000_000

const invalid = (message: string) =>
  new ConvexError({ code: "INVALID_INPUT", message })

const getOwnedCourier = async (
  ctx: QueryCtx | MutationCtx,
  courierId: Id<"couriers">
) => {
  const { orgId, identity } = await requireOrganizationIdentity(ctx)
  const courier = await ctx.db.get(courierId)

  if (!courier || courier.organizationId !== orgId || courier.removedAt) {
    throw new ConvexError({ code: "NOT_FOUND", message: "Courier not found" })
  }

  return { courier, identity }
}

const getOwnedOrder = async (ctx: MutationCtx, orderId: Id<"orders">) =>
  (await getOwnedMany(ctx, [orderId]))[0]!

/* ── reading ────────────────────────────────────────────────────────────── */

/** Everyone who carries orders, what each holds, and what is on its way. */
export const getAll = query({
  args: { now: v.number() },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const today = startOfDay(dayOf(args.now))
    const couriers = (await listCouriers(ctx, orgId)).filter(
      (courier) => !courier.removedAt
    )

    return {
      couriers: await Promise.all(
        couriers.map(async (courier) => {
          const [carried, delivered] = await Promise.all([
            listCarried(ctx, courier._id),
            ctx.db
              .query("courierOrders")
              .withIndex("by_delivered_by_and_delivered_at", (q) =>
                q.eq("deliveredBy", courier._id).gte("deliveredAt", today)
              )
              .take(200),
          ])

          return {
            _id: courier._id,
            name: courier.name,
            phone: courier.phone,
            isActive: courier.isActive,
            hasOpenedLink: courier.linkOpenedAt !== undefined,
            cash: cashOf(courier),
            carrying: carried.length,
            carryingTotal: carried.reduce((sum, order) => sum + order.total, 0),
            deliveredToday: delivered.length,
          }
        })
      ),
      tellCustomer: await getTellCustomer(ctx, orgId),
      /** The message the courier's name goes into, as the owner wrote it. */
      sentMessage: (await getOrderUpdateSettings(ctx, orgId)).sent,
    }
  },
})

/** For the Orders page: who can take an order, and what went wrong. */
export const getForOrders = query({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const [couriers, problems] = await Promise.all([
      listCouriers(ctx, orgId),
      ctx.db
        .query("courierOrders")
        .withIndex("by_organization_id_and_problem_at", (q) =>
          q.eq("organizationId", orgId).gt("problemAt", 0)
        )
        .order("desc")
        .take(200),
    ])

    return {
      couriers: couriers.map((courier) => ({
        _id: courier._id,
        name: courier.name,
        phone: courier.phone,
        canTake: courier.isActive && !courier.removedAt,
      })),
      problems: problems.flatMap(({ orderId, problem }) =>
        problem
          ? [
              {
                orderId,
                reason: problem.reason,
                courierId: problem.byCourierId,
              },
            ]
          : []
      ),
    }
  },
})

/** One courier: what they hold and why, what they carry, and past handovers. */
export const getOne = query({
  args: { courierId: v.id("couriers") },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const courier = await ctx.db.get(args.courierId)

    if (!courier || courier.organizationId !== orgId || courier.removedAt) {
      return null
    }

    const entriesOf = (kind: Doc<"courierCash">["kind"], limit: number) =>
      ctx.db
        .query("courierCash")
        .withIndex("by_courier_id_and_kind", (q) =>
          q.eq("courierId", courier._id).eq("kind", kind)
        )
        .order("desc")
        .take(limit)
    const [receipt, carried, handovers, settled, undone] = await Promise.all([
      readReceipt(ctx, courier),
      listCarried(ctx, courier._id),
      entriesOf("handover", HANDOVERS_SHOWN),
      entriesOf("settled", HANDOVERS_SHOWN),
      entriesOf("handover_undone", HANDOVERS_SHOWN),
    ])

    return {
      _id: courier._id,
      name: courier.name,
      phone: courier.phone,
      isActive: courier.isActive,
      linkMadeAt: courier.linkMadeAt ?? null,
      linkOpenedAt: courier.linkOpenedAt ?? null,
      cash: cashOf(courier),
      receipt,
      carried,
      handovers: handovers.map((entry) => ({
        _id: entry._id,
        at: entry.createdAt,
        amount: -entry.amount,
        /** Not counted any more: positive when it was missing. */
        settled: -(
          settled.find(({ handoverId }) => handoverId === entry._id)?.amount ??
          0
        ),
        byName: entry.byName ?? null,
        note: entry.note ?? null,
        isUndone: undone.some(({ handoverId }) => handoverId === entry._id),
      })),
    }
  },
})

/* ── couriers and their links ───────────────────────────────────────────── */

/** The link comes back once. Afterwards nobody can read it, only replace it. */
export const create = action({
  args: { name: v.string(), phone: v.optional(v.string()) },
  handler: async (
    ctx,
    args
  ): Promise<{ courierId: Id<"couriers">; token: string }> => {
    const { orgId } = await requireOrganizationIdentity(ctx)

    return await ctx.runAction(internal.system.couriers.createWithLink, {
      organizationId: orgId,
      ...args,
    })
  },
})

export const replaceLink = action({
  args: { courierId: v.id("couriers") },
  handler: async (ctx, args): Promise<{ token: string }> => {
    const { orgId } = await requireOrganizationIdentity(ctx)

    return await ctx.runAction(internal.system.couriers.makeLink, {
      organizationId: orgId,
      courierId: args.courierId,
    })
  },
})

export const update = mutation({
  args: {
    courierId: v.id("couriers"),
    name: v.string(),
    phone: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<void> => {
    const { courier } = await getOwnedCourier(ctx, args.courierId)

    await ctx.runMutation(internal.system.couriers.save, {
      organizationId: courier.organizationId,
      courierId: courier._id,
      name: args.name,
      phone: args.phone,
    })
  },
})

/** Pausing closes their page; what they hold stays counted. */
export const setActive = mutation({
  args: { courierId: v.id("couriers"), isActive: v.boolean() },
  handler: async (ctx, args) => {
    const { courier } = await getOwnedCourier(ctx, args.courierId)

    await ctx.db.patch(courier._id, { isActive: args.isActive })
  },
})

export const remove = mutation({
  args: { courierId: v.id("couriers") },
  handler: async (ctx, args) => {
    const { courier } = await getOwnedCourier(ctx, args.courierId)

    if (cashOf(courier) !== 0) {
      throw invalid("Settle the cash with this courier first.")
    }

    if ((await listCarried(ctx, courier._id)).length) {
      throw invalid("Give this courier's orders to someone else first.")
    }

    await ctx.db.patch(courier._id, {
      isActive: false,
      linkHash: undefined,
      removedAt: Date.now(),
    })
  },
})

export const setTellCustomer = mutation({
  args: { tellCustomer: v.boolean() },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const row = await ctx.db
      .query("courierSettings")
      .withIndex("by_organization_id", (q) => q.eq("organizationId", orgId))
      .unique()
    const fields = { tellCustomer: args.tellCustomer, updatedAt: Date.now() }

    if (row) {
      await ctx.db.patch(row._id, fields)
    } else {
      await ctx.db.insert("courierSettings", {
        organizationId: orgId,
        ...fields,
      })
    }
  },
})

/* ── giving out orders ──────────────────────────────────────────────────── */

const getTaker = async (ctx: MutationCtx, courierId: Id<"couriers">) => {
  const { courier } = await getOwnedCourier(ctx, courierId)

  if (!courier.isActive) {
    throw invalid("This courier is paused.")
  }

  return courier
}

/** Moves an order that is already out, or done, into other hands. */
const passOn = async (
  ctx: MutationCtx,
  order: Doc<"orders">,
  courierId: Id<"couriers"> | undefined
) => {
  await ctx.db.patch(order._id, { courierId, updatedAt: Date.now() })
  await settleCourierOrder(ctx, { ...order, courierId })
}

const givenValidator = v.object({
  orderId: v.id("orders"),
  wasNew: v.boolean(),
  /** Who had it before, for "Undo". */
  previousId: v.optional(v.id("couriers")),
})

/**
 * Hands orders to a courier. The ones still waiting are marked as sent on the
 * way, so their customers get the usual message. Delivered and cancelled ones
 * are left as they are.
 */
export const giveOut = mutation({
  args: { orderIds: v.array(v.id("orders")), courierId: v.id("couriers") },
  returns: v.object({ given: v.array(givenValidator) }),
  handler: async (ctx, args) => {
    const courier = await getTaker(ctx, args.courierId)
    const given: (typeof givenValidator.type)[] = []

    for (const order of await getOwnedMany(ctx, args.orderIds)) {
      if (order.status === "new") {
        await ctx.db.patch(order._id, { courierId: courier._id })
        await setOrderStatusForOrganization(
          ctx,
          order,
          "sent",
          given.length * UPDATE_SPACING_MS
        )
        given.push({ orderId: order._id, wasNew: true })
      } else if (order.status === "sent" && order.courierId !== courier._id) {
        await passOn(ctx, order, courier._id)
        given.push({
          orderId: order._id,
          wasNew: false,
          previousId: order.courierId,
        })
      }
    }

    return { given }
  },
})

/** The other half of "Undo": only what that courier still has. */
export const undoGiveOut = mutation({
  args: { courierId: v.id("couriers"), given: v.array(givenValidator) },
  handler: async (ctx, args) => {
    const orders = await getOwnedMany(
      ctx,
      args.given.map(({ orderId }) => orderId)
    )

    for (const order of orders) {
      const before = args.given.find(({ orderId }) => orderId === order._id)!

      if (order.status !== "sent" || order.courierId !== args.courierId) {
        continue
      }

      if (before.wasNew) {
        await setOrderStatusForOrganization(ctx, order, "new")
      } else {
        const previous = before.previousId
          ? await ctx.db.get(before.previousId)
          : null

        await passOn(
          ctx,
          order,
          previous?.organizationId === order.organizationId
            ? previous._id
            : undefined
        )
      }
    }
  },
})

/** Corrects who carried one order. Its cash, if any, moves along. */
export const changeCourier = mutation({
  args: {
    orderId: v.id("orders"),
    courierId: v.union(v.id("couriers"), v.null()),
  },
  handler: async (ctx, args) => {
    const order = await getOwnedOrder(ctx, args.orderId)

    if (order.status !== "sent" && order.status !== "delivered") {
      throw invalid("Only an order that is on the way can have a courier.")
    }

    const courier = args.courierId
      ? await getTaker(ctx, args.courierId)
      : undefined

    if (order.courierId !== courier?._id) {
      await passOn(ctx, order, courier?._id)
    }
  },
})

/** The owner's answer to "not delivered": the same courier tries again. */
export const clearProblem = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const order = await getOwnedOrder(ctx, args.orderId)
    const row = await getCourierOrder(ctx, order._id)

    if (row?.problem) {
      await ctx.db.patch(row._id, { problem: undefined, problemAt: undefined })
    }
  },
})

/* ── cash coming home ───────────────────────────────────────────────────── */

/**
 * The courier gave the shop money: all of it, part of it, or a little more.
 * What is left stays with them, unless the owner says not to count it.
 */
export const handOver = mutation({
  args: {
    courierId: v.id("couriers"),
    amount: v.number(),
    /** What the page said they hold, so a second tap finds it has changed. */
    expected: v.number(),
    settleRest: v.boolean(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { courier, identity } = await getOwnedCourier(ctx, args.courierId)
    const cash = cashOf(courier)
    const rest = cash - args.amount

    if (
      !Number.isSafeInteger(args.amount) ||
      args.amount < 0 ||
      args.amount > MAX_AMOUNT ||
      (args.amount === 0 && !(args.settleRest && rest !== 0))
    ) {
      throw invalid("Check the amount.")
    }

    if (cash !== args.expected) {
      throw invalid("The amount has just changed. Please look again.")
    }

    const by = {
      byUserId: identity.subject,
      byName: identity.name?.slice(0, 80),
    }
    const handoverId = await post(ctx, courier._id, 0 - args.amount, {
      kind: "handover",
      note: args.note?.trim().slice(0, 200) || undefined,
      ...by,
    })

    if (args.settleRest && rest !== 0) {
      await post(ctx, courier._id, -rest, { kind: "settled", handoverId, ...by })
    }

    return handoverId
  },
})

/** Written down by mistake: the money goes back to being with the courier. */
export const undoHandOver = mutation({
  args: { handoverId: v.id("courierCash") },
  handler: async (ctx, args) => {
    const { orgId, identity } = await requireOrganizationIdentity(ctx)
    const handover = await ctx.db.get(args.handoverId)

    if (handover?.organizationId !== orgId || handover.kind !== "handover") {
      throw new ConvexError({ code: "NOT_FOUND", message: "Not found" })
    }

    const related = await ctx.db
      .query("courierCash")
      .withIndex("by_handover_id", (q) => q.eq("handoverId", handover._id))
      .take(5)

    if (related.some(({ kind }) => kind === "handover_undone")) {
      return
    }

    await post(
      ctx,
      handover.courierId,
      0 -
        related.reduce((sum, { amount }) => sum + amount, handover.amount),
      {
        kind: "handover_undone",
        handoverId: handover._id,
        byUserId: identity.subject,
        byName: identity.name?.slice(0, 80),
      }
    )
  },
})
