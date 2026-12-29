import { v } from "convex/values"
import { internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import {
  internalAction,
  internalMutation,
  internalQuery,
  type QueryCtx,
} from "../_generated/server"
import { addDays, clockOf, dayOf, startOfDay } from "../lib/bookingTimes"
import { sumCourierCash } from "../lib/courierStore"
import { courierCashLine } from "../lib/courierTexts"
import { recount, sumDays, type DayTotals } from "../lib/earnings"
import {
  countOrder,
  getEarningsSync,
  listEarningsDays,
  listWantedSoldOut,
  noteWantedSoldOut,
  openDays,
  scheduleEarningsFill,
} from "../lib/earningsStore"
import { groupDigits, isAvailable, resolveProduct } from "../lib/shop"
import { listProducts } from "../lib/shopStore"
import {
  escapeTelegramHtml,
  getDashboardUrl,
  getTeamBotToken,
  teamCopy,
  truncateText,
  type InlineButton,
  type TeamLanguage,
} from "../lib/teamTelegram"
import { deliver } from "./teamAlerts"

const ORDERS_PER_BATCH = 40
/** Leaves room between batches for the orders coming in meanwhile. */
const PAUSE_MS = 250

/**
 * Reads the orders a business already had into its days, a batch at a time.
 * Each batch saves where it got to together with what it counted, so a stop
 * anywhere is picked up from there.
 */
export const fill = internalMutation({
  args: { organizationId: v.string(), step: v.number() },
  handler: async (ctx, args): Promise<void> => {
    const sync = await getEarningsSync(ctx, args.organizationId)

    // Another run already did this batch.
    if (!sync || sync.isDone || sync.step !== args.step) {
      return
    }

    const batch = await ctx.db
      .query("orders")
      .withIndex("by_organization_id_and_number", (q) =>
        q.eq("organizationId", args.organizationId)
      )
      .paginate({ numItems: ORDERS_PER_BATCH, cursor: sync.cursor })
    const days = openDays(ctx, args.organizationId)

    for (const order of batch.page) {
      await countOrder(ctx, days, order._id)
    }

    await days.save()
    await ctx.db.patch(sync._id, {
      isDone: batch.isDone,
      cursor: batch.isDone ? null : batch.continueCursor,
      step: sync.step + 1,
      updatedAt: Date.now(),
    })

    if (!batch.isDone) {
      await scheduleEarningsFill(
        ctx,
        args.organizationId,
        sync.step + 1,
        PAUSE_MS
      )
    }
  },
})

/**
 * Whether the stored days equal a full count of the orders. Run by hand:
 * `npx convex run system/earnings:check '{"organizationId":"…"}'`
 */
export const check = internalQuery({
  args: { organizationId: v.string() },
  handler: async (ctx, args) => {
    const orders = await ctx.db
      .query("orders")
      .withIndex("by_organization_id_and_number", (q) =>
        q.eq("organizationId", args.organizationId)
      )
      .take(8000)
    const stored = await listEarningsDays(
      ctx,
      args.organizationId,
      "0000-00-00",
      "9999-99-99"
    )
    // A product's name follows the latest order, so it is not compared.
    const comparable = (days: DayTotals[]) =>
      new Map(
        days.map((day) => [
          day.day,
          JSON.stringify([
            day.orders,
            day.total,
            day.delivered,
            day.repeat,
            day.places.map((row) => [
              row.source,
              row.channel,
              row.orders,
              row.total,
            ]),
            day.brought.map((row) => [row.by, row.orders, row.total]),
            day.times.map((row) => [row.minute, row.orders, row.total]),
            day.products.map((row) => [row.productId, row.quantity, row.total]),
          ]),
        ])
      )
    const left = comparable(stored)
    const right = comparable(recount(orders))
    const differentDays = [
      ...new Set([...left.keys(), ...right.keys()]),
    ].filter((day) => left.get(day) !== right.get(day))

    return {
      isSame: differentDays.length === 0,
      differentDays,
      orders: orders.length,
      days: stored.length,
      counted: stored.reduce((sum, day) => sum + day.orders, 0),
      total: stored.reduce((sum, day) => sum + day.total, 0),
    }
  },
})

/**
 * For the assistant to say it had to answer "sold out". Checks for itself, so
 * a product that is there, or was never on the list, is not written down.
 */
export const noteWanted = internalMutation({
  args: {
    organizationId: v.string(),
    threadId: v.string(),
    product: v.string(),
  },
  handler: async (ctx, args) => {
    const conversation = await ctx.db
      .query("conversations")
      .withIndex("by_thread_id", (q) => q.eq("threadId", args.threadId))
      .unique()

    if (conversation?.organizationId !== args.organizationId) {
      return
    }

    const found = resolveProduct(
      (await listProducts(ctx, args.organizationId)).filter(
        (product) => product.isActive
      ),
      args.product
    )

    if ("product" in found && !isAvailable(found.product)) {
      await noteWantedSoldOut(ctx, {
        organizationId: args.organizationId,
        productId: found.product._id,
        contactSessionId: conversation.contactSessionId,
      })
    }
  },
})

/* ── the evening summary ────────────────────────────────────────────────── */

const SUMMARY_LIMIT = 1000

type Tip =
  | { kind: "wanted"; name: string; people: number }
  | { kind: "sold_out"; name: string; quantity: number }
  | { kind: "unsent"; orders: number }
  | { kind: "question"; question: string; times: number }

type Summary = {
  orders: number
  total: number
  waiting: number
  bookings: number
  firstBookingAt: number | null
  /** What couriers have taken and not brought back yet. */
  courierCash: number
  tip: Tip | null
}

/** What is worth doing, only from what is certain. */
const listTips = async (
  ctx: QueryCtx,
  organizationId: string,
  today: string
) => {
  const tips: Tip[] = []
  const isSoldOut = async (productId: Id<"products">) => {
    const product = await ctx.db.get(productId)

    return product?.organizationId === organizationId &&
      product.isActive &&
      !isAvailable(product)
      ? product
      : null
  }

  for (const { productId, people } of (
    await listWantedSoldOut(ctx, organizationId, addDays(today, -6))
  ).slice(0, 10)) {
    const product = people > 1 ? await isSoldOut(productId) : null

    if (product) {
      tips.push({ kind: "wanted", name: product.name, people })
      break
    }
  }

  const month = sumDays(
    await listEarningsDays(ctx, organizationId, addDays(today, -29), today)
  )

  for (const { productId, quantity } of month.products
    .filter((product) => product.quantity > 1)
    .sort((left, right) => right.total - left.total)
    .slice(0, 20)) {
    const product = await isSoldOut(productId)

    if (
      product &&
      !tips.some((tip) => "name" in tip && tip.name === product.name)
    ) {
      tips.push({ kind: "sold_out", name: product.name, quantity })
      break
    }
  }

  const unsent = (
    await ctx.db
      .query("orders")
      .withIndex("by_organization_id_and_status", (q) =>
        q.eq("organizationId", organizationId).eq("status", "new")
      )
      .take(SUMMARY_LIMIT)
  ).filter((order) => order.createdAt < startOfDay(today)).length

  if (unsent > 0) {
    tips.push({ kind: "unsent", orders: unsent })
  }

  const [question] = (
    await ctx.db
      .query("learnedAnswers")
      .withIndex("by_organization_id_and_status", (q) =>
        q.eq("organizationId", organizationId).eq("status", "needs_answer")
      )
      .take(200)
  ).sort((left, right) => right.askedCount - left.askedCount)

  if (question && question.askedCount > 1) {
    tips.push({
      kind: "question",
      question: question.question,
      times: question.askedCount,
    })
  }

  return tips
}

/** Null on a day with nothing to say, unless somebody asked. */
export const getDailySummary = internalQuery({
  args: {
    organizationId: v.string(),
    today: v.string(),
    isAsked: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<Summary | null> => {
    const { organizationId, today } = args
    const [orders, waiting, bookings] = await Promise.all([
      ctx.db
        .query("orders")
        .withIndex("by_organization_id_and_created_at", (q) =>
          q
            .eq("organizationId", organizationId)
            .gte("createdAt", startOfDay(today))
            .lt("createdAt", startOfDay(addDays(today, 1)))
        )
        .take(SUMMARY_LIMIT),
      ctx.db
        .query("conversations")
        .withIndex("by_status_and_organization_id", (q) =>
          q.eq("status", "escalated").eq("organizationId", organizationId)
        )
        .take(SUMMARY_LIMIT),
      ctx.db
        .query("bookings")
        .withIndex("by_organization_id_and_start", (q) =>
          q
            .eq("organizationId", organizationId)
            .gte("start", startOfDay(addDays(today, 1)))
            .lt("start", startOfDay(addDays(today, 2)))
        )
        .take(SUMMARY_LIMIT),
    ])
    const sold = orders.filter((order) => order.status !== "cancelled")
    const waitingNow = waiting.filter(
      (conversation) => !conversation.isArchived
    ).length
    const visits = bookings.filter((booking) => booking.status === "booked")

    if (
      !args.isAsked &&
      sold.length === 0 &&
      waitingNow === 0 &&
      visits.length === 0
    ) {
      return null
    }

    const tips = await listTips(ctx, organizationId, today)
    // A different one each evening, so the same advice is not nagging.
    const dayNumber = Math.floor(startOfDay(today) / 86_400_000)

    return {
      orders: sold.length,
      total: sold.reduce((sum, order) => sum + order.total, 0),
      waiting: waitingNow,
      bookings: visits.length,
      firstBookingAt: visits[0]?.start ?? null,
      courierCash: await sumCourierCash(ctx, organizationId),
      tip: tips[dayNumber % Math.max(1, tips.length)] ?? null,
    }
  },
})

const describeTip = (copy: ReturnType<typeof teamCopy>, tip: Tip) => {
  switch (tip.kind) {
    case "wanted":
      return copy.dailyWanted(escapeTelegramHtml(tip.name), tip.people)
    case "sold_out":
      return copy.dailySoldOut(escapeTelegramHtml(tip.name), tip.quantity)
    case "unsent":
      return copy.dailyUnsent(tip.orders)
    case "question":
      return copy.dailyQuestion(
        escapeTelegramHtml(truncateText(tip.question, 200)),
        tip.times
      )
  }
}

export const buildDailySummary = (
  summary: Summary,
  copy: ReturnType<typeof teamCopy>,
  language: TeamLanguage
) => {
  const moneyOf = (amount: number) =>
    `${groupDigits(amount)} ${language === "ru" ? "сум" : "so'm"}`
  const money = moneyOf(summary.total)
  const { tip } = summary
  const link = (text: string, path: string): InlineButton => ({
    text,
    url: `${getDashboardUrl()}${path}`,
  })
  const next =
    tip === null
      ? null
      : tip.kind === "unsent"
        ? link(copy.ordersButton, "/orders")
        : tip.kind === "question"
          ? link(copy.dailyTeachButton, "/teach")
          : link(copy.dailyProductsButton, "/products")
  const buttons = [
    ...(summary.waiting > 0
      ? [[link(copy.dailyInboxButton, "/conversations")]]
      : []),
    ...(next ? [[next]] : []),
    ...(summary.orders > 0
      ? [[link(copy.dailyEarningsButton, "/earnings")]]
      : []),
  ]

  return {
    html: [
      copy.dailyTitle,
      "",
      summary.orders > 0
        ? copy.dailyOrders(summary.orders, money)
        : copy.dailyNoOrders,
      summary.courierCash > 0
        ? courierCashLine(language, moneyOf(summary.courierCash))
        : null,
      summary.waiting > 0 ? copy.dailyWaiting(summary.waiting) : null,
      summary.firstBookingAt !== null
        ? copy.dailyBookings(summary.bookings, clockOf(summary.firstBookingAt))
        : null,
      tip ? `\n${describeTip(copy, tip)}` : null,
    ]
      .filter((line) => line !== null)
      .join("\n"),
    buttons,
  }
}

export const listOrganizationsForDaily = internalQuery({
  args: {},
  handler: async (ctx) => {
    const links: Doc<"teamTelegramLinks">[] = await ctx.db
      .query("teamTelegramLinks")
      .take(5000)

    return [
      ...new Set(
        links
          .filter((link) => !link.isPaused && link.alerts.daily)
          .map((link) => link.organizationId)
      ),
    ]
  },
})

/** Every evening: the day in one Telegram message, for teams that want it. */
export const sendDailySummaries = internalAction({
  args: {},
  handler: async (ctx) => {
    if (!getTeamBotToken()) {
      return
    }

    const organizationIds: string[] = await ctx.runQuery(
      internal.system.earnings.listOrganizationsForDaily,
      {}
    )

    // Spread out like the weekly summary, to stay under Telegram's limit.
    for (const [index, organizationId] of organizationIds.entries()) {
      await ctx.scheduler.runAfter(
        index * 1500,
        internal.system.earnings.sendDailySummary,
        { organizationId }
      )
    }
  },
})

export const sendDailySummary = internalAction({
  args: { organizationId: v.string() },
  handler: async (ctx, args): Promise<void> => {
    const summary: Summary | null = await ctx.runQuery(
      internal.system.earnings.getDailySummary,
      { organizationId: args.organizationId, today: dayOf(Date.now()) }
    )

    if (summary) {
      await deliver(ctx, {
        organizationId: args.organizationId,
        alertType: "digest",
        preference: "daily",
        build: (copy, language) => buildDailySummary(summary, copy, language),
      })
    }
  },
})
