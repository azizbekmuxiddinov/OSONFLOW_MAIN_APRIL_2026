import { internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"
import type { BookingNoticeKind } from "./bookingMessages"
import { DEFAULT_REMIND_MINUTES } from "./bookingMessages"
import { findBookingSettings } from "./bookingStore"
import { ORDER_UPDATE_DELAY_MS } from "./orderUpdateStore"

/** Deciding when a customer hears about their booking. */

export const noticeSettings = (settings: Doc<"bookingSettings"> | null) => ({
  tellsChanges: settings?.tellsChanges ?? true,
  remindMinutes: settings?.remindMinutes ?? DEFAULT_REMIND_MINUTES,
})

/**
 * Called after the team changes a booking, with the kind of news it is. It
 * waits a moment first, so a slip that is undone never leaves the building.
 */
export const scheduleBookingNotice = async (
  ctx: MutationCtx,
  bookingId: Id<"bookings">,
  kind: Exclude<BookingNoticeKind, "reminder">
) => {
  const booking = await ctx.db.get(bookingId)

  // Someone who phoned has no chat to write in, and the past is no news.
  if (!booking?.contactSessionId || booking.start <= Date.now()) {
    return
  }

  const settings = noticeSettings(
    await findBookingSettings(ctx, booking.organizationId)
  )

  if (!settings.tellsChanges) {
    return
  }

  const attempt = (booking.notice?.attempt ?? 0) + 1

  await ctx.db.patch(booking._id, {
    notice: { kind, status: "waiting", attempt, at: Date.now() },
  })
  await ctx.scheduler.runAfter(
    ORDER_UPDATE_DELAY_MS,
    (internal as any).system.bookingNotices.begin,
    { bookingId: booking._id, attempt }
  )
}

/**
 * Plans the reminder for the time a booking now has. A plan for a time it no
 * longer has finds that out by itself and does nothing.
 */
export const planReminder = async (
  ctx: MutationCtx,
  bookingId: Id<"bookings">
) => {
  const booking = await ctx.db.get(bookingId)

  if (!booking?.contactSessionId || booking.status !== "booked") {
    return
  }

  const { remindMinutes } = noticeSettings(
    await findBookingSettings(ctx, booking.organizationId)
  )
  const at = booking.start - remindMinutes * 60_000

  // Booked later than the reminder would have come: they have just agreed to
  // it, and need no reminding.
  if (remindMinutes === 0 || at <= Date.now()) {
    return
  }

  await ctx.scheduler.runAt(
    at,
    (internal as any).system.bookingNotices.remind,
    {
      bookingId: booking._id,
      start: booking.start,
    }
  )
}
