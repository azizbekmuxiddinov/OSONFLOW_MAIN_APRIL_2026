import { freeTimesSentence, sendThis } from "../lib/chatSentences"
import { v } from "convex/values"
import type { Doc } from "../_generated/dataModel"
import {
  internalMutation,
  internalQuery,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server"
import {
  describeDay,
  describeService,
  describeSlot,
  parseDay,
  resolveService,
} from "../lib/bookings"
import {
  checkSlot,
  findBookingSettings,
  insertBooking,
  listBusyOnDays,
  listContactBookings,
  listServices,
} from "../lib/bookingStore"
import {
  addDays,
  clockOf,
  dayOf,
  describeStarts,
  spansOf,
  endOf,
  freeStarts,
  shiftOn,
  type BookingRules,
  type SlotProblem,
} from "../lib/bookingTimes"
import { getContactChannel } from "../lib/conversationChannel"
import { checkRateLimit } from "../lib/rateLimits"
import { planReminder } from "../lib/bookingNotices"
import { scheduleTeamAlert } from "../lib/teamAlertHooks"

/**
 * Bookings as the assistant sees them: whether there are any to make, which
 * times are free, and the one way a time gets booked, moved or given back.
 */

/** Open bookings one customer may hold, so nobody fills up a calendar. */
const MAX_OPEN_PER_CONTACT = 5
/** How far to look for free days when the customer named none. */
const SEARCH_WEEKS = 4
const SUGGESTED_DAYS = 3

const conversationOf = async (
  ctx: QueryCtx | MutationCtx,
  organizationId: string,
  threadId: string
) => {
  const conversation = await ctx.db
    .query("conversations")
    .withIndex("by_thread_id", (q) => q.eq("threadId", threadId))
    .unique()

  return conversation?.organizationId === organizationId ? conversation : null
}

const activeServices = async (
  ctx: QueryCtx | MutationCtx,
  organizationId: string
) => (await listServices(ctx, organizationId)).filter((item) => item.isActive)

const isOpenBooking = (booking: Doc<"bookings">, now: number) =>
  booking.status === "booked" && booking.start > now

/**
 * Null for a business that does not take bookings, which is most of them, and
 * that is known after one read: no tools, no extra prompt.
 */
export const getChatContext = internalQuery({
  args: { organizationId: v.string(), threadId: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const settings = await findBookingSettings(ctx, args.organizationId)

    if (!settings?.takesBookings) {
      return null
    }

    const services = await activeServices(ctx, args.organizationId)

    if (services.length === 0) {
      return null
    }

    const conversation = args.threadId
      ? await conversationOf(ctx, args.organizationId, args.threadId)
      : null
    const now = Date.now()
    const all = conversation
      ? await listContactBookings(ctx, conversation.contactSessionId)
      : []
    const open = all
      .filter((booking) => isOpenBooking(booking, now))
      .sort((left, right) => left.start - right.start)

    return {
      version: Math.max(
        settings.updatedAt,
        ...services.map((service) => service.updatedAt)
      ),
      hours: settings.hours,
      breakTime: settings.breakTime,
      services: services.map(({ _id, name, minutes, price }) => ({
        _id,
        name,
        minutes,
        price,
      })),
      hasBookings: all.length > 0,
      phones: [...new Set(all.map((booking) => booking.phone))],
      // What is coming up, or the last one so that "did I miss it" has an answer.
      bookings: (open.length ? open : all.slice(0, 1)).map((booking) => ({
        number: booking.number,
        isOpen: isOpenBooking(booking, now),
        status: booking.status,
        serviceName: booking.serviceName,
        minutes: booking.minutes,
        start: booking.start,
        phone: booking.phone,
        customerName: booking.customerName,
      })),
    }
  },
})

const PROBLEMS: Record<SlotProblem, string> = {
  bad_time: "That is not a time that can be booked.",
  past: "That time has already passed.",
  too_soon: "That is too soon; bookings need more notice.",
  too_far: "That day is too far ahead to book yet.",
  closed: "The business is closed that day.",
  outside_hours: "That does not fit into the opening hours.",
  break: "That runs into the business's daily break.",
  taken: "That time is already taken.",
}

/** The next days with room, from a given day on, a week of bookings at a time. */
/**
 * One service that fits is enough here, even loosely: nothing is booked before
 * the customer has seen its name and said yes.
 */
const pickService = (services: Doc<"services">[], name: string) => {
  const found = resolveService(services, name)

  return "candidates" in found && found.candidates.length === 1
    ? { service: found.candidates[0]! }
    : found
}

const nextFreeDays = async (
  ctx: QueryCtx | MutationCtx,
  {
    organizationId,
    rules,
    minutes,
    from,
    count,
    now,
    except,
  }: {
    organizationId: string
    rules: BookingRules
    minutes: number
    from: string
    count: number
    now: number
    except?: Doc<"bookings">["_id"]
  }
) => {
  const found: Array<{ day: string; starts: number[] }> = []

  for (let week = 0; week < SEARCH_WEEKS && found.length < count; week += 1) {
    const first = addDays(from, week * 7)
    const busy = await listBusyOnDays(ctx, organizationId, first, 7, except)

    for (let index = 0; index < 7 && found.length < count; index += 1) {
      const day = addDays(first, index)
      const starts = freeStarts({ day, minutes, rules, busy, now })

      if (starts.length) {
        found.push({ day, starts })
      }
    }
  }

  return found
}

/** Free start times in as few words as they fit in. */
export const findTimes = internalQuery({
  args: {
    organizationId: v.string(),
    threadId: v.optional(v.string()),
    service: v.optional(v.string()),
    day: v.optional(v.string()),
    /** Look for a new time for this booking, ignoring the one it holds. */
    bookingNumber: v.optional(v.number()),
    /** The customer's language, for a finished sentence to send them. */
    speech: v.optional(
      v.object({
        language: v.union(v.literal("uz"), v.literal("ru"), v.literal("en")),
        isCyrillicUzbek: v.boolean(),
      })
    ),
  },
  returns: v.string(),
  handler: async (ctx, args): Promise<string> => {
    const rules = await findBookingSettings(ctx, args.organizationId)

    if (!rules?.takesBookings) {
      return "Bookings are switched off."
    }

    const now = Date.now()
    const today = dayOf(now)
    const services = await activeServices(ctx, args.organizationId)
    const conversation =
      args.bookingNumber !== undefined && args.threadId
        ? await conversationOf(ctx, args.organizationId, args.threadId)
        : null
    const moving = conversation
      ? (await listContactBookings(ctx, conversation.contactSessionId)).find(
          (booking) =>
            booking.number === args.bookingNumber && isOpenBooking(booking, now)
        )
      : undefined
    const found = args.service?.trim()
      ? pickService(services, args.service)
      : services.length === 1
        ? { service: services[0]! }
        : { candidates: services }

    if (!moving && !("service" in found)) {
      const choices = found.candidates.length ? found.candidates : services

      return `Ask which service they want:\n${choices.map((item) => `- ${describeService(item)}`).join("\n")}`
    }

    const service = "service" in found ? found.service : null
    const minutes = moving?.minutes ?? service!.minutes
    const search = {
      organizationId: args.organizationId,
      rules,
      minutes,
      now,
      except: moving?._id,
    }
    const lines = [
      `Now: ${describeDay(today)}, ${clockOf(now)}.`,
      moving
        ? `Moving booking ${moving.number}, ${moving.serviceName}, from ${describeSlot(moving.start, minutes)}.`
        : `${describeService(service!)}.${service!.description ? ` ${service!.description.replace(/\s+/g, " ")}` : ""}`,
    ]
    const linesOf = (days: Array<{ day: string; starts: number[] }>) =>
      days
        .map(
          ({ day, starts }) =>
            `${describeDay(day)}: ${describeStarts(starts, minutes)}`
        )
        .join("\n")
    const sentenceFor = (days: Array<{ day: string; starts: number[] }>) =>
      args.speech
        ? sendThis(
            freeTimesSentence(
              args.speech,
              moving ? { name: moving.serviceName } : service!,
              days.map(({ day, starts }) => ({
                day,
                spans: spansOf(starts, minutes),
              }))
            )
          )
        : ""
    const wanted = args.day?.trim()

    if (wanted) {
      const day = parseDay(wanted, today)

      if (!day) {
        return `${lines[0]} The day "${wanted.slice(0, 40)}" is not clear. Pass today, tomorrow, a weekday in English, or DD.MM.`
      }

      const starts = freeStarts({
        ...search,
        day,
        busy: await listBusyOnDays(
          ctx,
          args.organizationId,
          day,
          1,
          moving?._id
        ),
      })

      if (starts.length) {
        lines.push(
          `Free start times on ${describeDay(day)}: ${describeStarts(starts, minutes)}`
        )
        return lines.join("\n") + sentenceFor([{ day, starts }])
      }

      const why =
        day < today
          ? "That day has passed."
          : day > addDays(today, rules.daysAhead)
            ? `Bookings open only up to ${describeDay(addDays(today, rules.daysAhead))}.`
            : shiftOn(rules, day)
              ? "No free times left."
              : "Closed."
      lines.push(`${describeDay(day)}: ${why}`)

      const later = await nextFreeDays(ctx, {
        ...search,
        from:
          day < today || day > addDays(today, rules.daysAhead)
            ? today
            : addDays(day, 1),
        count: 2,
      })

      lines.push(
        later.length
          ? `Next free times:\n${linesOf(later)}`
          : "There are no later free times either. Offer to pass this to a person."
      )

      return lines.join("\n")
    }

    const days = await nextFreeDays(ctx, {
      ...search,
      from: today,
      count: SUGGESTED_DAYS,
    })

    lines.push(
      days.length
        ? `Next free times:\n${linesOf(days)}`
        : "There are no free times in the coming weeks. Offer to pass this to a person."
    )

    return lines.join("\n") + (days.length ? sentenceFor(days) : "")
  },
})

/** Whether one exact time can be booked, without booking it. */
export const inspectSlot = internalQuery({
  args: {
    organizationId: v.string(),
    threadId: v.string(),
    start: v.number(),
    service: v.optional(v.string()),
    bookingNumber: v.optional(v.number()),
  },
  handler: async (
    ctx,
    args
  ): Promise<
    | {
        service: { _id?: string; name: string; minutes: number; price?: number }
        serviceNames: string[]
        problem: string | null
        isOwn: boolean
      }
    | { problems: string }
  > => {
    const settings = await findBookingSettings(ctx, args.organizationId)

    if (!settings?.takesBookings) {
      return { problems: "Bookings are switched off." }
    }

    const now = Date.now()
    const conversation = await conversationOf(
      ctx,
      args.organizationId,
      args.threadId
    )
    const own = conversation
      ? await listContactBookings(ctx, conversation.contactSessionId)
      : []
    const services = await activeServices(ctx, args.organizationId)

    if (args.bookingNumber !== undefined) {
      const booking = own.find((item) => item.number === args.bookingNumber)

      if (!booking || !isOpenBooking(booking, now)) {
        return { problems: "This customer has no such open booking." }
      }

      const open = own.filter((item) => isOpenBooking(item, now))
      const problem = await checkSlot(ctx, {
        organizationId: args.organizationId,
        rules: settings,
        start: args.start,
        minutes: booking.minutes,
        now,
        except: booking._id,
      })

      return {
        service: {
          name: booking.serviceName,
          minutes: booking.minutes,
          price: booking.price,
        },
        // With one booking there is only one it could be.
        serviceNames: [...new Set(open.map((item) => item.serviceName))],
        problem: problem && PROBLEMS[problem],
        isOwn: booking.start === args.start,
      }
    }

    const found =
      !args.service?.trim() && services.length === 1
        ? { service: services[0]! }
        : pickService(services, args.service ?? "")

    if (!("service" in found)) {
      const choices = found.candidates.length ? found.candidates : services

      return {
        problems: `Ask which service they want: ${choices.map((item) => item.name).join(" / ")}.`,
      }
    }

    const { service } = found
    const problem = await checkSlot(ctx, {
      organizationId: args.organizationId,
      rules: settings,
      start: args.start,
      minutes: service.minutes,
      now,
    })

    return {
      service: {
        _id: service._id,
        name: service.name,
        minutes: service.minutes,
        price: service.price,
      },
      serviceNames: services.map((item) => item.name),
      problem: problem && PROBLEMS[problem],
      isOwn: own.some(
        (item) =>
          item.status === "booked" &&
          item.serviceId === service._id &&
          item.start === args.start
      ),
    }
  },
})

/**
 * Books in one transaction: whether the place is still free is looked at again
 * here, so of two customers after the last one only the first gets it.
 */
export const book = internalMutation({
  args: {
    organizationId: v.string(),
    threadId: v.string(),
    serviceId: v.id("services"),
    start: v.number(),
    customerName: v.string(),
    phone: v.string(),
    note: v.optional(v.string()),
  },
  handler: async (
    ctx,
    args
  ): Promise<
    | { status: "booked" | "duplicate"; number: number }
    | { status: "refused"; problem: string }
  > => {
    const conversation = await conversationOf(
      ctx,
      args.organizationId,
      args.threadId
    )

    if (!conversation) {
      return { status: "refused", problem: "This chat was not found." }
    }

    const settings = await findBookingSettings(ctx, args.organizationId)

    if (!settings?.takesBookings) {
      return { status: "refused", problem: "Bookings are switched off." }
    }

    const service = await ctx.db.get(args.serviceId)

    if (
      !service ||
      service.organizationId !== args.organizationId ||
      !service.isActive
    ) {
      return { status: "refused", problem: "That service is not offered." }
    }

    const now = Date.now()
    const own = await listContactBookings(ctx, conversation.contactSessionId)

    // Before the free check: the place may be gone because this very customer
    // has just taken it.
    const repeat = own.find(
      (booking) =>
        booking.status === "booked" &&
        booking.serviceId === service._id &&
        booking.start === args.start
    )

    if (repeat) {
      return { status: "duplicate", number: repeat.number }
    }

    const problem = await checkSlot(ctx, {
      organizationId: args.organizationId,
      rules: settings,
      start: args.start,
      minutes: service.minutes,
      now,
    })

    if (problem) {
      return { status: "refused", problem: PROBLEMS[problem] }
    }

    if (
      own.filter((booking) => isOpenBooking(booking, now)).length >=
      MAX_OPEN_PER_CONTACT
    ) {
      return {
        status: "refused",
        problem:
          "This customer already has several bookings. Hand the conversation to a person.",
      }
    }

    const limit = await checkRateLimit(ctx, "bookingByContact", {
      key: conversation.contactSessionId,
    })

    if (!limit.ok) {
      return {
        status: "refused",
        problem:
          "This customer has booked many times in the last hour. Hand the conversation to a person.",
      }
    }

    const session = await ctx.db.get(conversation.contactSessionId)
    const { bookingId, number } = await insertBooking(ctx, {
      organizationId: args.organizationId,
      service,
      start: args.start,
      now,
      customerName: args.customerName,
      phone: args.phone,
      note: args.note,
      channel: getContactChannel(session),
      conversationId: conversation._id,
      contactSessionId: conversation.contactSessionId,
      isUnseen: true,
    })

    await planReminder(ctx, bookingId)
    await scheduleTeamAlert(ctx, args.organizationId, {
      kind: "booking",
      bookingId,
    })

    return { status: "booked", number }
  },
})

/** The customer's own open booking with this number. */
const findOwnOpen = async (
  ctx: MutationCtx,
  args: { organizationId: string; threadId: string; number: number }
) => {
  const conversation = await conversationOf(
    ctx,
    args.organizationId,
    args.threadId
  )
  const booking = conversation
    ? (await listContactBookings(ctx, conversation.contactSessionId)).find(
        (item) => item.number === args.number
      )
    : undefined

  return { conversation, booking }
}

export const moveByCustomer = internalMutation({
  args: {
    organizationId: v.string(),
    threadId: v.string(),
    number: v.number(),
    start: v.number(),
  },
  handler: async (
    ctx,
    args
  ): Promise<
    { status: "moved" | "unchanged" } | { status: "refused"; problem: string }
  > => {
    const now = Date.now()
    const { conversation, booking } = await findOwnOpen(ctx, args)

    if (!conversation || !booking || !isOpenBooking(booking, now)) {
      return {
        status: "refused",
        problem: "This customer has no such open booking.",
      }
    }

    if (booking.start === args.start) {
      return { status: "unchanged" }
    }

    const settings = await findBookingSettings(ctx, args.organizationId)

    if (!settings?.takesBookings) {
      return { status: "refused", problem: "Bookings are switched off." }
    }

    const problem = await checkSlot(ctx, {
      organizationId: args.organizationId,
      rules: settings,
      start: args.start,
      minutes: booking.minutes,
      now,
      except: booking._id,
    })

    if (problem) {
      return { status: "refused", problem: PROBLEMS[problem] }
    }

    const limit = await checkRateLimit(ctx, "bookingByContact", {
      key: conversation.contactSessionId,
    })

    if (!limit.ok) {
      return {
        status: "refused",
        problem:
          "This customer has moved bookings many times in the last hour. Hand the conversation to a person.",
      }
    }

    await ctx.db.patch(booking._id, {
      start: args.start,
      end: endOf(args.start, booking.minutes),
      movedFrom: booking.start,
      isUnseen: true,
      customerKnows: undefined,
      updatedAt: now,
    })
    await planReminder(ctx, booking._id)
    await scheduleTeamAlert(ctx, args.organizationId, {
      kind: "booking",
      bookingId: booking._id,
    })

    return { status: "moved" }
  },
})

/** Gives the time back, any time before the visit starts. */
export const cancelByCustomer = internalMutation({
  args: {
    organizationId: v.string(),
    threadId: v.string(),
    number: v.number(),
  },
  handler: async (
    ctx,
    args
  ): Promise<"cancelled" | "too_late" | "not_found"> => {
    const now = Date.now()
    const { booking } = await findOwnOpen(ctx, args)

    if (!booking) return "not_found"
    if (booking.status === "cancelled") return "cancelled"
    if (!isOpenBooking(booking, now)) return "too_late"

    await ctx.db.patch(booking._id, {
      status: "cancelled",
      cancelledBy: "customer",
      isUnseen: true,
      updatedAt: now,
    })
    await scheduleTeamAlert(ctx, args.organizationId, {
      kind: "booking",
      bookingId: booking._id,
    })

    return "cancelled"
  },
})

export const getForAlert = internalQuery({
  args: { bookingId: v.id("bookings") },
  handler: async (ctx, args) => await ctx.db.get(args.bookingId),
})
