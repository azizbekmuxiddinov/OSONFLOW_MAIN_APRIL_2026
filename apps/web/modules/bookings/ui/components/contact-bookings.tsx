"use client"

import type { FunctionReturnType } from "convex/server"

import { api } from "@workspace/backend/_generated/api"
import { clockOf } from "@workspace/backend/lib/bookingTimes"

import { useDates } from "../../lib/dates"
import { BookingStatusPill } from "./booking-parts"

/** What this customer has booked, beside their conversation. */
export const ContactBookings = ({
  bookings,
}: {
  bookings: FunctionReturnType<typeof api.private.bookings.getForConversation>
}) => {
  const dates = useDates()

  return (
    <ul className="space-y-3">
      {bookings.map((booking) => (
        <li className="text-xs" key={booking._id}>
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold tabular-nums" translate="no">
              {`${dates.short(booking.start)}, ${clockOf(booking.start)}`}
            </span>
            <BookingStatusPill status={booking.status} />
          </div>
          <p
            className="mt-1 leading-relaxed text-muted-foreground"
            translate="no"
          >
            {booking.serviceName}
          </p>
        </li>
      ))}
    </ul>
  )
}
