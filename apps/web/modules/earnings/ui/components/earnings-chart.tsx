"use client"

import { useMemo, useState } from "react"

import { cn } from "@workspace/ui/lib/utils"

import { calendarDate } from "@/lib/i18n/english-date"
import { useMoney } from "@/modules/shop/lib/money"

import { useShortMoney } from "../../lib/money"

/**
 * The so'm of each day, delivered at the bottom and still on the way on top.
 * Built like the Analytics chart and read the same way: hover, or focus it and
 * use the arrow keys. The table holds the same numbers.
 */

export type EarningsDay = {
  day: string
  orders: number
  total: number
  delivered: number
}

type Bucket = EarningsDay & { label: string }

/** Past this many days the columns become weeks, so each stays readable. */
const WEEKLY_FROM_DAYS = 45

const PARTS = [
  { key: "paid", label: "Delivered and paid" },
  { key: "coming", label: "On the way" },
] as const

const dateOf = (day: string) => {
  const [year, month, date] = day.split("-").map(Number)
  return new Date(year!, month! - 1, date)
}

const shortDate = (day: string) => calendarDate(dateOf(day))

const amountOf = (bucket: Bucket, part: (typeof PARTS)[number]["key"]) =>
  part === "paid" ? bucket.delivered : bucket.total - bucket.delivered

const toBuckets = (daily: EarningsDay[]): Bucket[] => {
  if (daily.length <= WEEKLY_FROM_DAYS) {
    return daily.map((day) => ({
      ...day,
      label: calendarDate(dateOf(day.day), { weekday: "short" }),
    }))
  }

  // Weeks are counted back from today, so only the oldest can be short.
  const buckets: Bucket[] = []

  for (let end = daily.length; end > 0; end -= 7) {
    const week = daily.slice(Math.max(0, end - 7), end)
    const first = week[0]!.day
    const last = week[week.length - 1]!.day

    buckets.unshift({
      day: first,
      orders: week.reduce((sum, day) => sum + day.orders, 0),
      total: week.reduce((sum, day) => sum + day.total, 0),
      delivered: week.reduce((sum, day) => sum + day.delivered, 0),
      label:
        first === last
          ? shortDate(first)
          : `${shortDate(first)} – ${shortDate(last)}`,
    })
  }

  return buckets
}

/** The smallest round axis top at or above the tallest column. */
const niceMax = (value: number) => {
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(1, value)))
  const step = [1, 1.5, 2, 3, 4, 5, 6, 8, 10].find(
    (it) => it * magnitude >= value
  )

  return (step ?? 10) * magnitude
}

const ordersLabel = (orders: number) =>
  orders === 1 ? "1 order" : `${orders} orders`

