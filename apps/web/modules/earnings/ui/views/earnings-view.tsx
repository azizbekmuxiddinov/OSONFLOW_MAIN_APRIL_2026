"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useMutation, useQuery } from "convex/react"
import { ChartColumnBigIcon, ShareIcon, TableIcon } from "lucide-react"

import { api } from "@workspace/backend/_generated/api"
import { dayOf } from "@workspace/backend/lib/bookingTimes"
import { Button } from "@workspace/ui/components/button"

import { ConsolePage } from "@/modules/dashboard/ui/components/console"
import {
  PageBar,
  ReportFilter,
  ReportSection,
} from "@/modules/dashboard/ui/components/report"
import { SkeletonRows } from "@/modules/dashboard/ui/components/report-skeleton"
import { useMoney } from "@/modules/shop/lib/money"
import "@/modules/dashboard/ui/styles/report.css"
import "@/modules/shop/ui/styles/shop.css"

import { EarningsChart } from "../components/earnings-chart"
import { PlanScale } from "../components/plan-scale"
import { ShareSheet } from "../components/share-sheet"
import { Story, type Report } from "../components/story"
import "../styles/earnings.css"

const PERIODS = [
  { days: 1, label: "Today" },
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
]

const HOW_COUNTED = [
  "Only orders customers placed through Osonflow count: in a chat, by voice call, in a workflow, on your shop page or in your shop inside Telegram. Sales you made yourself are not here.",
  "The sum is what the customer pays, with delivery and after any discount. For single products it is price times amount, without delivery and discounts.",
  "An order belongs to the day it was placed, Tashkent time. A cancelled order is taken out, and comes back if you restore it.",
  "Customers pay in cash on delivery, so “Delivered” means paid. “On the way” is every order you have not marked as delivered yet.",
  "People who had bought before are recognised by their phone number.",
]

const summaryOf = (orders: number, days: number) => {
  if (days === 1) {
    return orders === 1 ? "1 order today" : `${orders} orders today`
  }

  return orders === 1
    ? `1 order in the last ${days} days`
    : `${orders} orders in the last ${days} days`
}

const Compared = ({
  total,
  previous,
  days,
}: {
  total: number
  previous: number
  days: number
}) => {
  const money = useMoney()
  const change = total - previous

  return (
    <p className="mt-1 text-[0.9375rem] leading-relaxed text-muted-foreground">
      {Math.abs(change) < previous * 0.02
        ? `About the same as in the ${days} days before.`
        : change > 0
          ? `${money(change)} more than in the ${days} days before.`
          : `${money(-change)} less than in the ${days} days before.`}
    </p>
  )
}

const EarningsEmpty = () => (
  <section className="report-panel px-6 py-9 sm:px-10 sm:py-12">
    <h2 className="max-w-[28ch] text-[1.75rem] leading-[1.12] font-bold tracking-[-0.035em] text-balance">
      See what your assistant brings in
    </h2>
    <p className="mt-3 max-w-[52ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
      When a customer orders through Osonflow, the so&apos;m shows up here: how
      much, from where, and what people buy. For example:
    </p>
    <div className="shop-example mt-6 w-full">
      <p data-from="customer">
        Do you still have the winter jacket? I want one
      </p>
      <p data-from="assistant">
        Yes. With delivery it comes to 915 000 so&apos;m. Shall I place the
        order?
      </p>
      <p data-from="customer">Yes please</p>
    </div>
    <p className="mt-6 max-w-[52ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
      To start selling, add your products and switch on orders.
    </p>
    <Button asChild className="mt-5" size="lg">
      <Link href="/products">Open products</Link>
    </Button>
  </section>
)

const Loading = ({ isCounting }: { isCounting: boolean }) => (
  <section className="report-panel p-5 sm:p-6">
    {isCounting ? (
      <p className="mb-5 text-[0.9375rem] text-muted-foreground" role="status">
        Counting the orders you already have. The page fills in by itself.
      </p>
    ) : null}
    <SkeletonRows avatar={false} count={5} trailing={1} />
  </section>
)

