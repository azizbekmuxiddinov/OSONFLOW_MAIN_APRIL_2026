import { createTool } from "@convex-dev/agent"
import z from "zod"
import { internal } from "../../../_generated/api"
import type { ActionCtx } from "../../../_generated/server"
import {
  customerAgreedToSlot,
  customerAskedToCancel,
  customerGaveName,
  customerWantsToMove,
  describeHours,
  describeService,
  describeSlot,
  describeWeek,
  parseClock,
  parseDay,
  serviceCustomerNamed,
  timesIn,
  wasShownOnly,
} from "../../../lib/bookings"
import {
  bookingSentences,
  sendThis,
  speechOf,
} from "../../../lib/chatSentences"
import {
  atMinutes,
  dayOf,
  formatClock,
  type OpeningHours,
} from "../../../lib/bookingTimes"
import {
  customerGavePhone,
  customerSaidYes,
  nameBesidePhone,
  normalizePhone,
  phoneGiven,
  type ChatLine,
} from "../../../lib/shop"
import { loadChat } from "./shopTools"

/**
 * Booking a time in the chat. The tools exist only for a business that takes
 * bookings. Which times are free, what day "tomorrow" is, and whether the
 * customer agreed are all decided in code, not left to the prompt.
 */

export const FIND_TIMES_TOOL = "find_times"
export const BOOK_TIME_TOOL = "book_time"
export const MOVE_BOOKING_TOOL = "move_booking"
export const CANCEL_BOOKING_TOOL = "cancel_booking"

/** Free times change by the minute, so these answers are never reused. */
export const BOOKING_TOOL_NAMES = [
  FIND_TIMES_TOOL,
  BOOK_TIME_TOOL,
  MOVE_BOOKING_TOOL,
  CANCEL_BOOKING_TOOL,
]

type ContactBooking = {
  number: number
  /** Still ahead, so it can be moved or cancelled. */
  isOpen: boolean
  status: "booked" | "done" | "no_show" | "cancelled"
  serviceName: string
  minutes: number
  start: number
  phone: string
  customerName: string
}

export type BookingChatContext = {
  version: number
  hours: OpeningHours[]
  breakTime?: { start: number; end: number }
  services: Array<{
    _id: string
    name: string
    minutes: number
    price?: number
  }>
  hasBookings: boolean
  /** Numbers this customer has booked with before. */
  phones: string[]
  bookings: ContactBooking[]
}

export const loadBookingChatContext = async (
  ctx: Pick<ActionCtx, "runQuery">,
  args: {
    organizationId: string
    threadId?: string
    /** An assistant with every tool switched off is not given these either. */
    enabledToolIds?: unknown[]
  }
): Promise<BookingChatContext | null> =>
  args.enabledToolIds?.length === 0
    ? null
    : await ctx.runQuery((internal as any).system.bookings.getChatContext, {
        organizationId: args.organizationId,
        threadId: args.threadId,
      })

/** Services, hours and the date are in the prompt, so an answer can repeat them. */
export const bookingFingerprint = (booking: BookingChatContext | null) =>
  booking
    ? `|book@${booking.version}:${booking.services.length}:${dayOf(Date.now())}`
    : ""

const DAY_HINT =
  "today, tomorrow, a weekday in English, or a date as DD.MM. Pass on what the customer said; never work out a date yourself."

export const findTimesSchema = z.object({
  service: z.string().optional().describe("The service's name as listed"),
  day: z
    .string()
    .optional()
    .describe(`${DAY_HINT} Leave out for the next free days.`),
  booking_number: z
    .number()
    .int()
    .optional()
    .describe("Only when moving this booking"),
})

export const bookTimeSchema = z.object({
  service: z.string().describe("The service's name as listed"),
  day: z.string().describe(DAY_HINT),
  time: z.string().describe("Start time as HH:MM, 24-hour"),
  phone: z.string().optional().describe("As the customer wrote it"),
  customer_name: z.string().optional(),
  note: z.string().optional().describe("Anything else they asked for"),
  confirmed: z
    .boolean()
    .describe(
      "true only when the customer has seen this service, day and time and said yes. false to check it first."
    ),
})

const HOW_TO_SHOW =
  "Write the service name exactly as listed, the day as date and month (24-dekabr, 24 декабря), the time as HH:MM, and the price if there is one (so'm, in Russian сум)."

type Slot =
  | {
      service: { _id?: string; name: string; minutes: number; price?: number }
      serviceNames: string[]
      problem: string | null
      isOwn: boolean
    }
  | { problems: string }

