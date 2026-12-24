"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useMutation, useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import {
  addDays,
  clockOf,
  dayOf,
  weekdayOf,
} from "@workspace/backend/lib/bookingTimes"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"

import { ConsolePage } from "@/modules/dashboard/ui/components/console"
import { PageBar, ReportQuiet } from "@/modules/dashboard/ui/components/report"
import { SkeletonRows } from "@/modules/dashboard/ui/components/report-skeleton"
import "@/modules/dashboard/ui/styles/report.css"
import { errorText, formatPhone } from "@/modules/shop/lib/money"
import "@/modules/shop/ui/styles/orders.css"
import { useDates } from "../../lib/dates"
import { needsCall } from "../components/booking-notice"
import { AddBookingSheet } from "../components/add-booking-sheet"
import {
  BookingStatusPill,
  useSetBookingStatus,
  type Booking,
} from "../components/booking-parts"
import { BookingSheet } from "../components/booking-sheet"

type Day = FunctionReturnType<typeof api.private.bookings.getDay>

const BookingRow = ({
  booking,
  hasStarted,
  onOpen,
}: {
  booking: Booking
  hasStarted: boolean
  onOpen: () => void
}) => {
  const setStatus = useSetBookingStatus()
  const who = [booking.customerName, formatPhone(booking.phone)].filter(Boolean)

  return (
    <li
      className="shop-row grid grid-cols-[4.25rem_minmax(0,1fr)] items-start gap-x-3 gap-y-1 px-5 py-4 sm:px-6 lg:grid-cols-[5.5rem_minmax(0,1.3fr)_minmax(0,1.2fr)_auto] lg:items-center lg:gap-x-5"
      data-muted={
        booking.status === "cancelled" || booking.status === "no_show"
          ? ""
          : undefined
      }
    >
      <div className="shop-row-fade row-span-2 lg:row-span-1">
        <button
          className="shop-row-open text-[1.1875rem] leading-tight font-semibold tracking-[-0.02em] tabular-nums"
          onClick={onOpen}
          translate="no"
          type="button"
        >
          {clockOf(booking.start)}
        </button>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {`${booking.minutes} min`}
        </p>
      </div>
      <div className="shop-row-fade min-w-0" translate="no">
        <p className="text-[0.9375rem] leading-snug font-medium break-words">
          {booking.serviceName}
        </p>
        {booking.note ? (
          <p className="truncate text-[0.8125rem] text-muted-foreground">
            {booking.note}
          </p>
        ) : null}
      </div>
      <div className="col-start-2 min-w-0 text-[0.875rem] leading-snug lg:col-start-auto">
        <p className="shop-row-fade break-words tabular-nums" translate="no">
          {who.join(", ")}
        </p>
        {needsCall(booking) ? (
          <p className="order-untold">Not told yet, please call</p>
        ) : null}
      </div>
      <div className="col-start-2 flex flex-wrap items-center gap-2 empty:hidden lg:col-start-auto lg:min-w-[11rem] lg:justify-end lg:empty:flex">
        {booking.status !== "booked" ? (
          <BookingStatusPill status={booking.status} />
        ) : hasStarted ? (
          <>
            <Button
              className="relative z-10 mt-1 lg:mt-0"
              onClick={() => void setStatus(booking, "done", "Marked as came")}
              size="sm"
            >
              Came
            </Button>
            <Button
              className="relative z-10 mt-1 lg:mt-0"
              onClick={() =>
                void setStatus(booking, "no_show", "Marked as did not come")
              }
              size="sm"
              variant="secondary"
            >
              Did not come
            </Button>
          </>
        ) : null}
      </div>
    </li>
  )
}