const Money = ({
  report,
  days,
  isPro,
}: {
  report: Report
  days: number
  isPro: boolean
}) => {
  const money = useMoney()

  return (
    <div className="earnings-sum">
      <p className="earnings-figure">{money(report.total)}</p>
      <p className="mt-4 text-[1.1875rem] leading-snug font-semibold tracking-[-0.02em]">
        {summaryOf(report.orders, days)}
      </p>
      {report.previousTotal !== null ? (
        <Compared
          days={days}
          previous={report.previousTotal}
          total={report.total}
        />
      ) : null}
      <div className="mt-8">
        <PlanScale
          delivered={report.delivered.total}
          isPro={isPro}
          key={report.somPerDollar}
          months={days === 90 ? 3 : 1}
          rate={report.somPerDollar}
          total={report.total}
        />
      </div>
    </div>
  )
}

const ByDay = ({ report }: { report: Report }) => {
  const [view, setView] = useState<"chart" | "table">("chart")

  return (
    <ReportSection
      actions={
        <Button
          onClick={() => setView(view === "chart" ? "table" : "chart")}
          size="sm"
          variant="ghost"
        >
          {view === "chart" ? (
            <TableIcon data-icon="inline-start" />
          ) : (
            <ChartColumnBigIcon data-icon="inline-start" />
          )}
          {view === "chart" ? "Table" : "Chart"}
        </Button>
      }
      title="Day by day"
    >
      <EarningsChart daily={report.daily} view={view} />
    </ReportSection>
  )
}

export const EarningsView = () => {
  const [today] = useState(() => dayOf(Date.now()))
  const [days, setDays] = useState(30)
  const [isSharing, setIsSharing] = useState(false)
  const latest = useQuery(api.private.earnings.getReport, { days, today })
  const [previous, setPrevious] = useState<{ report: Report; days: number }>()
  const subscription = useQuery(api.private.subscriptions.getCurrent)
  const begin = useMutation(api.private.earnings.begin)
  const needsCount = latest ? latest.hasOrders && !latest.isReady : false

  // Changing the period keeps the old figures up until the new ones arrive.
  if (latest && previous?.report !== latest) {
    setPrevious({ report: latest, days })
  }

  useEffect(() => {
    if (needsCount) {
      void begin({})
    }
  }, [begin, needsCount])

  const shown = latest ? { report: latest, days } : previous
  const report = shown?.report

  return (
    <ConsolePage width="narrow">
      <div className="report earnings flex flex-col gap-4">
        <PageBar
          actions={
            report?.isReady && report.hasOrders ? (
              <Button onClick={() => setIsSharing(true)} variant="secondary">
                <ShareIcon data-icon="inline-start" />
                Share this month
              </Button>
            ) : null
          }
          hint="Orders your customers placed through Osonflow, and what they came to."
          title="Earnings"
        />

        {!shown || !report || subscription === undefined ? (
          <Loading isCounting={false} />
        ) : !report.hasOrders ? (
          <EarningsEmpty />
        ) : !report.isReady ? (
          <Loading isCounting />
        ) : (
          <>
            <section
              aria-busy={!latest}
              className="report-panel overflow-hidden"
            >
              <div
                aria-label="Period"
                className="report-filters mb-0! border-b border-[var(--report-rule)] px-5 pt-3 sm:px-6"
                role="group"
              >
                {PERIODS.map((period) => (
                  <ReportFilter
                    active={period.days === days}
                    key={period.days}
                    onClick={() => setDays(period.days)}
                  >
                    {period.label}
                  </ReportFilter>
                ))}
              </div>
              <div className="px-5 pt-7 pb-7 sm:px-6 sm:pt-9">
                {report.orders > 0 ? (
                  <Money
                    days={shown.days}
                    isPro={subscription.isPro}
                    report={report}
                  />
                ) : (
                  <p className="text-[1.1875rem] leading-snug font-semibold tracking-[-0.02em]">
                    {shown.days === 1
                      ? "No orders yet today"
                      : `No orders in the last ${shown.days} days`}
                  </p>
                )}
              </div>
            </section>

            {report.orders > 0 ? (
              <>
                {shown.days > 1 ? <ByDay report={report} /> : null}
                <Story report={report} />
              </>
            ) : null}

            <details className="earnings-how px-5 py-2 text-sm sm:px-6">
              <summary className="font-medium">How is this counted?</summary>
              <ul className="mt-3 flex max-w-[64ch] flex-col gap-2.5 leading-relaxed text-muted-foreground">
                {HOW_COUNTED.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </details>
          </>
        )}
      </div>

      {isSharing ? (
        <ShareSheet onClose={() => setIsSharing(false)} today={today} />
      ) : null}
    </ConsolePage>
  )
}
