import { ConvexError, v } from "convex/values"
import type { Doc, Id } from "../_generated/dataModel"
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server"
import {
  checkSlot,
  findBookingSettings,
  getBookingRules,
  holdsTime,
  insertBooking,
  listBusy,
  listBusyOnDays,
  listContactBookings,
  listServices,
  teamRules,
} from "../lib/bookingStore"
import {
  addDays,
  dayOf,
  endOf,
  freeStarts,
  isDay,
  peakLoad,
  shiftOn,
  startOfDay,
  weekdayOf,
  type SlotProblem,
} from "../lib/bookingTimes"
import {
  belongsToOrganization,
  requireOrganizationIdentity,
} from "../lib/organizationIdentity"
import { planReminder, scheduleBookingNotice } from "../lib/bookingNotices"
import { normalizePhone } from "../lib/shop"

const MAX_IN_WEEK = 2000
const MAX_UNSEEN = 100

const statusValidator = v.union(
  v.literal("booked"),
  v.literal("done"),
  v.literal("no_show"),
  v.literal("cancelled")
)

const invalid = (message: string) =>
  new ConvexError({ code: "INVALID_INPUT", message })

const SLOT_MESSAGES: Record<SlotProblem, string> = {
  bad_time: "Choose a time from the list.",
  past: "That time has passed.",
  too_soon: "That time has passed.",
  too_far: "Choose a day within the next year.",
  closed: "You are closed that day.",
  outside_hours: "That is outside your opening hours.",
  break: "That is during your break.",
  taken: "That time is already taken.",
}

const getOwned = async (
  ctx: QueryCtx | MutationCtx,
  bookingId: Id<"bookings">
) => {
  const { orgId } = await requireOrganizationIdentity(ctx)
  const booking = await ctx.db.get(bookingId)

  if (!booking || booking.organizationId !== orgId) {
    throw new ConvexError({ code: "NOT_FOUND", message: "Booking not found" })
  }

  return booking
}

const cleanCustomer = (input: {
  customerName: string
  phone: string
  note?: string
}) => {
  const customerName = input.customerName.replace(/\s+/g, " ").trim()
  const phone = input.phone.trim() ? normalizePhone(input.phone) : ""

  if (phone === null) {
    throw invalid("Check the phone number.")
  }

  if (!customerName && !phone) {
    throw invalid("Enter the customer's name or phone.")
  }

  return {
    customerName: customerName.slice(0, 80),
    phone,
    note: input.note?.trim().slice(0, 500) || undefined,
  }
}

const assertDay = (day: string) => {
  if (!isDay(day)) {
    throw invalid("Check the date.")
  }
}

/** One day's bookings, and how many each day of its week holds. */
export const getDay = query({
  args: { day: v.string() },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    assertDay(args.day)

    const monday = addDays(args.day, 1 - weekdayOf(args.day))
    const [rules, rows] = await Promise.all([
      getBookingRules(ctx, orgId),
      ctx.db
        .query("bookings")
        .withIndex("by_organization_id_and_start", (q) =>
          q
            .eq("organizationId", orgId)
            .gte("start", startOfDay(monday))
            .lt("start", startOfDay(addDays(monday, 7)))
        )
        .take(MAX_IN_WEEK),
    ])
    const counts = new Map<string, number>()

    for (const row of rows) {
      if (row.status !== "cancelled") {
        const day = dayOf(row.start)
        counts.set(day, (counts.get(day) ?? 0) + 1)
      }
    }

    return {
      hours: shiftOn(rules, args.day),
      bookings: rows.filter((row) => dayOf(row.start) === args.day),
      week: Array.from({ length: 7 }, (_item, index) => {
        const day = addDays(monday, index)

        return {
          day,
          count: counts.get(day) ?? 0,
          isOpen: shiftOn(rules, day) !== null,
        }
      }),
    }
  },
})

/** What the page needs to know before there is anything to list. */
export const getOverview = query({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const [settings, services, any] = await Promise.all([
      findBookingSettings(ctx, orgId),
      listServices(ctx, orgId),
      ctx.db
        .query("bookings")
        .withIndex("by_organization_id_and_number", (q) =>
          q.eq("organizationId", orgId)
        )
        .first(),
    ])

    return {
      takesBookings: settings?.takesBookings ?? false,
      services: services
        .filter((service) => service.isActive)
        .map(({ _id, name, minutes, price }) => ({
          _id,
          name,
          minutes,
          price,
        })),
      hasBookings: any !== null,
    }
  },
})

