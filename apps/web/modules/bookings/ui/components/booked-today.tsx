"use client"

import Link from "next/link"
import { useQuery } from "convex/react"
import { ArrowRightIcon } from "lucide-react"

import { api } from "@workspace/backend/_generated/api"
import { clockOf } from "@workspace/backend/lib/bookingTimes"

/** Today's visits on Home. Nothing at all for a business without bookings. */
export const BookedToday = () => {
  const today = useQuery(api.private.bookings.getToday, {})

  if (!today) {
    return null
  }

  return (
    <Link
      className="dash-tile flex flex-wrap items-center gap-x-5 gap-y-3 rounded-[20px] p-5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-6"
      href="/bookings"
    >
      <span className="min-w-0 flex-1">
        <span className="report-section-title block">Booked today</span>
        <span className="mt-1 block text-sm break-words text-muted-foreground">
          {today.next ? (
            <>
              <span>Next visit:</span>{" "}
              <span className="tabular-nums" translate="no">
                {[
                  clockOf(today.next.start),
                  today.next.serviceName,
                  today.next.customerName,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </span>
            </>
          ) : today.count ? (
            "Everyone has been for today"
          ) : (
            "Nobody is booked for today"
          )}
        </span>
      </span>
      <span className="flex items-center gap-4 text-[1.75rem] leading-none font-bold tracking-[-0.04em] tabular-nums">
        <span translate="no">{today.count}</span>
        <ArrowRightIcon className="size-4 text-muted-foreground" />
      </span>
    </Link>
  )
}
