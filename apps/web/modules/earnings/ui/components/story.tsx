"use client"

import Link from "next/link"
import type { FunctionReturnType } from "convex/server"

import type { api } from "@workspace/backend/_generated/api"

import { useMoney } from "@/modules/shop/lib/money"
import { ProductPhoto } from "@/modules/shop/ui/components/shop-parts"

/** How the money was earned, told from the top: one thing after another. */

export type Report = FunctionReturnType<typeof api.private.earnings.getReport>
type Source = Report["places"][number]["source"]
type Channel = Report["places"][number]["channel"]
type Reason = Report["brought"][number]["by"]

/** With fewer orders than this, "the most" says nothing. */
const ENOUGH_TO_RANK = 3

const SOURCES: Record<Source, { label: string; headline: string }> = {
  chat: { label: "In chats", headline: "Customers ordered the most in chats" },
  voice: {
    label: "By voice call",
    headline: "Customers ordered the most by voice call",
  },
  workflow: {
    label: "In a workflow",
    headline: "Customers ordered the most in your workflow",
  },
  shop_page: {
    label: "On your shop page",
    headline: "Customers ordered the most on your shop page",
  },
  telegram_app: {
    label: "In your shop inside Telegram",
    headline: "Customers ordered the most in your shop inside Telegram",
  },
}

const CHANNELS: Record<Channel, string> = {
  widget: "Website chat",
  telegram: "Telegram",
  instagram: "Instagram",
  whatsapp: "WhatsApp",
}

const REASONS: Record<Reason, string> = {
  unfinished: "Reminder about an unfinished order",
  back_in_stock: "News that a product is back",
  win_back: "Message to a customer who went quiet",
  offer: "Offer on your website",
  comment: "Reply to an Instagram comment",
  broadcast: "Your broadcast",
  channel: "Post in your Telegram channel",
}

const ordersLabel = (orders: number) =>
  orders === 1 ? "1 order" : `${orders} orders`

const sum = (rows: { orders: number; total: number }[]) => ({
  orders: rows.reduce((total, row) => total + row.orders, 0),
  total: rows.reduce((total, row) => total + row.total, 0),
})

const Chapter = ({
  title,
  lede,
  children,
}: {
  title: string
  lede?: React.ReactNode
  children: React.ReactNode
}) => (
  <section className="earnings-chapter">
    <h2>{title}</h2>
    {lede ? (
      <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-muted-foreground">
        {lede}
      </p>
    ) : null}
    <div className="mt-6">{children}</div>
  </section>
)

const Row = ({
  label,
  orders,
  total,
  max,
  children,
}: {
  label: string
  orders: number
  total: number
  max: number
  children?: React.ReactNode
}) => {
  const money = useMoney()

  return (
    <li>
      <div className="flex items-baseline justify-between gap-4">
        <span className="min-w-0 text-[0.9375rem] font-medium">{label}</span>
        <span className="shrink-0 text-[0.9375rem] font-semibold tabular-nums">
          {money(total)}
        </span>
      </div>
      <div aria-hidden className="earnings-track mt-2">
        <span
          data-part="paid"
          style={{ width: `${(total / Math.max(1, max)) * 100}%` }}
        />
      </div>
      <p className="mt-1.5 flex flex-wrap gap-x-3 text-[0.8125rem] text-muted-foreground tabular-nums">
        <span>{ordersLabel(orders)}</span>
        {children}
      </p>
    </li>
  )
}

const Places = ({ report }: { report: Report }) => {
  const rows = (Object.keys(SOURCES) as Source[])
    .map((source) => {
      const places = report.places.filter((place) => place.source === source)
      return { source, places, ...sum(places) }
    })
    .filter((row) => row.orders > 0)
    .sort((left, right) => right.total - left.total)
  const first = rows[0]

  if (!first) {
    return null
  }

  return (
    <Chapter
      title={
        report.orders >= ENOUGH_TO_RANK && rows.length > 1
          ? SOURCES[first.source].headline
          : "Where customers ordered"
      }
    >
      <ul className="flex flex-col gap-5">
        {rows.map((row) => (
          <Row
            key={row.source}
            label={SOURCES[row.source].label}
            max={first.total}
            orders={row.orders}
            total={row.total}
          >
            {row.source === "chat"
              ? [...row.places]
                  .sort((left, right) => right.orders - left.orders)
                  .map((place) => (
                    <span key={place.channel}>
                      <span>{CHANNELS[place.channel]}</span>{" "}
                      <span>{place.orders}</span>
                    </span>
                  ))
              : null}
          </Row>
        ))}
      </ul>
    </Chapter>
  )
}

const Brought = ({ report }: { report: Report }) => {
  const { orders } = sum(report.brought)

  if (orders === 0) {
    return null
  }

  return (
    <Chapter
      lede="These customers got a message or an offer from Osonflow shortly before they ordered. Some of them might have ordered anyway."
      title={
        orders === 1
          ? "1 order followed something Osonflow sent"
          : `${orders} orders followed something Osonflow sent`
      }
    >
      <ul className="flex flex-col gap-5">
        {report.brought.map((row) => (
          <Row
            key={row.by}
            label={REASONS[row.by]}
            max={report.brought[0]!.total}
            orders={row.orders}
            total={row.total}
          />
        ))}
      </ul>
    </Chapter>
  )
}