const readStart = (day: string, time: string) => {
  const date = parseDay(day, dayOf(Date.now()))
  const minutes = parseClock(time)

  return date && minutes !== null ? atMinutes(date, minutes) : null
}

const UNCLEAR =
  "The day or time is not clear. Pass the day as today, tomorrow, a weekday in English or DD.MM, and the time as HH:MM."

export const buildBookingTools = (
  organizationId: string,
  booking: BookingChatContext
) => {
  const bookings = (internal as any).system.bookings
  const open = booking.bookings.filter((item) => item.isOpen)

  const names = booking.services.map((service) => service.name)
  const meantService = (wanted: string | undefined, chat: ChatLine[]) =>
    serviceCustomerNamed(names, chat) ?? wanted
  const sentencesFor = (chat: ChatLine[]) => {
    const speech = speechOf(chat)
    return speech && bookingSentences(speech)
  }

  /** Says what is wrong with a time and what is free instead. */
  const withOtherTimes = async (
    ctx: any,
    problem: string,
    args: { service?: string; day: string; bookingNumber?: number }
  ) =>
    `Nothing was booked or changed. ${problem}\n\n${await ctx.runQuery(
      bookings.findTimes,
      { organizationId, threadId: ctx.threadId, ...args }
    )}`

  /** Checks a new time for a booking, and takes it once they agreed to it. */
  const moveTo = async (
    ctx: any,
    current: ContactBooking,
    args: { day: string; time: string; confirmed: boolean }
  ): Promise<string> => {
    const start = readStart(args.day, args.time)

    if (start === null) {
      return `Nothing was changed. ${UNCLEAR}`
    }

    const slot: Slot = await ctx.runQuery(bookings.inspectSlot, {
      organizationId,
      threadId: ctx.threadId,
      bookingNumber: current.number,
      start,
    })

    if ("problems" in slot) {
      return `Nothing was changed. ${slot.problems}`
    }

    const { service } = slot
    const other = { day: dayOf(start), bookingNumber: current.number }

    if (slot.isOwn) {
      return `Booking ${current.number} is already at ${describeSlot(start, service.minutes)}. Nothing to change.`
    }

    if (slot.problem) {
      return await withOtherTimes(ctx, slot.problem, other)
    }

    const chat = await loadChat(ctx, ctx.threadId)
    const sentences = sentencesFor(chat)
    const shown = {
      service: service.name,
      start,
      minutes: service.minutes,
      price: service.price,
    }
    const what = `booking ${current.number}, ${service.name}, from ${describeSlot(current.start, service.minutes)} to ${describeSlot(start, service.minutes)}`

    if (
      !(args.confirmed || customerSaidYes(chat)) ||
      !customerAgreedToSlot({
        start,
        minutes: service.minutes,
        service: service.name,
        allServices: slot.serviceNames,
        price: service.price,
        chat,
        movingFrom: current.start,
        now: Date.now(),
      })
    ) {
      return `The new time is free but the booking is NOT moved yet: ${what}. ${
        args.confirmed
          ? "The customer has not clearly agreed to exactly this yet. "
          : ""
      }${sendThis(sentences?.askMove({ ...shown, start: current.start }, shown)) || `Show them the new day and time and ask them to confirm. ${HOW_TO_SHOW}`}`
    }

    const result = await ctx.runMutation(bookings.moveByCustomer, {
      organizationId,
      threadId: ctx.threadId,
      number: current.number,
      start,
    })

    return result.status === "refused"
      ? await withOtherTimes(ctx, result.problem, other)
      : `Moved: ${what}. Tell the customer the new day and time.${sendThis(sentences?.moved(shown))}`
  }

  /** Checks one exact time, and books it once they agreed to it. */
  const bookAt = async (
    ctx: any,
    args: z.infer<typeof bookTimeSchema>
  ): Promise<string> => {
    if (!ctx.threadId) {
      return "Missing thread ID"
    }

    const chat = await loadChat(ctx, ctx.threadId)

    if (open.length === 1 && customerWantsToMove(chat)) {
      return await moveTo(ctx, open[0]!, args)
    }

    const start = readStart(args.day, args.time)

    if (start === null) {
      return `Nothing was booked. ${UNCLEAR}`
    }

    const slot: Slot = await ctx.runQuery(bookings.inspectSlot, {
      organizationId,
      threadId: ctx.threadId,
      service: meantService(args.service, chat),
      start,
    })

    if ("problems" in slot) {
      return `Nothing was booked. ${slot.problems}`
    }

    const { service } = slot

    if (slot.problem && !slot.isOwn) {
      return await withOtherTimes(ctx, slot.problem, {
        service: service.name,
        day: dayOf(start),
      })
    }

    const what = `${describeService(service)}. ${describeSlot(start, service.minutes)}`
    const sentences = sentencesFor(chat)
    const shown = {
      service: service.name,
      start,
      minutes: service.minutes,
      price: service.price,
    }
    const phone =
      normalizePhone(args.phone ?? "") ?? phoneGiven(chat) ?? booking.phones[0]

    if (
      !phone ||
      (!booking.phones.includes(phone) && !customerGavePhone(phone, chat))
    ) {
      return `This time is free but NOT booked yet: ${what}. Show it to the customer and ask for their phone number to book it; never fill the number in yourself. ${sendThis(sentences?.askPhone(shown)) || HOW_TO_SHOW}`
    }

    if (
      !slot.isOwn &&
      !(
        (args.confirmed ||
          customerSaidYes(chat) ||
          // Asked for the number to book this, and sent it.
          (customerGavePhone(phone, chat.slice(-1)) &&
            wasShownOnly(shown, chat))) &&
        customerAgreedToSlot({
          start,
          minutes: service.minutes,
          service: service.name,
          allServices: slot.serviceNames,
          price: service.price,
          chat,
          now: Date.now(),
        })
      )
    ) {
      return `This time is free but NOT booked yet: ${what}, phone ${phone}. ${
        args.confirmed
          ? "The customer has not clearly agreed to exactly this yet. "
          : ""
      }${sendThis(sentences?.askYes(shown, phone)) || `Show them this one service, day and time and ask them to confirm. ${HOW_TO_SHOW}`}`
    }

    const name = args.customer_name?.trim() ?? ""
    const result = await ctx.runMutation(bookings.book, {
      organizationId,
      threadId: ctx.threadId,
      serviceId: service._id,
      start,
      customerName: (customerGaveName(name, chat)
        ? name
        : nameBesidePhone(phone, chat) ||
          (booking.bookings[0]?.customerName ?? "")
      ).slice(0, 80),
      phone,
      note: args.note?.trim().slice(0, 500) || undefined,
    })

    switch (result.status) {
      case "booked":
        return `Booked. Number ${result.number}: ${what}. Tell the customer it is booked, with the day and time.${sendThis(sentences?.booked(shown, result.number))}`
      case "duplicate":
        return `This is already booked for them as number ${result.number}: ${what}. Nothing new was created.`
      default:
        return await withOtherTimes(ctx, result.problem, {
          service: service.name,
          day: dayOf(start),
        })
    }
  }

  const tools: Record<string, any> = {
    [FIND_TIMES_TOOL]: createTool({
      description: "See which times are free to book.",
      inputSchema: findTimesSchema,
      execute: async (ctx, args): Promise<string> => {
        const chat = ctx.threadId ? await loadChat(ctx, ctx.threadId) : []
        const isMoving =
          args.booking_number === undefined &&
          open.length === 1 &&
          customerWantsToMove(chat)

        const last = chat[chat.length - 1]?.text ?? ""
        const named = timesIn(last)

        // They already said when, so there is nothing to choose from.
        if (named.length === 1 && isMoving) {
          return await moveTo(ctx, open[0]!, {
            day: args.day?.trim() || dayOf(open[0]!.start),
            time: formatClock(named[0]!),
            confirmed: false,
          })
        }

        const service = meantService(args.service, chat)

        if (named.length === 1 && service && args.day?.trim()) {
          return await bookAt(ctx, {
            service,
            day: args.day,
            time: formatClock(named[0]!),
            confirmed: false,
          })
        }

        return await ctx.runQuery(bookings.findTimes, {
          organizationId,
          threadId: ctx.threadId,
          service,
          day: args.day,
          bookingNumber: isMoving ? open[0]!.number : args.booking_number,
          speech: speechOf(chat) ?? undefined,
        })
      },
    }),
    [BOOK_TIME_TOOL]: createTool({
      description:
        "Check one exact time (confirmed: false), or book it once the customer has agreed (confirmed: true).",
      inputSchema: bookTimeSchema,
      execute: async (ctx, args): Promise<string> => {
        return await bookAt(ctx, args)
      },
    }),
  }

  if (open.length === 0) {
    return tools
  }

  const numberSchema = z
    .number()
    .int()
    .optional()
    .describe("Leave out if they have only one")
  /** The booking meant, or a question to ask when it could be several. */
  const pick = (number?: number) =>
    open.find((item) => item.number === number) ??
    (number === undefined && open.length === 1
      ? open[0]!
      : `Nothing was changed. Ask which booking: ${open
          .map(
            (item) =>
              `number ${item.number}, ${item.serviceName}, ${describeSlot(item.start, item.minutes)}`
          )
          .join("; ")}.`)

  tools[MOVE_BOOKING_TOOL] = createTool({
    description:
      "Move a booking to another time: check it (confirmed: false), then do it once the customer has agreed (confirmed: true).",
    inputSchema: z.object({
      booking_number: numberSchema,
      day: z.string().describe(DAY_HINT),
      time: z.string().describe("New start time as HH:MM, 24-hour"),
      confirmed: z.boolean(),
    }),
    execute: async (ctx, args): Promise<string> => {
      if (!ctx.threadId) {
        return "Missing thread ID"
      }

      const current = pick(args.booking_number)

      if (typeof current === "string") {
        return current
      }

      return await moveTo(ctx, current, args)
    },
  })

  tools[CANCEL_BOOKING_TOOL] = createTool({
    description:
      "Cancel a booking the customer has, when they clearly ask for that.",
    inputSchema: z.object({ booking_number: numberSchema }),
    execute: async (ctx, args): Promise<string> => {
      if (!ctx.threadId) {
        return "Missing thread ID"
      }

      const current = pick(args.booking_number)

      if (typeof current === "string") {
        return current
      }

      const what = `booking ${current.number}, ${current.serviceName}, ${describeSlot(current.start, current.minutes)}`

      const chat = await loadChat(ctx, ctx.threadId)
      const sentences = sentencesFor(chat)
      const shown = {
        service: current.serviceName,
        start: current.start,
        minutes: current.minutes,
      }

      if (!customerAskedToCancel(current, chat)) {
        return `NOT cancelled yet. Ask the customer whether to cancel ${what}, naming its number.${sendThis(sentences?.askCancel(shown, current.number))}`
      }

      const status = await ctx.runMutation(bookings.cancelByCustomer, {
        organizationId,
        threadId: ctx.threadId,
        number: current.number,
      })

      switch (status) {
        case "cancelled":
          return `Cancelled: ${what}.${sendThis(sentences?.cancelled(shown))}`
        case "too_late":
          return "That booking can no longer be cancelled here. Offer to pass this to a person."
        default:
          return "This customer has no such booking."
      }
    },
  })

  return tools
}

