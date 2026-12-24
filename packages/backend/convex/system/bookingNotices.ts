import { v } from "convex/values"
import { internal } from "../_generated/api"
import type { Doc } from "../_generated/dataModel"
import {
  internalAction,
  internalMutation,
  type MutationCtx,
} from "../_generated/server"
import { bookingMessage, type BookingNoticeKind } from "../lib/bookingMessages"
import { noticeSettings } from "../lib/bookingNotices"
import { findBookingSettings } from "../lib/bookingStore"
import { reachOrderCustomer } from "../lib/orderUpdateStore"
import {
  customerLanguage,
  LOST_AFTER_MS,
  sendOnChannel,
  writeInChat,
} from "./orderUpdates"

/**
 * Tells a customer that the team moved or cancelled their booking, and reminds
 * them shortly before it. The same three steps as for orders: decide in one
 * transaction, send once, write down how it went.
 */

type Notice = NonNullable<Doc<"bookings">["notice"]>

const deliver = async (
  ctx: MutationCtx,
  booking: Doc<"bookings">,
  kind: BookingNoticeKind,
  attempt: number
) => {
  const now = Date.now()
  const note = async (
    notice: Pick<Notice, "status" | "reason" | "text">,
    also: Partial<Doc<"bookings">> = {}
  ) =>
    await ctx.db.patch(booking._id, {
      ...also,
      notice: { kind, attempt, at: now, ...notice },
    })

  if (!booking.contactSessionId || booking.channel === "team") {
    return
  }

  const reach = await reachOrderCustomer(
    ctx,
    {
      organizationId: booking.organizationId,
      contactSessionId: booking.contactSessionId,
      conversationId: booking.conversationId,
      channel: booking.channel,
    },
    now
  )

  if ("reason" in reach) {
    await note({ status: "skipped", reason: reach.reason })
    return
  }

  const { conversation, session, channelContactId } = reach
  const language = await customerLanguage(ctx, conversation, session)
  // Of a move they never heard about, only the time they know means anything.
  const start =
    kind === "cancelled"
      ? (booking.customerKnows ?? booking.start)
      : booking.start
  const text = bookingMessage(kind, language, { ...booking, start }, now)

  if (!channelContactId) {
    await writeInChat(ctx, conversation._id, text)
    await note({ status: "sent", text }, { customerKnows: start })
    return
  }

  await note({ status: "sending", text })

  const functions = (internal as any).system.bookingNotices
  const target = {
    bookingId: booking._id,
    attempt,
    conversationId: conversation._id,
    start,
  }
  await ctx.scheduler.runAfter(0, functions.send, {
    ...target,
    channel: booking.channel,
    channelContactId,
    text,
  })
  await ctx.scheduler.runAfter(LOST_AFTER_MS, functions.settle, {
    ...target,
    sent: false,
    reason: "unsure",
  })
}

export const begin = internalMutation({
  args: { bookingId: v.id("bookings"), attempt: v.number() },
  handler: async (ctx, args) => {
    const booking = await ctx.db.get(args.bookingId)
    const notice = booking?.notice

    if (
      !booking ||
      notice?.status !== "waiting" ||
      notice.attempt !== args.attempt
    ) {
      return
    }

    const { tellsChanges } = noticeSettings(
      await findBookingSettings(ctx, booking.organizationId)
    )
    const isStillNews =
      notice.kind === "cancelled"
        ? booking.status === "cancelled" && booking.cancelledBy === "team"
        : notice.kind === "moved"
          ? booking.status === "booked" &&
            booking.customerKnows !== undefined &&
            booking.customerKnows !== booking.start
          : booking.status === "booked"

    // Undone, or moved back to where the customer thinks it is anyway.
    if (!tellsChanges || !isStillNews || booking.start <= Date.now()) {
      await ctx.db.patch(booking._id, { notice: undefined })
      return
    }

    await deliver(ctx, booking, notice.kind, args.attempt)
  },
})

export const remind = internalMutation({
  args: { bookingId: v.id("bookings"), start: v.number() },
  handler: async (ctx, args) => {
    const booking = await ctx.db.get(args.bookingId)
    const now = Date.now()

    if (
      booking?.status !== "booked" ||
      booking.start !== args.start ||
      booking.start <= now ||
      booking.remindedFor === booking.start
    ) {
      return
    }

    const { remindMinutes } = noticeSettings(
      await findBookingSettings(ctx, booking.organizationId)
    )

    if (remindMinutes === 0) {
      return
    }

    // The owner has since asked for a shorter notice: come back for it.
    const at = booking.start - remindMinutes * 60_000

    if (at > now + 60_000) {
      await ctx.scheduler.runAt(
        at,
        (internal as any).system.bookingNotices.remind,
        args
      )
      return
    }

    await ctx.db.patch(booking._id, { remindedFor: booking.start })

    // They are hearing about the new time this very minute.
    if (
      booking.notice?.status === "waiting" ||
      booking.notice?.status === "sending"
    ) {
      return
    }

    await deliver(ctx, booking, "reminder", (booking.notice?.attempt ?? 0) + 1)
  },
})

export const send = internalAction({
  args: {
    bookingId: v.id("bookings"),
    attempt: v.number(),
    conversationId: v.id("conversations"),
    start: v.number(),
    channel: v.union(
      v.literal("telegram"),
      v.literal("instagram"),
      v.literal("whatsapp")
    ),
    channelContactId: v.string(),
    text: v.string(),
  },
  handler: async (ctx, args) => {
    const outcome = await sendOnChannel(ctx, args)

    await ctx.runMutation((internal as any).system.bookingNotices.settle, {
      bookingId: args.bookingId,
      attempt: args.attempt,
      conversationId: args.conversationId,
      start: args.start,
      text: args.text,
      ...outcome,
    })
  },
})

export const settle = internalMutation({
  args: {
    bookingId: v.id("bookings"),
    attempt: v.number(),
    conversationId: v.id("conversations"),
    start: v.number(),
    text: v.optional(v.string()),
    sent: v.boolean(),
    reason: v.optional(
      v.union(v.literal("blocked"), v.literal("refused"), v.literal("unsure"))
    ),
    error: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // It reached them, so the chat has to show it even when the team has
    // already changed the booking again.
    if (args.sent && args.text) {
      await writeInChat(ctx, args.conversationId, args.text)
    }

    const booking = await ctx.db.get(args.bookingId)
    const notice = booking?.notice

    if (booking && args.sent) {
      await ctx.db.patch(booking._id, { customerKnows: args.start })
    }

    if (
      !booking ||
      notice?.status !== "sending" ||
      notice.attempt !== args.attempt
    ) {
      return
    }

    await ctx.db.patch(booking._id, {
      notice: {
        ...notice,
        status: args.sent ? "sent" : "failed",
        reason: args.sent ? undefined : (args.reason ?? "refused"),
        error: args.error,
        at: Date.now(),
      },
    })
  },
})
