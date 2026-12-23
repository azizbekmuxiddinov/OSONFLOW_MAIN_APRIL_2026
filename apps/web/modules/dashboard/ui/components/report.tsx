import type * as React from "react"
import { ArrowDownIcon, ArrowUpIcon, MinusIcon } from "lucide-react"

import { Hint } from "@workspace/ui/components/hint"
import { cn } from "@workspace/ui/lib/utils"

import { heroForIcon } from "./object-3d"
import { PageObject } from "./page-object"
import { RollingNumber, isRollable } from "./rolling-number"

/**
 * Report primitives — the working layout shared by the data tabs (Analytics,
 * Leads, Customer memory, Knowledge base, Teach, Follow-ups and the setup
 * tabs). Styles live in `styles/report.css`, which the page importing these
 * must also import.
 *
 * Every tab opens the same way: a serif title with one line under it and the
 * page's actions beside it, the key figures standing on the page, then paper
 * panels. Headings sit on their panel, never pinned beside a scrolling column.
 */

type IconType = React.ComponentType<{ className?: string }>

export type ReportTone =
  | "neutral"
  | "accent"
  | "positive"
  | "warning"
  | "critical"
  | "info"

/** The page title, a short description and the page's actions. */
export const PageBar = ({
  title,
  hint,
  meta,
  actions,
  className,
}: {
  title: React.ReactNode
  hint?: React.ReactNode
  /** Status chips shown next to the title. */
  meta?: React.ReactNode
  actions?: React.ReactNode
  className?: string
}) => (
  // The title block keeps a readable width, so on a phone the actions drop
  // under it instead of squeezing it.
  <header className={cn("dash-topbar", className)}>
    <div className="min-w-[min(100%,18rem)] flex-1">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
        <PageObject />
        <h1 className="dash-topbar-title">{title}</h1>
        {meta}
      </div>
      {hint ? <p className="dash-page-lede mt-2">{hint}</p> : null}
    </div>
    {actions ? (
      <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2 pt-1">
        {actions}
      </div>
    ) : null}
  </header>
)

/**
 * The key figures as one ruled strip rather than a row of separate cards, so
 * they read as a single summary; pass `StripFigure`s as children.
 */
