"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { formatDistanceToNow } from "date-fns"
import { SmileIcon } from "lucide-react"

import { api } from "@workspace/backend/_generated/api"
import { cn } from "@workspace/ui/lib/utils"
import {
  Delta,
  ReportFilter,
  ReportQuiet,
  ReportSection,
} from "@/modules/dashboard/ui/components/report"

import { RATING_LABEL, RatingFace } from "./rating-face"

type Report = FunctionReturnType<typeof api.private.ratings.getReport>
type Summary = Report["all"]

const SCORES = ["good", "okay", "bad"] as const

const MOOD = {
  good: "var(--mood-positive)",
  okay: "var(--mood-neutral)",
  bad: "var(--mood-negative)",
} as const

const answersLabel = (count: number) =>
  count === 1 ? "1 answer" : `${count} answers`

/** The split as one bar. Only drawn when there are enough answers for one. */
const SplitBar = ({ summary }: { summary: Summary }) => (
  <div
    aria-label={SCORES.map(
      (score) => `${RATING_LABEL[score]}: ${summary[score]}`
    ).join(", ")}
    className="report-stack"
    role="img"
  >
    {SCORES.filter((score) => summary[score] > 0).map((score) => (
      <span
        key={score}
        style={{
          width: `${(summary[score] / summary.total) * 100}%`,
          background: MOOD[score],
        }}
        title={`${RATING_LABEL[score]}: ${summary[score]}`}
      />
    ))}
  </div>
)

const WhoRow = ({ label, summary }: { label: string; summary: Summary }) => (
  <li>
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 text-sm">
      <span className="font-medium">{label}</span>
      {summary.goodShare === null ? (
        <span className="text-muted-foreground">
          {summary.total
            ? `${summary.good} good of ${summary.total}`
            : "No answers yet"}
        </span>
      ) : (
        <span className="text-muted-foreground">
          <span className="font-semibold text-foreground tabular-nums">
            {`${summary.goodShare}% good`}
          </span>
          {" · "}
          <span>{answersLabel(summary.total)}</span>
        </span>
      )}
    </div>
    {summary.goodShare === null ? null : (
      <div className="mt-2">
        <SplitBar summary={summary} />
      </div>
    )}
  </li>
)

const Answers = ({
  rows,
  empty,
}: {
  rows: Report["comments"]
  empty: string
}) =>
  rows.length ? (
    <ul className="mt-2">
      {rows.map((row) => (
        <li key={row._id}>
          <Link
            className="rating-row"
            href={`/conversations/${row.conversationId}`}
          >
            <RatingFace className="mt-0.5 size-5" score={row.score} />
            <span className="sr-only">{RATING_LABEL[row.score]}</span>
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate text-sm font-semibold" translate="no">
                  {row.customerName}
                </span>
                <time
                  className="shrink-0 text-xs text-muted-foreground"
                  dateTime={new Date(row.createdAt).toISOString()}
                >
                  {formatDistanceToNow(row.createdAt, { addSuffix: true })}
                </time>
              </span>
              {row.comment ? (
                <span
                  className="mt-0.5 line-clamp-3 text-sm leading-snug break-words"
                  translate="no"
                >
                  {row.comment}
                </span>
              ) : (
                <span className="mt-0.5 block text-sm text-muted-foreground">
                  No comment
                </span>
              )}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  ) : (
    <p className="report-lede mt-4">{empty}</p>
  )

const Section = ({
  report,
  className,
}: {
  report: Report
  className?: string
}) => {
  const sectionRef = useRef<HTMLDivElement>(null)
  // Home links here with the unhappy customers already picked.
  const [startOnBad] = useState(
    () => new URLSearchParams(window.location.search).get("ratings") === "bad"
  )
  const [list, setList] = useState<"comments" | "bad">(
    startOnBad ? "bad" : "comments"
  )
  const { all, previous } = report

  useEffect(() => {
    if (startOnBad) {
      sectionRef.current?.scrollIntoView({ block: "start" })
    }
  }, [startOnBad])

  return (
    <div className={cn("scroll-mt-4", className)} ref={sectionRef}>
      <ReportSection
        lede="What customers answered when their chat ended."
        title="How customers felt"
      >
        {all.total === 0 ? (
          <ReportQuiet icon={SmileIcon}>
            When a chat ends, the customer is asked how it went. Their answers
            will show up here.
          </ReportQuiet>
        ) : (
          <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)]">
            <div className="min-w-0">
              <div className="flex items-end gap-2.5">
                <p className="report-stat-value">
                  {all.goodShare === null ? all.total : `${all.goodShare}%`}
                </p>
                {all.goodShare === null ||
                previous.goodShare === null ? null : (
                  <span className="pb-1">
                    <Delta
                      current={all.goodShare}
                      hint={`${previous.goodShare}% in the ${report.windowDays} days before`}
                      kind="points"
                      previous={previous.goodShare}
                    />
                  </span>
                )}
              </div>
              <p className="mt-3 text-sm font-medium">
                {all.goodShare === null
                  ? "Answers so far"
                  : `Good answers out of ${all.total}`}
              </p>

              {all.goodShare === null ? null : (
                <div className="mt-5">
                  <SplitBar summary={all} />
                </div>
              )}
              <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
                {SCORES.map((score) => (
                  <li className="flex items-center gap-1.5 text-sm" key={score}>
                    <RatingFace score={score} />
                    <span className="text-muted-foreground">
                      {RATING_LABEL[score]}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {all[score]}
                    </span>
                  </li>
                ))}
              </ul>

              <h3 className="mt-8 text-sm font-semibold">Who answered them</h3>
              <ul className="mt-3 space-y-4">
                <WhoRow label="Your assistant" summary={report.assistant} />
                <WhoRow label="Your team" summary={report.team} />
              </ul>
            </div>

            <div className="min-w-0">
              <div
                aria-label="Which answers to show"
                className="report-filters"
                role="group"
              >
                <ReportFilter
                  active={list === "comments"}
                  onClick={() => setList("comments")}
                >
                  Latest comments
                </ReportFilter>
                <ReportFilter
                  active={list === "bad"}
                  count={all.bad}
                  onClick={() => setList("bad")}
                >
                  Went badly
                </ReportFilter>
              </div>
              {list === "comments" ? (
                <Answers
                  empty="Nobody has written a comment in this period."
                  key="comments"
                  rows={report.comments}
                />
              ) : (
                <Answers
                  empty="No chat was rated bad in this period."
                  key="bad"
                  rows={report.bad}
                />
              )}
            </div>
          </div>
        )}
      </ReportSection>
    </div>
  )
}

/** How customers rated their chats, for the range picked on the page. */
export const RatingsReport = ({
  windowDays,
  hideWhenEmpty = false,
  className,
}: {
  windowDays: number
  hideWhenEmpty?: boolean
  className?: string
}) => {
  const latest = useQuery(api.private.ratings.getReport, { windowDays })
  // Keep the last answers on screen while another range loads.
  const [shown, setShown] = useState(latest)
  if (latest !== undefined && latest !== shown) {
    setShown(latest)
  }
  const report = latest ?? shown

  if (!report || (hideWhenEmpty && report.all.total === 0)) {
    return null
  }

  return (
    <Section
      className={cn(
        "transition-opacity",
        latest === undefined && "opacity-60",
        className
      )}
      report={report}
    />
  )
}
