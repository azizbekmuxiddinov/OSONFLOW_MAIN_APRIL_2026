"use client"

import type { FunctionReturnType } from "convex/server"
import { useMutation, useQuery } from "convex/react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import { clockOf, isDay } from "@workspace/backend/lib/bookingTimes"
import { Input } from "@workspace/ui/components/input"
import { Skeleton } from "@workspace/ui/components/skeleton"

import { errorText } from "@/modules/shop/lib/money"
import { FormField } from "@/modules/shop/ui/components/shop-parts"
import "@/modules/shop/ui/styles/shop.css"
import "../styles/bookings.css"

export type Booking = FunctionReturnType<
  typeof api.private.bookings.getDay
>["bookings"][number]

export type BookingStatus = Booking["status"]

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  booked: "Booked",
  done: "Came",
  no_show: "Did not come",
  cancelled: "Cancelled",
}

// The shop's pill colours, by what they mean rather than by their names.
const PILL: Record<BookingStatus, string | undefined> = {
  booked: "sent",
  done: "delivered",
  no_show: undefined,
  cancelled: undefined,
}

export const BookingStatusPill = ({ status }: { status: BookingStatus }) => (
  <span className="shop-status" data-status={PILL[status]}>
    {BOOKING_STATUS_LABELS[status]}
  </span>
)

export const useSetBookingStatus = () => {
  const setStatus = useMutation(api.private.bookings.setStatus)

  /**
   * `done` is the message to show, with an undo. The booking's own sheet leaves
   * it out: it shows the change itself, and a toast would cover its buttons.
   */
  return async (booking: Booking, status: BookingStatus, done?: string) => {
    const bookingId = booking._id
    const previous = booking.status

    try {
      await setStatus({ bookingId, status })

      if (!done) return

      toast.success(done, {
        action: {
          label: "Undo",
          onClick: () =>
            void setStatus({ bookingId, status: previous }).catch(
              (error: unknown) =>
                toast.error(errorText(error, "Couldn't undo. Try again."))
            ),
        },
      })
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
    }
  }
}

/** A day and one of the times still free on it. */
export const TimePicker = ({
  idPrefix,
  day,
  onDay,
  start,
  onStart,
  serviceId,
  bookingId,
}: {
  idPrefix: string
  day: string
  onDay: (day: string) => void
  start: number | null
  onStart: (start: number | null) => void
  /** One of the two says how long the visit is. */
  serviceId?: Id<"services">
  bookingId?: Id<"bookings">
}) => {
  const free = useQuery(
    api.private.bookings.getFreeTimes,
    isDay(day) && (serviceId || bookingId)
      ? { day, serviceId, bookingId }
      : "skip"
  )

  return (
    <>
      <FormField id={`${idPrefix}-day`} label="Day">
        <Input
          id={`${idPrefix}-day`}
          onChange={(event) => {
            onDay(event.target.value)
            onStart(null)
          }}
          required
          type="date"
          value={day}
        />
      </FormField>
      <div className="space-y-1.5">
        <p className="text-sm font-medium">Free times</p>
        {!isDay(day) ? null : free === undefined ? (
          <Skeleton className="h-9 rounded-[10px]" />
        ) : free.times.length ? (
          <div aria-label="Free times" className="booking-times" role="group">
            {free.times.map((time) => (
              <button
                aria-pressed={time === start}
                className="booking-chip"
                key={time}
                onClick={() => onStart(time)}
                type="button"
              >
                {clockOf(time)}
              </button>
            ))}
          </div>
        ) : (
          <p className="rounded-xl bg-muted px-3.5 py-2.5 text-sm">
            {free.isOpen
              ? "No free times left that day."
              : "You are closed that day."}
          </p>
        )}
      </div>
    </>
  )
}
