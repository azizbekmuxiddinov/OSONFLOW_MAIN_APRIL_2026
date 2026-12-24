"use client"

import { useState } from "react"
import Link from "next/link"
import { useConvex, useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { formatDistanceToNow } from "date-fns"
import {
  ArrowUpRightIcon,
  CalendarIcon,
  ChartColumnBigIcon,
  ChevronDownIcon,
  CircleCheckIcon,
  DownloadIcon,
  HourglassIcon,
  InboxIcon,
  LightbulbIcon,
  MessagesSquareIcon,
  SparklesIcon,
  TableIcon,
  TimerIcon,
  UsersIcon,
  MessageSquareIcon,
  MicIcon,
} from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { useLanguage } from "@/lib/i18n/language-provider"
import type { Doc } from "@workspace/backend/_generated/dataModel"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import {
  formatCsvTimestamp,
  stringifyCsvRows,
  type CsvValue,
} from "../lib/conversation-export"
import { ActivityChart } from "../components/activity-chart"
import { ConsolePage } from "../components/console"
import { AnalyticsSkeleton } from "../components/report-skeleton"
import {
  Delta,
  FigureStrip,
  ReportIntro,
  PageBar,
  ReportQuiet,
  ReportSection,
  StripFigure,
} from "../components/report"
import { intentLabel } from "@/modules/dashboard/ui/lib/intent-labels"
import { RatingsReport } from "@/modules/ratings/ui/components/ratings-report"
import "../styles/report.css"

const ANALYTICS_EXPORT_LIMIT = 5000

type ConversationInsight = Doc<"conversationInsights">

const formatDuration = (ms: number | null) => {
  if (ms === null) {
    return "—"
  }

  const minutes = Math.max(1, Math.round(ms / 60_000))

  if (minutes < 60) {
    return `${minutes}m`
  }

  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60

  return rest ? `${hours}h ${rest}m` : `${hours}h`
}

const formatIntent = intentLabel

const insightToCsvRow = (insight: ConversationInsight) => [
  insight._id,
  insight.channel,
  insight.status,
  formatIntent(insight.intent),
  insight.sentiment,
  insight.urgency,
  insight.language,
  insight.summary,
  insight.isUnanswered,
  insight.unansweredQuestion,
  insight.wasResolved,
  insight.wasEscalated,
  insight.resolutionSource,
  insight.firstHumanResponseMs,
  insight.humanSavedMinutes,
  insight.conversationId,
  insight.aiVoiceConversationId,
  insight.contactSessionId,
  formatCsvTimestamp(insight.lastAnalyzedAt),
  formatCsvTimestamp(insight.updatedAt),
]

type Overview = FunctionReturnType<typeof api.private.analytics.getOverview>

type Outcome = "resolved" | "handed" | "open"

const OUTCOME_LABEL: Record<Outcome, string> = {
  resolved: "Resolved by the assistant",
  handed: "Handed to your team",
  open: "Still open",
}

const percentOf = (part: number, whole: number) =>
  whole > 0 ? Math.round((part / whole) * 100) : 0

/**
 * Splits the window into three exclusive outcomes. The overview's flags can
 * overlap (a conversation can be escalated and later resolved), so resolution
 * wins, then hand-off, and whatever is left is still open.
 */
const getOutcomes = (overview: Overview) => {
  const total = overview.totalConversations
  // Counted per conversation on the server; the arithmetic below is only the
  // fallback for a backend that has not been updated yet.
  const exact = overview.outcomeCounts as Overview["outcomeCounts"] | undefined
  if (exact) {
    return { total, counts: exact }
  }

  const resolved = Math.min(overview.resolved, total)
  const handed = Math.min(overview.escalated, total - resolved)
  const open = Math.max(0, total - resolved - handed)

  return { total, counts: { resolved, handed, open } }
}

/* ── hero ───────────────────────────────────────────────────────────────── */

/**
 * A 10×10 waffle: each square is 1% of analysed conversations. Squares are
 * allocated by largest remainder so the three groups always sum to 100.
 */
const OutcomeWaffle = ({
  counts,
  total,
}: {
  counts: Record<Outcome, number>
  total: number
}) => {
  const [focus, setFocus] = useState<Outcome | null>(null)
  const order: Outcome[] = ["resolved", "handed", "open"]

  const raw = order.map((key) => (total ? (counts[key] / total) * 100 : 0))
  const cells = raw.map(Math.floor)
  let remaining = total ? 100 - cells.reduce((sum, value) => sum + value, 0) : 0
  raw
    .map((value, index) => ({ index, rest: value - Math.floor(value) }))
    .sort((a, b) => b.rest - a.rest)
    .forEach(({ index }) => {
      if (remaining > 0) {
        cells[index] = (cells[index] ?? 0) + 1
        remaining -= 1
      }
    })

  const squares: (Outcome | null)[] = order.flatMap((key, index) =>
    Array.from({ length: cells[index] ?? 0 }, () => key)
  )
  while (squares.length < 100) squares.push(null)

  const summary = total
    ? order
        .map((key) => `${OUTCOME_LABEL[key]}: ${counts[key]}`)
        .join(", ")
    : "No conversations analysed yet"

  return (
    <figure className="flex w-full flex-col gap-4 sm:flex-row sm:items-center">
      <div
        aria-label={summary}
        className="report-waffle shrink-0"
        data-focus={focus ?? undefined}
        role="img"
      >
        {squares.map((outcome, index) => (
          <span
            className="report-cell"
            data-outcome={outcome ?? undefined}
            key={index}
            style={{ "--i": index } as React.CSSProperties}
          />
        ))}
      </div>

      <figcaption className="min-w-0 flex-1">
        <ul
          className="report-legend flex flex-col gap-0.5"
          data-focus={focus ?? undefined}
        >
          {order.map((key) => (
            <li key={key}>
              <button
                className="report-legend-item flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-foreground/5 focus-visible:bg-foreground/5 focus-visible:outline-none"
                data-active={focus === key ? "" : undefined}
                onBlur={() => setFocus(null)}
                onFocus={() => setFocus(key)}
                onMouseEnter={() => setFocus(key)}
                onMouseLeave={() => setFocus(null)}
                type="button"
              >
                <span className="report-swatch" data-outcome={key} />
                <span className="min-w-0 flex-1 text-sm leading-tight text-foreground">
                  {OUTCOME_LABEL[key]}
                </span>
                <span className="console-numeral text-sm">{counts[key]}</span>
                <span className="w-9 text-right text-xs tabular-nums text-muted-foreground">
                  {percentOf(counts[key], total)}%
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-2 px-2 text-[0.7rem] text-muted-foreground">
          <span>Each square is 1% of conversations</span>{" "}
          <span className="tabular-nums">({total})</span>
        </p>
      </figcaption>
    </figure>
  )
}

/* ── sections ───────────────────────────────────────────────────────────── */

const IntentRanking = ({ overview }: { overview: Overview }) => {
  const max = Math.max(1, ...overview.topIntents.map((intent) => intent.count))

  if (!overview.topIntents.length) {
    return (
      <ReportQuiet icon={MessagesSquareIcon}>
        Intents are classified automatically once conversations start coming
        in.
      </ReportQuiet>
    )
  }

  return (
    <ol className="report-rows flex flex-col">
      {overview.topIntents.map((intent, index) => (
        <li
          className="report-row grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1.5 py-2"
          key={intent.label}
        >
          <span className="truncate text-sm text-foreground">
            {formatIntent(intent.label)}
          </span>
          <span className="flex items-baseline gap-2">
            <span className="console-numeral text-sm">{intent.count}</span>
            <span className="w-9 text-right text-xs tabular-nums text-muted-foreground">
              {percentOf(intent.count, overview.totalConversations)}%
            </span>
          </span>
          <div className="report-bar-track col-span-2">
            <div
              className="report-bar"
              style={
                {
                  width: `${Math.max(2, (intent.count / max) * 100)}%`,
                  "--i": index,
                } as React.CSSProperties
              }
            />
          </div>
        </li>
      ))}
    </ol>
  )
}

const KnowledgeGaps = ({ overview }: { overview: Overview }) => {
  if (!overview.unansweredQuestions.length) {
    return (
      <ReportQuiet icon={LightbulbIcon}>
        Nothing went unanswered in this window. The knowledge base covered
        every question.
      </ReportQuiet>
    )
  }

  return (
    <div>
      <ol className="border-t border-[var(--report-rule)]">
        {overview.unansweredQuestions.map((question) => (
          <li
            className="report-gap grid grid-cols-[3rem_minmax(0,1fr)] gap-3 py-3"
            key={question.question}
          >
            <div className="flex flex-col items-start gap-1.5">
              <span className="report-gap-count">{question.count}×</span>
              <span className="text-[0.7rem] text-muted-foreground">asked</span>
            </div>
            <div className="min-w-0">
              <p className="report-gap-quote">“{question.question}”</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {formatIntent(question.intent)}
              </p>
            </div>
          </li>
        ))}
      </ol>
      <Button asChild className="mt-4" size="sm" variant="outline">
        <Link href="/teach">
          Answer these questions
          <ArrowUpRightIcon data-icon="inline-end" />
        </Link>
      </Button>
    </div>
  )
}

const ChannelSplit = ({ overview }: { overview: Overview }) => (
  <div className="flex flex-col gap-5">
    {overview.channelMetrics.map((metric) => {
      const Icon = metric.channel === "voice" ? MicIcon : MessageSquareIcon
      const resolved = Math.min(metric.resolved, metric.total)
      const handed = Math.min(metric.escalated, metric.total - resolved)
      const open = Math.max(0, metric.total - resolved - handed)
      const segments = (
        [
          ["resolved", resolved],
          ["handed", handed],
          ["open", open],
        ] as const
      ).filter(([, count]) => count > 0)

      return (
        <div key={metric.channel}>
          <div className="flex items-baseline justify-between gap-4">
            <p className="flex items-center gap-2 text-[0.95rem] font-medium text-foreground">
              <Icon aria-hidden className="size-4 text-muted-foreground" />
              {metric.channel === "voice" ? "Voice calls" : "Website chat"}
            </p>
            <p className="text-sm text-muted-foreground">
              <span className="console-numeral text-foreground">
                {metric.resolutionRate}%
              </span>{" "}
              {`resolved · ${metric.total} total`}
            </p>
          </div>

          {metric.total ? (
            <>
              <div
                aria-label={segments
                  .map(([key, count]) => `${OUTCOME_LABEL[key]}: ${count}`)
                  .join(", ")}
                className="report-stack mt-3"
                role="img"
              >
                {segments.map(([key, count]) => (
                  <span
                    key={key}
                    style={{
                      width: `${(count / metric.total) * 100}%`,
                      background: `var(--outcome-${key})`,
                    }}
                    title={`${OUTCOME_LABEL[key]}: ${count}`}
                  />
                ))}
              </div>
              <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1">
                {segments.map(([key, count]) => (
                  <span
                    className="flex items-center gap-1.5 text-xs text-muted-foreground"
                    key={key}
                  >
                    <span className="report-swatch" data-outcome={key} />
                    {OUTCOME_LABEL[key]}
                    <span className="console-numeral text-foreground">
                      {count}
                    </span>
                  </span>
                ))}
              </div>
            </>
          ) : (
            <>
              <div aria-hidden className="report-stack mt-3" />
              <p className="mt-2 text-xs text-muted-foreground">
                No {metric.channel === "voice" ? "voice calls" : "chats"} in
                this window.
              </p>
            </>
          )}
        </div>
      )
    })}
  </div>
)

/** Sentiment is diverging (two poles, neutral midpoint), so it runs from
 *  the brand blue to pink through a neutral grey. */
const MoodStrip = ({ overview }: { overview: Overview }) => {
  const order = ["positive", "neutral", "negative"] as const
  const counts = Object.fromEntries(
    overview.sentimentMix.map((item) => [item.label, item.count])
  ) as Partial<Record<(typeof order)[number], number>>
  const total = order.reduce((sum, key) => sum + (counts[key] ?? 0), 0)

  if (!total) {
    return null
  }

  const label = { positive: "Happy", neutral: "Neutral", negative: "Frustrated" }

  return (
    <div className="mt-5">
      <p className="console-label">Mood of their messages</p>
      <div
        aria-label={order
          .map((key) => `${label[key]}: ${counts[key] ?? 0}`)
          .join(", ")}
        className="report-stack mt-3"
        role="img"
      >
        {order
          .filter((key) => counts[key])
          .map((key) => (
            <span
              key={key}
              style={{
                width: `${((counts[key] ?? 0) / total) * 100}%`,
                background: `var(--mood-${key})`,
              }}
              title={`${label[key]}: ${counts[key]}`}
            />
          ))}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1">
        {order.map((key) => (
          <span
            className="flex items-center gap-1.5 text-xs text-muted-foreground"
            key={key}
          >
            <span
              className="report-swatch"
              style={{ background: `var(--mood-${key})` }}
            />
            {label[key]}
            <span className="console-numeral text-foreground">
              {percentOf(counts[key] ?? 0, total)}%
            </span>
          </span>
        ))}
      </div>
    </div>
  )
}

const STATUS_NODE: Record<
  ConversationInsight["status"],
  { label: string; color: string; filled: boolean }
> = {
  resolved: {
    label: "Resolved",
    color: "var(--outcome-resolved)",
    filled: true,
  },
  escalated: {
    label: "Handed to team",
    color: "var(--outcome-handed)",
    filled: true,
  },
  unresolved: {
    label: "Still open",
    color: "var(--outcome-open)",
    filled: true,
  },
}

const SignalTimeline = ({ overview }: { overview: Overview }) => {
  if (!overview.recentInsights.length) {
    return (
      <ReportQuiet icon={InboxIcon}>
        Summaries appear here after new chat or voice conversations are
        analysed.
      </ReportQuiet>
    )
  }

  return (
    <ol className="grid gap-x-8 gap-y-4 xl:grid-cols-2">
      {overview.recentInsights.map((insight) => {
        const node = STATUS_NODE[insight.status]

        return (
          <li
            className="grid grid-cols-[0.625rem_minmax(0,1fr)] gap-4"
            key={insight._id}
          >
            <span
              className="report-node mt-1.5"
              data-filled={node.filled ? "" : undefined}
              style={{ color: node.color }}
            />
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">
                  {node.label}
                </span>
                <span aria-hidden>·</span>
                <span>{formatIntent(insight.intent)}</span>
                <span aria-hidden>·</span>
                <span className="capitalize">{insight.channel}</span>
                <span aria-hidden>·</span>
                <time dateTime={new Date(insight.updatedAt).toISOString()}>
                  {formatDistanceToNow(insight.updatedAt, { addSuffix: true })}
                </time>
              </p>
              <p className="mt-1 text-sm leading-snug text-foreground">
                {insight.summary}
              </p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/* ── page ───────────────────────────────────────────────────────────────── */

const WINDOW_OPTIONS = [7, 30, 90] as const

/** What the report covers, shown before there is anything to report. */
const WHAT_ANALYTICS_SHOWS = [
  {
    icon: CircleCheckIcon,
    title: "What got resolved",
    body: "How many conversations your assistant solved on its own, and how much of your team's time that saved.",
  },
  {
    icon: UsersIcon,
    title: "What was handed over",
    body: "When a customer needed a person, and how long they waited for the first reply.",
  },
  {
    icon: LightbulbIcon,
    title: "What it still needs to learn",
    body: "The questions it couldn't answer, so you can add the answer once.",
  },
] as const

const WINDOW_LABELS: Record<number, string> = {
  7: "Last 7 days",
  30: "Last 30 days",
  90: "Last 90 days",
}

/** Minutes ahead of UTC on this device, so a "day" is the viewer's day. */
const utcOffsetMinutes = () => -new Date().getTimezoneOffset()

export const AnalyticsView = () => {
  const { t } = useLanguage()
  const [isExporting, setIsExporting] = useState(false)
  const convex = useConvex()
  const [windowDays, setWindowDays] = useState<number>(30)
  const [activityView, setActivityView] = useState<"chart" | "table">("chart")
  const [utcOffset] = useState(utcOffsetMinutes)
  const latestOverview = useQuery(api.private.analytics.getOverview, {
    windowDays,
    utcOffsetMinutes: utcOffset,
  })
  // Keep the last numbers on screen while a new range loads, instead of
  // blanking the whole report back to its skeleton.
  const [shownOverview, setShownOverview] = useState(latestOverview)
  if (latestOverview !== undefined && latestOverview !== shownOverview) {
    setShownOverview(latestOverview)
  }
  const overview = latestOverview ?? shownOverview
  const isChangingRange = latestOverview === undefined

  if (overview === undefined) {
    return <AnalyticsSkeleton />
  }

  const { total, counts } = getOutcomes(overview)
  const humanSavedHours = Math.floor(overview.humanSavedMinutes / 60)
  const humanSavedRemainder = overview.humanSavedMinutes % 60
  // Past ten hours the minutes are noise, and they do not fit the column.
  const savedTimeLabel = humanSavedHours
    ? humanSavedHours >= 10 || !humanSavedRemainder
      ? `${humanSavedHours}h`
      : `${humanSavedHours}h ${humanSavedRemainder}m`
    : `${overview.humanSavedMinutes}m`
  const answerRate = total ? 100 - overview.unansweredRate : 0

  // The period before this one. Rates only mean something when it had
  // conversations, and nothing is compared when the scan could not reach it.
  const earlier = overview.previous as Overview["previous"] | undefined
  const previous = earlier?.isComplete ? earlier : undefined
  const previousRates =
    previous && previous.totalConversations > 0 && total > 0
      ? previous
      : undefined
  const earlierPeriod = `the ${overview.windowDays} days before`
  const daily = (overview.daily as Overview["daily"] | undefined) ?? []

  const handleDownloadCsv = async () => {
    setIsExporting(true)

    try {
      const exportInsights = await convex.query(
        api.private.analytics.getInsightsForExport,
        {
          windowDays: overview.windowDays,
          limit: ANALYTICS_EXPORT_LIMIT,
        }
      )

      const rows: CsvValue[][] = [
        ["AI performance analytics"],
        ["Window Days", overview.windowDays],
        ["Exported At", new Date().toISOString()],
        [],
        ["Summary"],
        ["Metric", "Value"],
        ["Total Analyzed Conversations", overview.totalConversations],
        ["Resolved", overview.resolved],
        ["Escalated", overview.escalated],
        ["Unanswered", overview.unanswered],
        ["AI Resolution Rate", `${overview.resolutionRate}%`],
        ["Escalation Rate", `${overview.escalationRate}%`],
        ["Unanswered Rate", `${overview.unansweredRate}%`],
        [
          "Average Human Response",
          formatDuration(overview.averageHumanResponseMs),
        ],
        ["Average Human Response Ms", overview.averageHumanResponseMs],
        ["Human Time Saved Minutes", overview.humanSavedMinutes],
        [],
        ["Top Intents"],
        ["Intent", "Count"],
        ...overview.topIntents.map((intent) => [
          formatIntent(intent.label),
          intent.count,
        ]),
        [],
        ["Most Common Unanswered Questions"],
        ["Question", "Intent", "Count"],
        ...overview.unansweredQuestions.map((question) => [
          question.question,
          formatIntent(question.intent),
          question.count,
        ]),
        [],
        ["Voice vs Chat Resolution"],
        ["Channel", "Total", "Resolved", "Escalated", "Resolution Rate"],
        ...overview.channelMetrics.map((metric) => [
          metric.channel,
          metric.total,
          metric.resolved,
          metric.escalated,
          `${metric.resolutionRate}%`,
        ]),
        [],
        ["Recent Intelligence Export"],
        [
          "Insight ID",
          "Channel",
          "Status",
          "Intent",
          "Sentiment",
          "Urgency",
          "Language",
          "Summary",
          "Is Unanswered",
          "Unanswered Question",
          "Was Resolved",
          "Was Escalated",
          "Resolution Source",
          "First Human Response Ms",
          "Human Saved Minutes",
          "Conversation ID",
          "AI Voice Conversation ID",
          "Contact Session ID",
          "Last Analyzed At",
          "Updated At",
        ],
        ...exportInsights.map(insightToCsvRow),
      ]

      const blob = new Blob(["﻿", stringifyCsvRows(rows)], {
        type: "text/csv;charset=utf-8",
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")

      link.href = url
      link.download = `analytics-${new Date().toISOString().slice(0, 10)}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)

      toast.success(`Exported analytics with ${exportInsights.length} insights`)
    } catch {
      toast.error("Failed to export analytics")
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <ConsolePage width="wide">
      <div className="report flex flex-col gap-4">
        <PageBar
          actions={
            total > 0 ? (
              <Button
                disabled={isExporting}
                onClick={handleDownloadCsv}
                size="sm"
                variant="outline"
              >
                <DownloadIcon data-icon="inline-start" />
                {isExporting ? t("Exporting...") : t("Download CSV")}
              </Button>
            ) : null
          }
          hint="How your assistant and team handled conversations: what got resolved, what was handed over, and what it still needs to learn."
          title="Analytics"
        />

        {/* Intercom's report filter row: the range first, then what it covers. */}
        <div className="flex flex-wrap items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="secondary">
                <CalendarIcon data-icon="inline-start" />
                {WINDOW_LABELS[windowDays] ?? `Last ${windowDays} days`}
                <ChevronDownIcon data-icon="inline-end" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-44">
              <DropdownMenuRadioGroup
                onValueChange={(value) => setWindowDays(Number(value))}
                value={String(windowDays)}
              >
                {WINDOW_OPTIONS.map((days) => (
                  <DropdownMenuRadioItem key={days} value={String(days)}>
                    {WINDOW_LABELS[days]}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          {total > 0 ? (
            <span
              className={cn(
                "text-xs text-muted-foreground transition-opacity",
                isChangingRange && "opacity-50"
              )}
            >
              {total}{" "}
              {total === 1 ? "conversation analysed" : "conversations analysed"}
            </span>
          ) : null}
        </div>

        {total > 0 ? (
          <>
            <FigureStrip className="md:grid-cols-3">
              <StripFigure
                delta={
                  <Delta
                    current={total}
                    goodWhen="neutral"
                    hint={
                      previous
                        ? `${previous.totalConversations} in ${earlierPeriod}`
                        : undefined
                    }
                    previous={previous?.totalConversations}
                  />
                }
                icon={MessagesSquareIcon}
                label="Conversations"
                note="Analysed in this window"
                tone="info"
                value={total}
              />
              <StripFigure
                delta={
                  <Delta
                    current={overview.resolutionRate}
                    hint={
                      previousRates
                        ? `${previousRates.resolutionRate}% in ${earlierPeriod}`
                        : undefined
                    }
                    kind="points"
                    previous={previousRates?.resolutionRate}
                  />
                }
                icon={SparklesIcon}
                label="Resolved by the assistant"
                note="Solved without your team"
                tone="positive"
                value={`${percentOf(counts.resolved, total)}%`}
              />
              <StripFigure
                delta={
                  <Delta
                    current={overview.escalationRate}
                    goodWhen="down"
                    hint={
                      previousRates
                        ? `${previousRates.escalationRate}% in ${earlierPeriod}`
                        : undefined
                    }
                    kind="points"
                    previous={previousRates?.escalationRate}
                  />
                }
                icon={UsersIcon}
                label="Handed to a person"
                note="Share of conversations your team took over"
                tone="info"
                value={`${overview.escalationRate}%`}
              />
              <StripFigure
                delta={
                  <Delta
                    current={answerRate}
                    hint={
                      previousRates
                        ? `${100 - previousRates.unansweredRate}% in ${earlierPeriod}`
                        : undefined
                    }
                    kind="points"
                    previous={
                      previousRates ? 100 - previousRates.unansweredRate : undefined
                    }
                  />
                }
                icon={CircleCheckIcon}
                label="Answered fully"
                note="Customers who got a complete answer"
                tone="positive"
                value={`${answerRate}%`}
              />
              <StripFigure
                delta={
                  <Delta
                    current={overview.averageHumanResponseMs}
                    goodWhen="down"
                    hint={
                      previous?.averageHumanResponseMs
                        ? `${formatDuration(previous.averageHumanResponseMs)} in ${earlierPeriod}`
                        : undefined
                    }
                    kind="duration"
                    previous={previous?.averageHumanResponseMs}
                  />
                }
                icon={TimerIcon}
                label="First human reply"
                note="From the customer's first message to your team's reply"
                tone="warning"
                value={formatDuration(overview.averageHumanResponseMs)}
              />
              <StripFigure
                delta={
                  <Delta
                    current={overview.humanSavedMinutes}
                    hint={
                      previous
                        ? `${previous.humanSavedMinutes}m in ${earlierPeriod}`
                        : undefined
                    }
                    kind="duration"
                    previous={previous?.humanSavedMinutes}
                  />
                }
                icon={HourglassIcon}
                label="Time saved"
                note="Support minutes the assistant handled for you"
                tone="accent"
                value={savedTimeLabel}
              />
            </FigureStrip>

            <ReportSection
              actions={
                total > 0 ? (
                  <div
                    aria-label="Show as"
                    className="flex items-center gap-0.5 rounded-lg bg-muted/70 p-0.5"
                    role="group"
                  >
                    {(
                      [
                        { id: "chart", label: "Chart", icon: ChartColumnBigIcon },
                        { id: "table", label: "Table", icon: TableIcon },
                      ] as const
                    ).map((option) => (
                      <button
                        aria-pressed={activityView === option.id}
                        className={cn(
                          "flex h-6 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors",
                          activityView === option.id
                            ? "bg-background text-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                        key={option.id}
                        onClick={() => setActivityView(option.id)}
                        type="button"
                      >
                        <option.icon className="size-3.5" />
                        {option.label}
                      </button>
                    ))}
                  </div>
                ) : null
              }
              className={cn("transition-opacity", isChangingRange && "opacity-60")}
              lede="How many conversations came in, and how each one ended."
              title="Conversations over time"
            >
              <ActivityChart daily={daily} view={activityView} />
            </ReportSection>

            <RatingsReport windowDays={windowDays} />

            <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
              <ReportSection
                lede="How every conversation in this window ended."
                title="Outcomes"
              >
                <OutcomeWaffle counts={counts} total={total} />
              </ReportSection>

              <ReportSection
                lede="The jobs customers came to get done, across chat and voice."
                title="What customers asked for"
              >
                <IntentRanking overview={overview} />
                <MoodStrip overview={overview} />
              </ReportSection>

              <ReportSection
                lede="How each channel ended: solved by the assistant, taken over by your team, or still open."
                title="Chat and voice"
              >
                <ChannelSplit overview={overview} />
              </ReportSection>

              <ReportSection
                className="lg:col-span-1 2xl:col-span-1"
                lede="Questions the assistant couldn't answer. Each one you answer stops the next customer from waiting."
                title="What it still needs to learn"
              >
                <KnowledgeGaps overview={overview} />
              </ReportSection>

              <ReportSection
                className="lg:col-span-2"
                lede="The latest conversations, summarised as they were analysed."
                title="Recent conversations"
              >
                <SignalTimeline overview={overview} />
              </ReportSection>
            </div>
          </>
        ) : (
          <>
            <ReportIntro
              className={cn("transition-opacity", isChangingRange && "opacity-60")}
              items={WHAT_ANALYTICS_SHOWS}
              lede="Nothing came in during this period. Once customers start writing, every conversation is read and summed up here. Try a longer period if you expected to see some."
              title="No conversations to report on yet"
            />
            <RatingsReport hideWhenEmpty windowDays={windowDays} />
          </>
        )}
      </div>
    </ConsolePage>
  )
}