/** Who is still to come today, for Home. Null before the first booking. */
export const getToday = query({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const now = Date.now()
    const today = dayOf(now)
    const [rows, settings] = await Promise.all([
      ctx.db
        .query("bookings")
        .withIndex("by_organization_id_and_start", (q) =>
          q
            .eq("organizationId", orgId)
            .gte("start", startOfDay(today))
            .lt("start", startOfDay(addDays(today, 1)))
        )
        .take(MAX_IN_WEEK),
      findBookingSettings(ctx, orgId),
    ])
    const active = rows.filter((row) => row.status !== "cancelled")
    const next = active.find(
      (row) => row.status === "booked" && row.start > now
    )

    return settings?.takesBookings || rows.length
      ? {
          count: active.length,
          left: active.filter((row) => row.status === "booked" && row.end > now)
            .length,
          next: next
            ? {
                start: next.start,
                serviceName: next.serviceName,
                customerName: next.customerName,
              }
            : null,
        }
      : null
  },
})

const unseen = async (ctx: QueryCtx | MutationCtx, organizationId: string) =>
  await ctx.db
    .query("bookings")
    .withIndex("by_organization_id_and_is_unseen", (q) =>
      q.eq("organizationId", organizationId).eq("isUnseen", true)
    )
    .take(MAX_UNSEEN)

/** What customers booked, moved or cancelled since the team last looked. */
export const getUnseenCount = query({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)

    return (await unseen(ctx, orgId)).length
  },
})

export const getUnseen = query({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)

    return (await unseen(ctx, orgId)).sort(
      (left, right) => left.start - right.start
    )
  },
})

export const markSeen = mutation({
  args: { bookingId: v.optional(v.id("bookings")) },
  handler: async (ctx, args) => {
    if (args.bookingId) {
      const booking = await getOwned(ctx, args.bookingId)

      if (booking.isUnseen) {
        await ctx.db.patch(booking._id, { isUnseen: undefined })
      }
      return
    }

    const { orgId } = await requireOrganizationIdentity(ctx)

    for (const booking of await unseen(ctx, orgId)) {
      await ctx.db.patch(booking._id, { isUnseen: undefined })
    }
  },
})

/** Bookings made by the person in this conversation, for its side panel. */
export const getForConversation = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const conversation = await ctx.db.get(args.conversationId)

    if (!conversation || !belongsToOrganization(conversation, orgId)) {
      return []
    }

    const bookings = await listContactBookings(
      ctx,
      conversation.contactSessionId,
      10
    )

    return bookings.map(({ _id, number, status, serviceName, start, end }) => ({
      _id,
      number,
      status,
      serviceName,
      start,
      end,
    }))
  },
})

/** Free times on a day, for a new booking or for moving one. */
export const getFreeTimes = query({
  args: {
    day: v.string(),
    serviceId: v.optional(v.id("services")),
    bookingId: v.optional(v.id("bookings")),
  },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    assertDay(args.day)

    const booking = args.bookingId ? await getOwned(ctx, args.bookingId) : null
    const service = belongsToOrganization(
      args.serviceId ? await ctx.db.get(args.serviceId) : null,
      orgId
    )
    const minutes = booking?.minutes ?? service?.minutes

    if (!minutes) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Service not found" })
    }

    const rules = teamRules(await getBookingRules(ctx, orgId))

    return {
      isOpen: shiftOn(rules, args.day) !== null,
      times: freeStarts({
        day: args.day,
        minutes,
        rules,
        busy: await listBusyOnDays(ctx, orgId, args.day, 1, booking?._id),
        now: Date.now(),
      }).filter((start) => start !== booking?.start),
    }
  },
})