const CLOCK_MARKS = ["00:00", "06:00", "12:00", "18:00", "24:00"]

const Closed = ({ report }: { report: Report }) => {
  const money = useMoney()
  const { orders, total, byHour } = report.outsideHours

  if (orders === 0) {
    return null
  }

  const tallest = Math.max(...byHour.map((hour) => hour.working + hour.outside))

  return (
    <Chapter
      lede={
        report.hoursFrom === "bookings" ? (
          <>
            <span>Counted by your opening hours in Bookings.</span>{" "}
            <Link
              className="text-foreground underline underline-offset-4"
              href="/booking-setup"
            >
              See your hours
            </Link>
          </>
        ) : (
          <>
            <span>
              Counted from 20:00 to 09:00, because your opening hours are not
              set.
            </span>{" "}
            <Link
              className="text-foreground underline underline-offset-4"
              href="/booking-setup"
            >
              Set your hours
            </Link>
          </>
        )
      }
      title={
        orders === 1
          ? `1 order for ${money(total)} came while you were closed`
          : `${orders} orders for ${money(total)} came while you were closed`
      }
    >
      <div
        aria-label="Orders by hour of the day"
        className="earnings-clock"
        role="img"
      >
        {byHour.map((hour, index) => {
          const count = hour.working + hour.outside

          return (
            <span
              key={index}
              title={
                count
                  ? `${String(index).padStart(2, "0")}:00 · ${count}`
                  : undefined
              }
            >
              {(["working", "outside"] as const).map((part) =>
                hour[part] ? (
                  <span
                    data-part={part}
                    key={part}
                    style={{ height: `${(hour[part] / tallest) * 94}%` }}
                  />
                ) : null
              )}
            </span>
          )
        })}
      </div>
      <div
        aria-hidden
        className="mt-1.5 flex justify-between text-[0.6875rem] text-muted-foreground tabular-nums"
        translate="no"
      >
        {CLOCK_MARKS.map((mark) => (
          <span key={mark}>{mark}</span>
        ))}
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <span className="earnings-key" data-part="outside" />
          While you were closed
        </li>
        <li className="flex items-center gap-1.5">
          <span className="earnings-key" data-part="working" />
          While you were open
        </li>
      </ul>
    </Chapter>
  )
}

const Products = ({ report }: { report: Report }) => {
  const money = useMoney()

  return (
    <Chapter title="What sells best">
      <ul className="flex flex-col gap-4">
        {report.products.map((product) => (
          <li className="flex items-center gap-3.5" key={product.productId}>
            <ProductPhoto url={product.imageUrl} />
            <span className="min-w-0 flex-1">
              <span
                className="block truncate text-[0.9375rem] font-medium"
                translate="no"
              >
                {product.name}
              </span>
              <span className="flex flex-wrap gap-x-3 text-[0.8125rem] text-muted-foreground">
                <span>{`${product.quantity} sold`}</span>
                {product.isSoldOut ? (
                  <span className="font-medium text-foreground">
                    Sold out now
                  </span>
                ) : null}
              </span>
            </span>
            <span className="shrink-0 text-[0.9375rem] font-semibold tabular-nums">
              {money(product.total)}
            </span>
          </li>
        ))}
      </ul>
      {report.wanted.length ? (
        <>
          <h3 className="mt-8 text-[0.9375rem] font-semibold">
            Asked for, but sold out
          </h3>
          <ul className="mt-3 flex flex-col gap-2.5">
            {report.wanted.map((product) => (
              <li
                className="flex items-baseline justify-between gap-4 text-[0.9375rem]"
                key={product.productId}
              >
                <span className="min-w-0 truncate" translate="no">
                  {product.name}
                </span>
                <span className="shrink-0 text-[0.8125rem] text-muted-foreground tabular-nums">
                  {product.people === 1
                    ? "1 person asked"
                    : `${product.people} people asked`}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </Chapter>
  )
}

const Returning = ({ report }: { report: Report }) => {
  const { orders, total } = report.repeat

  if (orders === 0 || report.orders < ENOUGH_TO_RANK) {
    return null
  }

  return (
    <Chapter
      title={`${orders} of ${report.orders} orders came from people who had bought from you before`}
    >
      <ul className="flex flex-col gap-5">
        <Row
          label="Had bought before"
          max={Math.max(total, report.total - total)}
          orders={orders}
          total={total}
        />
        {report.orders > orders ? (
          <Row
            label="Bought for the first time"
            max={Math.max(total, report.total - total)}
            orders={report.orders - orders}
            total={report.total - total}
          />
        ) : null}
      </ul>
    </Chapter>
  )
}

export const Story = ({ report }: { report: Report }) => (
  <div className="report-panel">
    <Places report={report} />
    <Brought report={report} />
    <Closed report={report} />
    <Products report={report} />
    <Returning report={report} />
  </div>
)
