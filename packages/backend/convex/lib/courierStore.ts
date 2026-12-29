import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"

/**
 * Who carries an order, and whose hands its cash is in. Cash only ever moves
 * through `post`, which writes the entry and the courier's sum in the same
 * transaction, so the sum always equals its entries.
 */

type Ctx = QueryCtx | MutationCtx
type Entry = Doc<"courierCash">
export type CourierOrder = Doc<"courierOrders">

/** For so long a courier can take back their own "delivered". */
export const COURIER_UNDO_MS = 5 * 60 * 1000
export const MAX_COURIERS = 50

const MAX_CARRIERS = 10
/** Entries read back to the last handover; older ones become one opening line. */
const RECEIPT_ENTRIES = 400

export const cashOf = (courier: Doc<"couriers">) => courier.cash ?? 0

export const getCourierOrder = async (ctx: Ctx, orderId: Id<"orders">) =>
  await ctx.db
    .query("courierOrders")
    .withIndex("by_order_id", (q) => q.eq("orderId", orderId))
    .unique()

export const listCouriers = async (ctx: Ctx, organizationId: string) =>
  await ctx.db
    .query("couriers")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .take(500)

/** Everything of this business that couriers hold, less what they are owed. */
export const sumCourierCash = async (ctx: Ctx, organizationId: string) =>
  (await listCouriers(ctx, organizationId)).reduce(
    (sum, courier) => sum + cashOf(courier),
    0
  )

/** What a courier has with them right now. */
export const listCarried = async (ctx: Ctx, courierId: Id<"couriers">) =>
  await ctx.db
    .query("orders")
    .withIndex("by_courier_id_and_status", (q) =>
      q.eq("courierId", courierId).eq("status", "sent")
    )
    .take(200)

export const getTellCustomer = async (ctx: Ctx, organizationId: string) =>
  (
    await ctx.db
      .query("courierSettings")
      .withIndex("by_organization_id", (q) =>
        q.eq("organizationId", organizationId)
      )
      .unique()
  )?.tellCustomer ?? false

/* ── moving cash ────────────────────────────────────────────────────────── */

/** The only way a courier's cash changes. */
export const post = async (
  ctx: MutationCtx,
  courierId: Id<"couriers">,
  amount: number,
  entry: Omit<
    Entry,
    | "_id"
    | "_creationTime"
    | "organizationId"
    | "courierId"
    | "amount"
    | "createdAt"
  >
) => {
  const courier = await ctx.db.get(courierId)

  if (!courier || !Number.isSafeInteger(amount)) {
    throw new Error("Courier cash cannot move that way")
  }

  await ctx.db.patch(courierId, { cash: cashOf(courier) + amount })

  return await ctx.db.insert("courierCash", {
    organizationId: courier.organizationId,
    courierId,
    amount,
    createdAt: Date.now(),
    ...entry,
  })
}

/**
 * Makes the couriers' cash match an order as it now stands. What the order
 * should have put in whose hands is worked out from the order alone and
 * compared with what it has put there so far, so running it again changes
 * nothing.
 */
export const settleCourierOrder = async (
  ctx: MutationCtx,
  order: Doc<"orders">
) => {
  let row = await getCourierOrder(ctx, order._id)

  if (!row && !order.courierId) {
    return
  }

  // An order that waits in the shop is with nobody.
  const courierId = order.status === "new" ? undefined : order.courierId

  if (order.courierId !== courierId) {
    await ctx.db.patch(order._id, { courierId })
  }

  const now = Date.now()

  if (!row) {
    if (!courierId) {
      return
    }

    const rowId = await ctx.db.insert("courierOrders", {
      organizationId: order.organizationId,
      orderId: order._id,
      position: now,
      carriers: [],
    })
    row = (await ctx.db.get(rowId))!
  }

  const change: Partial<CourierOrder> = {}

  if (row.courierId !== courierId) {
    change.courierId = courierId
    change.givenAt = courierId ? now : undefined
    change.position = now

    if (courierId && !row.carriers.includes(courierId)) {
      change.carriers = [...row.carriers, courierId].slice(-MAX_CARRIERS)
    }
  }

  const deliveredBy = order.status === "delivered" ? courierId : undefined
  const amount = deliveredBy ? order.total : undefined

  if (row.deliveredBy !== deliveredBy || row.amount !== amount) {
    const about = { orderId: order._id, orderNumber: order.number }

    if (row.deliveredBy && row.amount) {
      await post(ctx, row.deliveredBy, -row.amount, {
        kind: "undone",
        ...about,
      })
    }

    if (deliveredBy && amount) {
      await post(ctx, deliveredBy, amount, { kind: "delivered", ...about })
    }

    Object.assign(change, {
      deliveredBy,
      amount,
      deliveredAt: deliveredBy ? (row.deliveredAt ?? now) : undefined,
      isOwnTap: undefined,
    })
  }

  if (
    row.problem &&
    (row.problem.status !== order.status || row.problem.courierId !== courierId)
  ) {
    change.problem = undefined
    change.problemAt = undefined
  }

  if (Object.keys(change).length) {
    await ctx.db.patch(row._id, change)
  }
}

/* ── reading it back ────────────────────────────────────────────────────── */

export type Receipt = {
  /** Left over from before these lines. */
  opening: number
  lines: {
    orderId: Id<"orders"> | null
    orderNumber: number | null
    amount: number
    at: number
  }[]
}

/**
 * The orders behind what a courier holds: everything since the last handover
 * that still stands, and what was left over from it. It always adds up to
 * their cash.
 */
export const readReceipt = async (
  ctx: Ctx,
  courier: Doc<"couriers">
): Promise<Receipt> => {
  const entries = await ctx.db
    .query("courierCash")
    .withIndex("by_courier_id", (q) => q.eq("courierId", courier._id))
    .order("desc")
    .take(RECEIPT_ENTRIES)
  const cancelled = new Set<Id<"courierCash">>()
  const lines = new Map<Id<"orders">, Receipt["lines"][number]>()

  for (const entry of entries) {
    if (entry.kind === "handover_undone") {
      cancelled.add(entry.handoverId!)
    } else if (entry.kind === "settled") {
      if (!cancelled.has(entry.handoverId!)) {
        break
      }
    } else if (entry.kind === "handover") {
      if (!cancelled.has(entry._id)) {
        break
      }
    } else if (entry.orderId) {
      const known = lines.get(entry.orderId)

      lines.set(entry.orderId, {
        orderId: entry.orderId,
        orderNumber: entry.orderNumber ?? null,
        amount: (known?.amount ?? 0) + entry.amount,
        at: known?.at ?? entry.createdAt,
      })
    }
  }

  const standing = [...lines.values()].filter((line) => line.amount !== 0)

  return {
    opening:
      cashOf(courier) - standing.reduce((sum, line) => sum + line.amount, 0),
    lines: standing,
  }
}
