import { ConvexError } from "convex/values"
import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { rememberVisitor } from "./contactSessionIdentity"
import {
  addDays,
  DEFAULT_BOOKING_RULES,
  endOf,
  MAX_SERVICE_MINUTES,
  slotProblem,
  startOfDay,
  type BookingRules,
  type Busy,
  type SlotProblem,
} from "./bookingTimes"

/** Reading and holding times, shared by the assistant and the dashboard. */

export const MAX_SERVICES = 60
const MAX_BUSY = 3000

type Ctx = QueryCtx | MutationCtx
type Status = Doc<"bookings">["status"]

export const findBookingSettings = async (ctx: Ctx, organizationId: string) =>
  await ctx.db
    .query("bookingSettings")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .unique()

export const getBookingRules = async (
  ctx: Ctx,
  organizationId: string
): Promise<BookingRules> =>
  (await findBookingSettings(ctx, organizationId)) ?? DEFAULT_BOOKING_RULES

/** What a team member may do: any open time, from about now, a year ahead. */
export const teamRules = (rules: BookingRules): BookingRules => ({
  ...rules,
  noticeMinutes: -60,
  daysAhead: 365,
})

export const listServices = async (ctx: Ctx, organizationId: string) =>
  await ctx.db
    .query("services")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .take(MAX_SERVICES)

/** Someone who cancelled or never came does not hold their time. */
export const holdsTime = (status: Status) =>
  status === "booked" || status === "done"

/**
 * Bookings that hold time in a stretch. Reading them inside a mutation is what
 * makes booking safe: another booking landing in the same stretch makes Convex
 * run the mutation again, and the second look finds the place gone.
 */
export const listBusy = async (
  ctx: Ctx,
  organizationId: string,
  from: number,
  to: number,
  except?: Id<"bookings">
): Promise<Busy[]> => {
  const rows = await ctx.db
    .query("bookings")
    .withIndex("by_organization_id_and_start", (q) =>
      q
        .eq("organizationId", organizationId)
        .gt("start", from - MAX_SERVICE_MINUTES * 60_000)
        .lt("start", to)
    )
    .take(MAX_BUSY)

  if (rows.length === MAX_BUSY) {
    // Not having seen every booking must never look like a free time.
    throw new ConvexError({
      code: "TOO_MANY_BOOKINGS",
      message: "Too many bookings to check.",
    })
  }

  return rows
    .filter((row) => row._id !== except && holdsTime(row.status))
    .map(({ start, end }) => ({ start, end }))
}

export const listBusyOnDays = async (
  ctx: Ctx,
  organizationId: string,
  firstDay: string,
  days: number,
  except?: Id<"bookings">
) =>
  await listBusy(
    ctx,
    organizationId,
    startOfDay(firstDay),
    // A visit that starts late in the evening may run into the next day.
    startOfDay(addDays(firstDay, days + 1)),
    except
  )

/** Why a time cannot be held right now, or null when it can. */
export const checkSlot = async (
  ctx: Ctx,
  {
    organizationId,
    rules,
    start,
    minutes,
    now,
    except,
  }: {
    organizationId: string
    rules: BookingRules
    start: number
    minutes: number
    now: number
    except?: Id<"bookings">
  }
): Promise<SlotProblem | null> =>
  slotProblem({
    start,
    minutes,
    rules,
    now,
    busy: Number.isFinite(start)
      ? await listBusy(
          ctx,
          organizationId,
          start,
          endOf(start, minutes),
          except
        )
      : [],
  })

export const insertBooking = async (
  ctx: MutationCtx,
  {
    service,
    start,
    now,
    ...fields
  }: {
    organizationId: string
    service: Doc<"services">
    start: number
    now: number
    customerName: string
    phone: string
    note?: string
    channel: Doc<"bookings">["channel"]
    conversationId?: Id<"conversations">
    contactSessionId?: Id<"contactSessions">
    isUnseen?: boolean
  }
) => {
  const last = await ctx.db
    .query("bookings")
    .withIndex("by_organization_id_and_number", (q) =>
      q.eq("organizationId", fields.organizationId)
    )
    .order("desc")
    .first()
  const number = (last?.number ?? 1000) + 1
  const bookingId = await ctx.db.insert("bookings", {
    ...fields,
    number,
    status: "booked",
    serviceId: service._id,
    serviceName: service.name,
    price: service.price,
    minutes: service.minutes,
    start,
    end: endOf(start, service.minutes),
    createdAt: now,
    updatedAt: now,
  })

  if (fields.contactSessionId) {
    await rememberVisitor(ctx, fields.contactSessionId)
  }

  return { bookingId, number }
}

export const listContactBookings = async (
  ctx: Ctx,
  contactSessionId: Id<"contactSessions">,
  limit = 20
) =>
  await ctx.db
    .query("bookings")
    .withIndex("by_contact_session_id", (q) =>
      q.eq("contactSessionId", contactSessionId)
    )
    .order("desc")
    .take(limit)
