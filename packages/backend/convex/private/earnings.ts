import { ConvexError, v } from "convex/values"
import { mutation, query } from "../_generated/server"
import { findBookingSettings } from "../lib/bookingStore"
import { addDays, isDay, startOfDay } from "../lib/bookingTimes"
import { listDays, outsideHours, sumDays } from "../lib/earnings"
import {
  getEarningsSync,
  listEarningsDays,
  listWantedSoldOut,
  startEarnings,
} from "../lib/earningsStore"
import { requireOrganizationIdentity } from "../lib/organizationIdentity"
import { isAvailable } from "../lib/shop"
import { hasActiveSubscription } from "./customerMemories"

/** What Osonflow earned: the orders it took, day by day. */

const PERIODS = [1, 7, 30, 90]
const TOP_PRODUCTS = 5
const TOP_WANTED = 3
/** Fewer orders than this and a comparison says more about luck. */
const ENOUGH_ORDERS = 5
const MAX_SPAN_DAYS = 100

const invalid = (message: string) =>
  new ConvexError({ code: "INVALID_INPUT", message })

/**
 * Starts counting for this business, or picks the first read back up if it
 * stopped halfway. Pages call it until everything is counted.
 */
export const begin = mutation({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    await startEarnings(ctx, orgId)
  },
})

export const getReport = query({
  args: {
    days: v.number(),
    /** Today in Tashkent, so the report moves on at midnight. */
    today: v.string(),
  },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)

    if (!PERIODS.includes(args.days) || !isDay(args.today)) {
      throw invalid("Unknown period")
    }

    const from = addDays(args.today, 1 - args.days)
    const previousFrom = addDays(from, -args.days)
    const [sync, anyOrder, rows, firstDay, booking, wanted, settings] =
      await Promise.all([
        getEarningsSync(ctx, orgId),
        ctx.db
          .query("orders")
          .withIndex("by_organization_id_and_number", (q) =>
            q.eq("organizationId", orgId)
          )
          .first(),
        listEarningsDays(ctx, orgId, previousFrom, args.today),
        ctx.db
          .query("earningsDays")
          .withIndex("by_organization_id_and_day", (q) =>
            q.eq("organizationId", orgId)
          )
          .first(),
        findBookingSettings(ctx, orgId),
        listWantedSoldOut(ctx, orgId, from),
        ctx.db
          .query("earningsSettings")
          .withIndex("by_organization_id", (q) => q.eq("organizationId", orgId))
          .unique(),
      ])
    const days = rows.filter((row) => row.day >= from)
    const now = sumDays(days, from)
    const before = sumDays(
      rows.filter((row) => row.day < from),
      previousFrom
    )
    const byDay = new Map(days.map((row) => [row.day, row]))
    const hours = booking?.hours.length ? booking : null

    return {
      isReady: sync?.isDone === true,
      hasOrders: anyOrder !== null,
      orders: now.orders,
      total: now.total,
      delivered: now.delivered,
      repeat: now.repeat,
      places: now.places,
      brought: [...now.brought].sort((a, b) => b.total - a.total),
      outsideHours: outsideHours(days, hours),
      hoursFrom: hours ? ("bookings" as const) : ("night" as const),
      daily: listDays(from, args.today).map((day) => {
        const row = byDay.get(day)

        return {
          day,
          orders: row?.orders ?? 0,
          total: row?.total ?? 0,
          delivered: row?.delivered.total ?? 0,
        }
      }),
      products: await Promise.all(
        [...now.products]
          .sort((a, b) => b.total - a.total)
          .slice(0, TOP_PRODUCTS)
          .map(async (row) => {
            const product = await ctx.db.get(row.productId)

            return {
              ...row,
              name: product?.name ?? row.name,
              isSoldOut: product ? !isAvailable(product) : false,
              imageUrl: product?.imageStorageId
                ? await ctx.storage.getUrl(product.imageStorageId)
                : null,
            }
          })
      ),
      wanted: (
        await Promise.all(
          wanted.slice(0, 20).map(async ({ productId, people }) => {
            const product = await ctx.db.get(productId)

            return product && !isAvailable(product)
              ? [{ productId, people, name: product.name }]
              : []
          })
        )
      )
        .flat()
        .slice(0, TOP_WANTED),
      // A day is still going on, and a shop that opened halfway through the
      // earlier period would always look like it is growing.
      previousTotal:
        args.days > 1 &&
        now.orders >= ENOUGH_ORDERS &&
        before.orders >= ENOUGH_ORDERS &&
        firstDay !== null &&
        firstDay.day <= previousFrom
          ? before.total
          : null,
      somPerDollar: settings?.somPerDollar ?? null,
    }
  },
})

/** The sum alone, for the pages that mention it in a line. */
export const getTotals = query({
  args: { from: v.string(), to: v.string() },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)

    if (
      !isDay(args.from) ||
      !isDay(args.to) ||
      args.to > addDays(args.from, MAX_SPAN_DAYS)
    ) {
      throw invalid("Unknown period")
    }

    const [sync, rows, anyOrder, page] = await Promise.all([
      getEarningsSync(ctx, orgId),
      listEarningsDays(ctx, orgId, args.from, args.to),
      ctx.db
        .query("orders")
        .withIndex("by_organization_id_and_number", (q) =>
          q.eq("organizationId", orgId)
        )
        .first(),
      ctx.db
        .query("shopPages")
        .withIndex("by_organization_id", (q) => q.eq("organizationId", orgId))
        .first(),
    ])
    const { orders, total } = sumDays(rows, args.from)

    return {
      isReady: sync?.isDone === true,
      hasOrders: anyOrder !== null,
      orders,
      total,
      shopName: page?.name ?? null,
    }
  },
})

/**
 * On Free the assistant does not answer by itself. How many people that was
 * this month, so the plans page can say what is actually happening.
 */
export const getAnsweredByTeamOnly = query({
  args: { from: v.string() },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)

    if (!isDay(args.from) || (await hasActiveSubscription(ctx, orgId))) {
      return 0
    }

    const conversations = await ctx.db
      .query("conversations")
      .withIndex("by_organization_id", (q) =>
        q
          .eq("organizationId", orgId)
          .gte("_creationTime", startOfDay(args.from))
      )
      .take(500)

    return new Set(
      conversations
        .filter(
          (conversation) =>
            conversation.source !== "workflow" &&
            conversation.firstCustomerMessageAt
        )
        .map((conversation) => conversation.contactSessionId)
    ).size
  },
})

export const setDollarRate = mutation({
  args: { somPerDollar: v.union(v.number(), v.null()) },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const rate = args.somPerDollar

    // Wide enough for any real rate, narrow enough to catch a slip.
    if (rate !== null && !(rate >= 1_000 && rate <= 100_000)) {
      throw invalid("Enter how many so'm one dollar costs, such as 12 500.")
    }

    const settings = await ctx.db
      .query("earningsSettings")
      .withIndex("by_organization_id", (q) => q.eq("organizationId", orgId))
      .unique()
    const next = {
      somPerDollar: rate === null ? undefined : Math.round(rate),
      updatedAt: Date.now(),
    }

    if (settings) {
      await ctx.db.patch(settings._id, next)
    } else {
      await ctx.db.insert("earningsSettings", {
        organizationId: orgId,
        ...next,
      })
    }
  },
})