export const EarningsChart = ({
  daily,
  view,
}: {
  daily: EarningsDay[]
  view: "chart" | "table"
}) => {
  const [active, setActive] = useState<number | null>(null)
  const money = useMoney()
  const shortMoney = useShortMoney()
  const buckets = useMemo(() => toBuckets(daily), [daily])
  const isWeekly = buckets.length < daily.length
  const last = buckets.length - 1

  if (view === "table") {
    return (
      <div className="report-activity-table">
        <table>
          <thead>
            <tr>
              <th scope="col">{isWeekly ? "Week" : "Day"}</th>
              <th scope="col">Orders</th>
              {PARTS.map((part) => (
                <th key={part.key} scope="col">
                  {part.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...buckets].reverse().map((bucket) => (
              <tr key={bucket.day}>
                <th scope="row">{bucket.label}</th>
                <td>{bucket.orders}</td>
                {PARTS.map((part) => (
                  <td key={part.key}>{money(amountOf(bucket, part.key))}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  const top = niceMax(Math.max(...buckets.map((bucket) => bucket.total)))
  const ticks = [top, top / 2, 0]
  const activeBucket = active === null ? undefined : buckets[active]
  const place = active === null ? 0 : ((active + 0.5) / buckets.length) * 100

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault()
      const step = event.key === "ArrowLeft" ? -1 : 1
      setActive((current) =>
        current === null ? last : Math.min(last, Math.max(0, current + step))
      )
    }
    if (event.key === "Escape") setActive(null)
  }

  return (
    <figure>
      <figcaption>
        <ul className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-1.5">
          {PARTS.map((part) => (
            <li
              className="flex items-center gap-1.5 text-xs text-muted-foreground"
              key={part.key}
            >
              <span className="earnings-key" data-part={part.key} />
              {part.label}
            </li>
          ))}
        </ul>
      </figcaption>

      <div className="report-activity">
        <div aria-hidden className="report-activity-axis" translate="no">
          {ticks.map((tick) => (
            <span className="whitespace-nowrap" key={tick}>
              {shortMoney(tick)}
            </span>
          ))}
        </div>

        <div
          aria-label={
            isWeekly
              ? "So'm per week. Use the arrow keys to read each week."
              : "So'm per day. Use the arrow keys to read each day."
          }
          className="report-activity-plot"
          data-active={active === null ? undefined : ""}
          onBlur={() => setActive(null)}
          onFocus={() => setActive((current) => current ?? last)}
          onKeyDown={handleKeyDown}
          onMouseLeave={() => setActive(null)}
          role="group"
          tabIndex={0}
        >
          <div aria-hidden className="report-activity-grid">
            {ticks.map((tick) => (
              <span key={tick} />
            ))}
          </div>

          <div className="report-activity-columns">
            {buckets.map((bucket, index) => (
              <div
                className="report-activity-slot"
                data-active={active === index ? "" : undefined}
                data-current={index === last ? "" : undefined}
                key={bucket.day}
                onMouseEnter={() => setActive(index)}
              >
                {bucket.total > 0 ? (
                  <div
                    className="report-activity-stack"
                    style={{ height: `${(bucket.total / top) * 100}%` }}
                  >
                    {PARTS.filter((part) => amountOf(bucket, part.key) > 0).map(
                      (part) => (
                        <span
                          data-part={part.key}
                          key={part.key}
                          style={{ flexGrow: amountOf(bucket, part.key) }}
                        />
                      )
                    )}
                  </div>
                ) : (
                  <div className="report-activity-zero" />
                )}
              </div>
            ))}
          </div>

          {activeBucket ? (
            <div
              className={cn("report-activity-readout", "min-w-0!")}
              role="status"
              style={
                place < 50
                  ? { left: `calc(${place}% + 20px)` }
                  : { right: `calc(${100 - place}% + 20px)` }
              }
            >
              <p className="text-[11px] font-medium whitespace-nowrap text-muted-foreground">
                {activeBucket.label}
              </p>
              <p className="mt-1 text-sm font-semibold whitespace-nowrap tabular-nums">
                {money(activeBucket.total)}
              </p>
              <p className="text-xs whitespace-nowrap text-muted-foreground">
                {ordersLabel(activeBucket.orders)}
              </p>
              {activeBucket.delivered > 0 &&
              activeBucket.delivered < activeBucket.total ? (
                <ul className="mt-1.5 border-t border-[var(--report-rule)] pt-1.5">
                  {PARTS.map((part) => (
                    <li
                      className="flex items-center gap-2 text-xs whitespace-nowrap text-muted-foreground"
                      key={part.key}
                    >
                      <span className="earnings-key" data-part={part.key} />
                      <span className="tabular-nums">
                        {money(amountOf(activeBucket, part.key))}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </div>

        <div aria-hidden className="report-activity-dates">
          <span>{shortDate(buckets[0]!.day)}</span>
          {buckets.length > 8 ? (
            <span>{shortDate(buckets[Math.floor(last / 2)]!.day)}</span>
          ) : null}
          <span>{isWeekly ? "This week" : "Today"}</span>
        </div>
      </div>
    </figure>
  )
}