/** What customers did in the chat that nobody on the team has looked at. */
const NewBookings = ({ onOpen }: { onOpen: (booking: Booking) => void }) => {
  const dates = useDates()
  const bookings = useQuery(api.private.bookings.getUnseen, {})
  const markSeen = useMutation(api.private.bookings.markSeen)

  if (!bookings?.length) {
    return null
  }

  return (
    <section className="booking-new">
      <div className="flex items-center justify-between gap-4 pb-4">
        <h2 className="text-[1.0625rem] leading-tight font-semibold">
          {bookings.length === 1
            ? "1 update from customers"
            : `${bookings.length} updates from customers`}
        </h2>
        <button
          className="booking-new-button"
          onClick={() =>
            void markSeen({}).catch((error: unknown) =>
              toast.error(errorText(error, "Couldn't save. Try again."))
            )
          }
          type="button"
        >
          Got it
        </button>
      </div>
      <ul className="max-h-[22rem] overflow-y-auto">
        {bookings.map((booking) => (
          <li key={booking._id}>
            <button
              className="booking-new-row"
              onClick={() => onOpen(booking)}
              type="button"
            >
              <span
                className="booking-new-when font-semibold tabular-nums"
                translate="no"
              >
                {`${dates.short(booking.start)}, ${clockOf(booking.start)}`}
              </span>
              <span
                className="row-start-2 min-w-0 truncate md:row-start-auto"
                translate="no"
              >
                {booking.serviceName}
              </span>
              <span
                className="col-span-2 min-w-0 break-words tabular-nums md:col-span-1"
                translate="no"
              >
                {[booking.customerName, formatPhone(booking.phone)]
                  .filter(Boolean)
                  .join(", ")}
              </span>
              <span className="col-start-2 row-start-1 text-[0.8125rem] font-semibold md:col-start-auto md:row-start-auto">
                {booking.status === "cancelled"
                  ? "Cancelled"
                  : booking.movedFrom
                    ? "Moved"
                    : "New booking"}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

const BookingsEmpty = () => (
  <section className="report-panel grid items-center gap-10 px-6 py-9 sm:px-10 sm:py-12 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-16">
    <div>
      <h2 className="max-w-[20ch] text-[1.75rem] leading-[1.12] font-bold tracking-[-0.035em] text-balance">
        Customers book a time right in the chat
      </h2>
      <p className="mt-3 max-w-[46ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
        Add your services and opening hours. Your assistant offers only free
        times and writes every booking down here.
      </p>
      <div className="mt-6">
        <Button asChild size="lg">
          <Link href="/booking-setup">Add your services</Link>
        </Button>
      </div>
    </div>
    <div className="shop-example w-full lg:w-[24rem]">
      <p data-from="customer">Can I get a haircut tomorrow after lunch?</p>
      <p data-from="assistant">
        Yes, 14:00, 15:30 and 17:00 are free. Which one suits you?
      </p>
      <p data-from="customer">15:30 please</p>
    </div>
  </section>
)

/** The seven days around the one being looked at. */
const WeekStrip = ({
  week,
  day,
  today,
  onDay,
}: {
  week: Day["week"] | undefined
  day: string
  today: string
  onDay: (day: string) => void
}) => {
  const dates = useDates()
  const monday = addDays(day, 1 - weekdayOf(day))

  return (
    <div className="booking-week">
      {Array.from({ length: 7 }, (_item, index) => {
        const date = addDays(monday, index)
        const known = week?.find((item) => item.day === date)

        return (
          <button
            aria-label={dates.long(date)}
            aria-pressed={date === day}
            className="booking-week-day"
            data-closed={known && !known.isOpen ? "" : undefined}
            data-today={date === today ? "" : undefined}
            key={date}
            onClick={() => onDay(date)}
            type="button"
          >
            <span translate="no">{dates.shortWeekday(date)}</span>
            <span className="booking-week-date" translate="no">
              {Number(date.slice(8))}
            </span>
            <span
              className="booking-week-count"
              data-empty={known?.count ? undefined : ""}
              translate="no"
            >
              {known?.count ?? 0}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export const BookingsView = () => {
  const dates = useDates()
  const [now, setNow] = useState(() => Date.now())
  const [chosenDay, setChosenDay] = useState<string | null>(null)
  const [openId, setOpenId] = useState<Id<"bookings"> | null>(null)
  // Kept so the sheet stays open when the booking is on another day.
  const [opened, setOpened] = useState<Booking | null>(null)
  const [isAdding, setIsAdding] = useState(false)

  const today = dayOf(now)
  const day = chosenDay ?? today
  const overview = useQuery(api.private.bookings.getOverview, {})
  const loaded = useQuery(api.private.bookings.getDay, { day })
  const markSeen = useMutation(api.private.bookings.markSeen)
  // The week stays put while the next day loads.
  const [week, setWeek] = useState<Day["week"]>()

  if (loaded && loaded.week !== week) {
    setWeek(loaded.week)
  }

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const open = (booking: Booking) => {
    setChosenDay(dayOf(booking.start))
    setOpened(booking)
    setOpenId(booking._id)

    if (booking.isUnseen) {
      void markSeen({ bookingId: booking._id })
    }
  }
  const current = openId
    ? (loaded?.bookings.find((item) => item._id === openId) ?? opened)
    : null
  const isReady =
    overview && (overview.services.length > 0 || overview.hasBookings)

  return (
    <ConsolePage>
      <div className="report flex flex-col gap-4">
        <PageBar
          actions={
            overview?.services.length ? (
              <Button onClick={() => setIsAdding(true)}>
                <PlusIcon data-icon="inline-start" />
                Add booking
              </Button>
            ) : null
          }
          hint="Who is coming and when. Your assistant books free times in the chat, and you can add your own."
          title="Bookings"
        />

        {overview === undefined ? (
          <div className="report-panel p-5">
            <Skeleton className="mb-5 h-16 rounded-[14px]" />
            <SkeletonRows avatar={false} count={5} trailing={2} />
          </div>
        ) : !isReady ? (
          <BookingsEmpty />
        ) : (
          <>
            <NewBookings onOpen={open} />

            {overview.takesBookings ? null : (
              <section className="report-panel flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
                <p className="min-w-[min(100%,16rem)] flex-1 text-sm leading-relaxed">
                  Customers can&apos;t book in the chat yet. Check your opening
                  hours and switch it on.
                </p>
                <Button asChild size="sm" variant="secondary">
                  <Link href="/booking-setup">Services and hours</Link>
                </Button>
              </section>
            )}

            <section className="report-panel overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 pt-5 sm:px-6">
                <div className="min-w-0">
                  <h2
                    className="text-[1.375rem] leading-tight font-bold tracking-[-0.03em]"
                    translate="no"
                  >
                    {dates.long(day)}
                  </h2>
                  <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">
                    {loaded === undefined ? (
                      "\u00a0"
                    ) : loaded.hours ? (
                      <span translate="no">
                        {`${clockOf(loaded.hours.start)}–${clockOf(loaded.hours.end)}`}
                      </span>
                    ) : (
                      "Day off"
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {day === today ? null : (
                    <Button
                      className="mr-1"
                      onClick={() => setChosenDay(null)}
                      size="sm"
                      variant="secondary"
                    >
                      Today
                    </Button>
                  )}
                  <Button
                    aria-label="Previous day"
                    onClick={() => setChosenDay(addDays(day, -1))}
                    size="icon"
                    variant="ghost"
                  >
                    <ChevronLeftIcon />
                  </Button>
                  <Button
                    aria-label="Next day"
                    onClick={() => setChosenDay(addDays(day, 1))}
                    size="icon"
                    variant="ghost"
                  >
                    <ChevronRightIcon />
                  </Button>
                </div>
              </div>

              <div className="px-3 py-4 sm:px-4">
                <WeekStrip
                  day={day}
                  onDay={setChosenDay}
                  today={today}
                  week={week}
                />
              </div>

              {loaded === undefined ? (
                <div className="px-5 pb-5 sm:px-6">
                  <SkeletonRows avatar={false} count={3} trailing={2} />
                </div>
              ) : loaded.bookings.length ? (
                <ul>
                  {loaded.bookings.map((booking) => (
                    <BookingRow
                      booking={booking}
                      hasStarted={booking.start <= now}
                      key={booking._id}
                      onOpen={() => open(booking)}
                    />
                  ))}
                </ul>
              ) : (
                <div className="border-t border-[var(--console-hairline-soft)] p-5">
                  <ReportQuiet>
                    {!overview.hasBookings && overview.takesBookings
                      ? "No bookings yet. When a customer books a time in the chat, it shows up here."
                      : "Nobody is booked this day."}
                  </ReportQuiet>
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {current ? (
        <BookingSheet
          booking={current}
          key={current._id}
          onClose={() => setOpenId(null)}
          onMoved={(movedTo) => {
            setOpenId(null)
            setChosenDay(movedTo)
          }}
        />
      ) : null}
      {isAdding && overview ? (
        <AddBookingSheet
          initialDay={day < today ? today : day}
          onAdded={(addedTo) => {
            setIsAdding(false)
            setChosenDay(addedTo)
          }}
          onClose={() => setIsAdding(false)}
          services={overview.services}
        />
      ) : null}
    </ConsolePage>
  )
}