export const FigureStrip = ({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) => (
  <section className={cn("report-strip grid grid-cols-2", className)}>
    {children}
  </section>
)

/** Zero, a dash or an empty duration reads as "nothing yet", not as a result. */
const isEmptyFigure = (value: React.ReactNode) =>
  value === 0 ||
  value === "—" ||
  (typeof value === "string" && /^0(%|m| ?min)?$/.test(value.trim()))

/**
 * How a figure moved against the period before it: an arrow for direction, a
 * tone for whether that is good news, and the old value on hover. Renders
 * nothing when there is no earlier period to compare with.
 */
export const Delta = ({
  current,
  previous,
  kind = "count",
  goodWhen = "up",
  hint,
}: {
  current: number | null | undefined
  previous: number | null | undefined
  /** `count` and `duration` compare as a percentage, `points` as a difference. */
  kind?: "count" | "points" | "duration"
  /** Which direction is good news; `neutral` never colours the chip. */
  goodWhen?: "up" | "down" | "neutral"
  /** What the earlier value was, in words. */
  hint?: string
}) => {
  if (
    current === null ||
    current === undefined ||
    previous === null ||
    previous === undefined
  ) {
    return null
  }

  let text: string
  let direction: "up" | "down" | "flat"

  if (kind === "points") {
    const difference = Math.round(current - previous)
    direction = difference > 0 ? "up" : difference < 0 ? "down" : "flat"
    text = difference === 0 ? "Same" : `${Math.abs(difference)} pts`
  } else if (previous === 0) {
    if (current === 0) {
      return null
    }
    direction = "up"
    text = "New"
  } else {
    const change = Math.round(((current - previous) / previous) * 100)
    direction = change > 0 ? "up" : change < 0 ? "down" : "flat"
    text = change === 0 ? "Same" : `${Math.abs(change)}%`
  }

  const tone =
    direction === "flat" || goodWhen === "neutral"
      ? "neutral"
      : direction === goodWhen
        ? "good"
        : "bad"
  const Icon =
    direction === "up" ? ArrowUpIcon : direction === "down" ? ArrowDownIcon : MinusIcon
  const spoken =
    direction === "flat" ? "No change" : direction === "up" ? "Up" : "Down"

  const chip = (
    <span className="report-delta" data-tone={tone}>
      <Icon aria-hidden className="size-3" strokeWidth={2.4} />
      <span className="sr-only">{spoken} </span>
      {text}
    </span>
  )

  return hint ? <Hint text={hint}>{chip}</Hint> : chip
}

/**
 * A figure that is a word ("Website chat") rather than a number. Set at
 * number size it wraps onto two lines and dwarfs the figures beside it.
 */
const isWordFigure = (value: React.ReactNode) =>
  typeof value === "string" && /\p{L}{3,}/u.test(value)

export const StripFigure = ({
  label,
  value,
  note,
  icon: Icon,
  tone = "neutral",
  delta,
  className,
}: {
  label: string
  value: React.ReactNode
  note?: string
  icon?: IconType
  tone?: ReportTone
  /** A `Delta`, shown beside the icon when there is something to compare. */
  delta?: React.ReactNode
  className?: string
}) => (
  // `icon` and `tone` stay in the signature so callers keep compiling; the
  // figures no longer carry a glyph each.
  <div
    className={cn("report-stat min-w-0", className)}
    data-icon={Icon ? "" : undefined}
    data-tone={tone}
  >
    <div className="flex min-w-0 items-end gap-2.5">
      <p
        className="report-stat-value"
        data-empty={isEmptyFigure(value) ? "" : undefined}
        data-size={isWordFigure(value) ? "word" : undefined}
      >
        {isRollable(value) ? <RollingNumber value={String(value)} /> : value}
      </p>
      {delta ? <span className="pb-1">{delta}</span> : null}
    </div>
    <p className="mt-3 line-clamp-2 text-sm leading-snug font-medium text-foreground">
      {label}
    </p>
    {note ? (
      <p className="mt-1 line-clamp-3 text-[0.8125rem] leading-snug text-muted-foreground">
        {note}
      </p>
    ) : null}
  </div>
)

/** A titled panel. Lay several side by side in a grid or in column stacks. */
export const ReportSection = ({
  title,
  lede,
  actions,
  children,
  className,
  bodyClassName,
  flush = false,
}: {
  title: string
  lede?: string
  actions?: React.ReactNode
  children: React.ReactNode
  className?: string
  bodyClassName?: string
  /** No side padding, for lists and tables that run edge to edge. */
  flush?: boolean
}) => (
  <section
    className={cn(
      "report-panel flex min-w-0 flex-col overflow-hidden",
      className
    )}
  >
    <header className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6">
      <div className="min-w-0">
        <h2 className="report-section-title">{title}</h2>
        {lede ? (
          <p className="mt-1.5 max-w-[60ch] text-[0.8125rem] leading-relaxed text-muted-foreground">
            {lede}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="-mt-0.5 flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      ) : null}
    </header>
    <div
      className={cn(
        "min-h-0 min-w-0 flex-1",
        flush ? "pt-4" : "px-5 pt-4 pb-5 sm:px-6 sm:pb-6",
        bodyClassName
      )}
    >
      {children}
    </div>
  </section>
)

/**
 * What a page shows before it has anything in it: what will appear here and
 * how it gets here, on one sheet. The points sit side by side with a hairline
 * between them rather than in a card each; pass `numbered` when they are steps
 * that happen in order.
 */
export const ReportIntro = ({
  title,
  lede,
  items,
  numbered = false,
  actions,
  className,
}: {
  title: string
  lede?: string
  items: readonly { title: string; body: string; icon?: IconType }[]
  numbered?: boolean
  actions?: React.ReactNode
  className?: string
}) => {
  const List = numbered ? "ol" : "ul"

  return (
    <section className={cn("report-panel px-6 py-7 sm:px-9 sm:py-9", className)}>
      <h2 className="console-title text-[1.5rem]">{title}</h2>
      {lede ? (
        <p className="mt-2.5 max-w-[62ch] text-[0.9375rem] leading-relaxed text-pretty text-muted-foreground">
          {lede}
        </p>
      ) : null}
      <List
        className={cn(
          "report-columns mt-8 grid gap-y-7 sm:grid-cols-2",
          items.length === 3 ? "lg:grid-cols-3" : "xl:grid-cols-4"
        )}
      >
        {items.map((item, index) => (
          <li className="min-w-0" key={item.title}>
            {numbered ? (
              <span aria-hidden className="report-intro-number">
                {index + 1}
              </span>
            ) : item.icon ? (
              (heroForIcon(item.icon, "size-14 -ml-1.5 -mb-1") ?? (
                <span className="dash-mark">
                  <item.icon className="size-4" />
                </span>
              ))
            ) : null}
            <p className="mt-3.5 text-sm font-medium text-foreground">
              {item.title}
            </p>
            <p className="mt-1 text-[0.8125rem] leading-relaxed text-pretty text-muted-foreground">
              {item.body}
            </p>
          </li>
        ))}
      </List>
      {actions ? <div className="mt-8 flex flex-wrap gap-2">{actions}</div> : null}
    </section>
  )
}

/** An empty state: a quiet tile with an optional icon, never a bare line. */
export const ReportQuiet = ({
  children,
  icon: Icon,
  className,
}: {
  children: React.ReactNode
  icon?: IconType
  className?: string
}) => (
  <div
    className={cn(
      "report-empty flex flex-col items-center justify-center gap-2.5 px-6 py-7 text-center",
      className
    )}
  >
    {Icon
      ? (heroForIcon(Icon, "size-16") ?? (
          <span className="report-empty-icon">
            <Icon className="size-4" />
          </span>
        ))
      : null}
    <p className="max-w-[46ch] text-sm leading-relaxed text-muted-foreground">
      {children}
    </p>
  </div>
)

/** Underlined text filter with a count, for a row of `role="group"` filters. */
export const ReportFilter = ({
  active,
  count,
  children,
  onClick,
}: {
  active: boolean
  count?: number
  children: React.ReactNode
  onClick: () => void
}) => (
  <button
    aria-pressed={active}
    className="report-filter flex shrink-0 items-baseline gap-1.5 text-sm font-medium"
    onClick={onClick}
    type="button"
  >
    {children}
    {count !== undefined ? (
      <span className="text-xs tabular-nums text-muted-foreground">{count}</span>
    ) : null}
  </button>
)