const STATUS_WORDS: Record<ContactBooking["status"], string> = {
  booked: "booked, the time has passed",
  done: "done",
  no_show: "they did not come",
  cancelled: "cancelled",
}

/** Enough for almost everyone; a longer list is asked for with the tool. */
const SERVICES_IN_PROMPT = 25

/**
 * What the assistant is told about bookings. Tool results are not kept in the
 * conversation it re-reads, so without the dates here it made up its own.
 */
export const buildBookingGuidance = (
  booking: BookingChatContext,
  now: number
) => {
  const services = booking.services
    .slice(0, SERVICES_IN_PROMPT)
    .map((service) => `- ${describeService(service)}`)
  const more = booking.services.length - services.length
  const open = booking.bookings.some((item) => item.isOpen)
  const bookings = booking.bookings.map(
    (item) =>
      `- Number ${item.number}: ${item.serviceName}, ${describeSlot(item.start, item.minutes)}; ${item.isOpen ? "booked" : STATUS_WORDS[item.status]}; phone ${item.phone}`
  )

  return `## Bookings
Customers can book a time in this chat, only with the tools named here. Services:
${services.join("\n")}${more > 0 ? `\n- and ${more} more: call ${FIND_TIMES_TOOL} with the name` : ""}
Usual hours: ${describeHours(booking.hours, booking.breakTime)}.
Dates: ${describeWeek(dayOf(now))}. Never write another weekday or a year.

- For anything about a day or a free time, call **${FIND_TIMES_TOOL}** first, on every such message, and offer at most three of its times, or say from when to when it is free: never list them all. You do not know what is free without it.
- To book, call **${BOOK_TIME_TOOL}** with confirmed: false once you know the service, day and time. Show the customer the service by its name as listed, the day as date and month, and the time as HH:MM. Ask for their phone number if it is missing, and ask them to confirm.
- When a tool gives you a text to write to the customer, write exactly that and nothing about the same thing in your own words.
- When they agree, call **${BOOK_TIME_TOOL}** again with the same details and confirmed: true. A booking exists only after that call says it is booked: never say so before.${
    bookings.length
      ? `\n\nThis customer's bookings (already made, do not book them again${open ? `; to change a time call **${MOVE_BOOKING_TOOL}**, to cancel **${CANCEL_BOOKING_TOOL}**` : ""}):\n${bookings.join("\n")}`
      : ""
  }`
}