/** A booking a team member writes down, after a phone call say. */
export const create = mutation({
  args: {
    serviceId: v.id("services"),
    start: v.number(),
    customerName: v.string(),
    phone: v.string(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const service = await ctx.db.get(args.serviceId)

    if (!service || service.organizationId !== orgId) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Service not found" })
    }

    const customer = cleanCustomer(args)
    const now = Date.now()
    const problem = await checkSlot(ctx, {
      organizationId: orgId,
      rules: teamRules(await getBookingRules(ctx, orgId)),
      start: args.start,
      minutes: service.minutes,
      now,
    })

    if (problem) {
      throw invalid(SLOT_MESSAGES[problem])
    }

    return (
      await insertBooking(ctx, {
        organizationId: orgId,
        service,
        start: args.start,
        now,
        ...customer,
        channel: "team",
      })
    ).bookingId
  },
})

export const setStatus = mutation({
  args: { bookingId: v.id("bookings"), status: statusValidator },
  handler: async (ctx, args) => {
    const booking = await getOwned(ctx, args.bookingId)
    const now = Date.now()

    if (booking.status === args.status) {
      return
    }

    // Bringing one back needs its time to still be free.
    if (
      !holdsTime(booking.status) &&
      holdsTime(args.status) &&
      booking.end > now
    ) {
      const { organizationId, start, end } = booking
      const { capacity } = await getBookingRules(ctx, organizationId)
      const busy = await listBusy(ctx, organizationId, start, end, booking._id)

      if (peakLoad(busy, start, end) >= capacity) {
        throw invalid(SLOT_MESSAGES.taken)
      }
    }

    const change: Partial<Doc<"bookings">> = {
      status: args.status,
      cancelledBy: args.status === "cancelled" ? "team" : undefined,
      isUnseen: undefined,
      updatedAt: now,
    }

    await ctx.db.patch(booking._id, change)

    if (args.status === "cancelled") {
      await scheduleBookingNotice(ctx, booking._id, "cancelled")
    } else if (booking.status === "cancelled" && args.status === "booked") {
      const { notice } = booking

      // Only someone who heard that it was off needs to hear it is back on.
      if (
        notice?.kind === "cancelled" &&
        ["sending", "sent", "told"].includes(notice.status)
      ) {
        await scheduleBookingNotice(ctx, booking._id, "restored")
      }

      await planReminder(ctx, booking._id)
    }
  },
})

/** What the assistant or a colleague wrote down wrong. */
export const edit = mutation({
  args: {
    bookingId: v.id("bookings"),
    customerName: v.string(),
    phone: v.string(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const booking = await getOwned(ctx, args.bookingId)

    await ctx.db.patch(booking._id, {
      ...cleanCustomer(args),
      updatedAt: Date.now(),
    })
  },
})

/** Someone called the customer, so the reminder to do it can go. */
export const markTold = mutation({
  args: { bookingId: v.id("bookings") },
  handler: async (ctx, args) => {
    const booking = await getOwned(ctx, args.bookingId)

    if (
      booking.notice?.status === "failed" ||
      booking.notice?.status === "skipped"
    ) {
      await ctx.db.patch(booking._id, {
        notice: { ...booking.notice, status: "told", at: Date.now() },
        customerKnows: booking.start,
      })
    }
  },
})

export const move = mutation({
  args: { bookingId: v.id("bookings"), start: v.number() },
  handler: async (ctx, args) => {
    const booking = await getOwned(ctx, args.bookingId)
    const now = Date.now()

    if (booking.status !== "booked") {
      throw invalid("Only an open booking can be moved.")
    }

    if (args.start === booking.start) {
      return
    }

    const problem = await checkSlot(ctx, {
      organizationId: booking.organizationId,
      rules: teamRules(await getBookingRules(ctx, booking.organizationId)),
      start: args.start,
      minutes: booking.minutes,
      now,
      except: booking._id,
    })

    if (problem) {
      throw invalid(SLOT_MESSAGES[problem])
    }

    await ctx.db.patch(booking._id, {
      start: args.start,
      end: endOf(args.start, booking.minutes),
      movedFrom: undefined,
      isUnseen: undefined,
      customerKnows: booking.customerKnows ?? booking.start,
      updatedAt: now,
    })
    await scheduleBookingNotice(ctx, booking._id, "moved")
    await planReminder(ctx, booking._id)
  },
})
