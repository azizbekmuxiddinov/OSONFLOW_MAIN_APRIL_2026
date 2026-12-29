import { internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import {
  applyToDay,
  buyerOf,
  countedOf,
  emptyDay,
  type Counted,
  type DayTotals,
} from "./earnings"
import { dayOf } from "./bookingTimes"

/**
 * Keeps one row per day of what the orders came to. Everything is worked out
 * from the order as stored, so counting one again changes nothing, and the
 * first read of old orders and the live hook can overlap freely.
 */

const BROADCAST_BROUGHT_MS = 3 * 24 * 60 * 60 * 1000

type Ctx = QueryCtx | MutationCtx

export const getEarningsSync = async (ctx: Ctx, organizationId: string) =>
  await ctx.db
    .query("earningsSync")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .unique()

export const scheduleEarningsFill = async (
  ctx: MutationCtx,
  organizationId: string,
  step: number,
  delayMs = 0
) => {
  await ctx.scheduler.runAfter(delayMs, internal.system.earnings.fill, {
    organizationId,
    step,
  })
}

/** A batch that has not moved for this long is not coming back by itself. */
const STALLED_AFTER_MS = 60 * 1000

/** Starts reading the orders from before, or picks a stopped read back up. */
export const startEarnings = async (
  ctx: MutationCtx,
  organizationId: string
) => {
  const sync = await getEarningsSync(ctx, organizationId)
  const now = Date.now()

  if (!sync) {
    await ctx.db.insert("earningsSync", {
      organizationId,
      isDone: false,
      cursor: null,
      step: 0,
      updatedAt: now,
    })
    await scheduleEarningsFill(ctx, organizationId, 0)
  } else if (!sync.isDone && now - sync.updatedAt > STALLED_AFTER_MS) {
    await ctx.db.patch(sync._id, { updatedAt: now })
    await scheduleEarningsFill(ctx, organizationId, sync.step)
  }
}

export const listEarningsDays = async (
  ctx: Ctx,
  organizationId: string,
  from: string,
  to: string
) =>
  await ctx.db
    .query("earningsDays")
    .withIndex("by_organization_id_and_day", (q) =>
      q.eq("organizationId", organizationId).gte("day", from).lte("day", to)
    )
    // Callers ask for 180 days at most, and a day is one row.
    .take(400)

/**
 * Days being changed, written once at the end: a batch of old orders touches
 * the same day many times.
 */
export const openDays = (ctx: MutationCtx, organizationId: string) => {
  const open = new Map<
    string,
    { id: Id<"earningsDays"> | null; totals: DayTotals }
  >()

  const change = async (counted: Counted, sign: 1 | -1) => {
    let entry = open.get(counted.day)

    if (!entry) {
      const row = await ctx.db
        .query("earningsDays")
        .withIndex("by_organization_id_and_day", (q) =>
          q.eq("organizationId", organizationId).eq("day", counted.day)
        )
        .unique()
      const {
        _id,
        _creationTime,
        organizationId: _,
        ...totals
      } = row ?? {
        _id: null,
        _creationTime: 0,
        organizationId,
        ...emptyDay(counted.day),
      }
      entry = { id: _id, totals }
    }

    open.set(counted.day, {
      id: entry.id,
      totals: applyToDay(entry.totals, counted, sign),
    })
  }

  const save = async () => {
    for (const { id, totals } of open.values()) {
      if (totals.orders === 0) {
        if (id) await ctx.db.delete(id)
      } else if (id) {
        await ctx.db.patch(id, totals)
      } else {
        await ctx.db.insert("earningsDays", { organizationId, ...totals })
      }
    }
  }

  return { change, save }
}

type OpenDays = ReturnType<typeof openDays>

const isSame = (left: Counted | undefined, right: Counted | null) => {
  if (!left || !right) {
    return !left && !right
  }

  const keyOf = (counted: Counted) =>
    JSON.stringify([
      counted.day,
      counted.minute,
      counted.total,
      counted.isDelivered,
      counted.isRepeat,
      counted.source,
      counted.channel,
      counted.broughtBy ?? null,
      counted.items.map((item) => [item.productId, item.quantity, item.total]),
    ])

  return keyOf(left) === keyOf(right)
}

/**
 * Everything but a buyer's first purchase is a repeat one, so when a purchase
 * joins or leaves the line only the first two can have changed.
 */
const settleBuyer = async (
  ctx: MutationCtx,
  days: OpenDays,
  organizationId: string,
  buyer: string
) => {
  const purchases = await ctx.db
    .query("earningsOrders")
    .withIndex("by_organization_id_and_buyer", (q) =>
      q.eq("organizationId", organizationId).eq("buyer", buyer)
    )
    .take(2)

  for (const [index, purchase] of purchases.entries()) {
    const isRepeat = index > 0

    if (purchase.counted && purchase.counted.isRepeat !== isRepeat) {
      const counted = { ...purchase.counted, isRepeat }
      await days.change(purchase.counted, -1)
      await days.change(counted, 1)
      await ctx.db.patch(purchase._id, { counted })
    }
  }
}

/**
 * A broadcast reached this customer in the days before they ordered. Only
 * asked for an order nothing else has claimed.
 */
const cameFromBroadcast = async (ctx: MutationCtx, order: Doc<"orders">) => {
  const received = await ctx.db
    .query("broadcastRecipients")
    .withIndex("by_contact_session_id", (q) =>
      q.eq("contactSessionId", order.contactSessionId)
    )
    .order("desc")
    .take(10)

  return received.some(
    ({ status, sentAt }) =>
      status === "sent" &&
      sentAt !== undefined &&
      sentAt <= order.createdAt &&
      sentAt > order.createdAt - BROADCAST_BROUGHT_MS
  )
}

/** Makes the days match this order as it now stands. */
export const countOrder = async (
  ctx: MutationCtx,
  days: OpenDays,
  orderId: Id<"orders">
) => {
  let order = await ctx.db.get(orderId)

  if (!order) {
    return
  }

  const row = await ctx.db
    .query("earningsOrders")
    .withIndex("by_order_id", (q) => q.eq("orderId", orderId))
    .unique()

  if (!row && !order.broughtBy && (await cameFromBroadcast(ctx, order))) {
    await ctx.db.patch(orderId, { broughtBy: "broadcast" })
    order = { ...order, broughtBy: "broadcast" }
  }

  const buyer = order.status === "cancelled" ? undefined : buyerOf(order)
  const keepsPlace = row?.buyer !== undefined && row.buyer === buyer
  // Repeat until shown to be the first, which is settled right below.
  const counted = countedOf(
    order,
    keepsPlace ? (row?.counted?.isRepeat ?? true) : true
  )

  if (row && row.buyer === buyer && isSame(row.counted, counted)) {
    return
  }

  if (row?.counted) await days.change(row.counted, -1)
  if (counted) await days.change(counted, 1)

  const next = {
    buyer,
    orderedAt: order.createdAt,
    counted: counted ?? undefined,
  }

  if (row) {
    await ctx.db.patch(row._id, next)
  } else {
    await ctx.db.insert("earningsOrders", {
      organizationId: order.organizationId,
      orderId,
      ...next,
    })
  }

  if (!keepsPlace) {
    for (const key of new Set([row?.buyer, buyer])) {
      if (key) await settleBuyer(ctx, days, order.organizationId, key)
    }
  }
}

/* ── asked for, but sold out ────────────────────────────────────────────── */

/**
 * Remembers that a customer wanted something there was none of. For whoever
 * tells the customer it is sold out to call; once per person and day.
 */
export const noteWantedSoldOut = async (
  ctx: MutationCtx,
  wanted: {
    organizationId: string
    productId: Id<"products">
    contactSessionId: Id<"contactSessions">
  }
) => {
  const day = dayOf(Date.now())
  const known = await ctx.db
    .query("earningsWanted")
    .withIndex("by_contact_session_id_and_product_id_and_day", (q) =>
      q
        .eq("contactSessionId", wanted.contactSessionId)
        .eq("productId", wanted.productId)
        .eq("day", day)
    )
    .first()

  if (!known) {
    await ctx.db.insert("earningsWanted", { ...wanted, day })
  }
}

/** What people asked for and could not get, by how many people. */
export const listWantedSoldOut = async (
  ctx: Ctx,
  organizationId: string,
  from: string
) => {
  const rows = await ctx.db
    .query("earningsWanted")
    .withIndex("by_organization_id_and_day", (q) =>
      q.eq("organizationId", organizationId).gte("day", from)
    )
    .order("desc")
    .take(1000)
  const people = new Map<Id<"products">, Set<string>>()

  for (const row of rows) {
    people.set(
      row.productId,
      (people.get(row.productId) ?? new Set()).add(row.contactSessionId)
    )
  }

  return [...people]
    .map(([productId, who]) => ({ productId, people: who.size }))
    .sort((left, right) => right.people - left.people)
}
