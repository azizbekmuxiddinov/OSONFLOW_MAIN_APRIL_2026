"use client"

import { useState } from "react"
import Link from "next/link"
import { useOrganization } from "@clerk/nextjs"
import { api } from "@workspace/backend/_generated/api"
import { useQuery, usePaginatedQuery } from "convex/react"
import { formatDistanceToNowStrict } from "date-fns"
import {
  ArrowRightIcon,
  BookOpenIcon,
  CheckIcon,
  ChevronRightIcon,
  CircleHelpIcon,
  InboxIcon,
  LayoutGridIcon,
  MessagesSquareIcon,
  PlayIcon,
  SparklesIcon,
  UserPlusIcon,
  type LucideIcon,
} from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { DicebearAvatar } from "@workspace/ui/components/dicebear-avatar"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { richMessagePreview } from "@workspace/ui/components/ai/rich-message"
import { cn } from "@workspace/ui/lib/utils"

import { useLanguage } from "@/lib/i18n/language-provider"
import { ONBOARDING_STEPS } from "@/modules/onboarding/lib/steps"
import { ActivitySpark } from "../components/activity-chart"
import { ConsolePage, Meter, Panel, PanelHeader } from "../components/console"
import { DashIcon, Object3D } from "../components/object-3d"
import { RollingNumber, isRollable } from "../components/rolling-number"
import { ConversationPriorityBadge } from "../components/conversation-priority"
import { Delta } from "../components/report"
import { intentLabel } from "@/modules/dashboard/ui/lib/intent-labels"
import "../styles/report.css"

/**
 * Where an owner starts the day.
 *
 * Until setup is finished the first thing on the page is what is left to do;
 * after that it is a daily summary: the week in four figures, the
 * conversations that are waiting on a person, and what the assistant could not
 * answer. Every block links to the page where the work actually happens.
 */

const WINDOW_DAYS = 7

// The date over the greeting is written in the dashboard's language here; the
// text translator only knows fixed phrases, not dates. Uzbek is spelled out by
// hand because Chrome accepts the locale but ships no names for it and prints
// "M11 15, Sun".
const UZ_WEEKDAYS = [
  "Yakshanba",
  "Dushanba",
  "Seshanba",
  "Chorshanba",
  "Payshanba",
  "Juma",
  "Shanba",
]
const UZ_MONTHS = [
  "yanvar",
  "fevral",
  "mart",
  "aprel",
  "may",
  "iyun",
  "iyul",
  "avgust",
  "sentabr",
  "oktabr",
  "noyabr",
  "dekabr",
]

const todayLabel = (now: Date, language: "en" | "uz" | "ru") => {
  if (language === "uz") {
    return `${UZ_WEEKDAYS[now.getDay()]}, ${now.getDate()}-${UZ_MONTHS[now.getMonth()]}`
  }

  const text = new Intl.DateTimeFormat(language === "ru" ? "ru-RU" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(now)
  return text.charAt(0).toUpperCase() + text.slice(1)
}
const WAITING_LIMIT = 6

/** The jobs an owner comes back for most, one click from the first page. */
const SHORTCUTS: {
  title: string
  body: string
  icon: LucideIcon
  href: string
  newTab?: boolean
}[] = [
  {
    title: "Try your assistant",
    body: "Chat with it the way a customer would",
    icon: PlayIcon,
    href: "/widget-preview",
    newTab: true,
  },
  {
    title: "Add knowledge",
    body: "Files, web pages and answers it can use",
    icon: BookOpenIcon,
    href: "/files",
  },
  {
    title: "Connect a channel",
    body: "Telegram, WhatsApp and Instagram",
    icon: LayoutGridIcon,
    href: "/integrations",
  },
  {
    title: "Invite a teammate",
    body: "Share the inbox with your team",
    icon: UserPlusIcon,
    href: "/organization-settings",
  },
]

const greetingFor = (date: Date) => {
  const hour = date.getHours()

  if (hour < 12) {
    return "Good morning"
  }

  if (hour < 18) {
    return "Good afternoon"
  }

  return "Good evening"
}

const humanizeIntent = intentLabel

export const HomeView = () => {
  const { organization } = useOrganization()
  const { language } = useLanguage()
  const status = useQuery(api.private.onboarding.getStatus)
  // Minutes ahead of UTC on this device, so the week's days are local days.
  const [utcOffsetMinutes] = useState(() => -new Date().getTimezoneOffset())
  const overview = useQuery(api.private.analytics.getOverview, {
    windowDays: WINDOW_DAYS,
    utcOffsetMinutes,
  })
  const leads = useQuery(api.private.leads.getSummary)
  const learning = useQuery(api.private.learning.counts)
  const waiting = usePaginatedQuery(
    api.private.conversations.getMany,
    { status: "escalated" },
    { initialNumItems: WAITING_LIMIT }
  )

  const now = new Date()
  const orgName = organization?.name?.trim()
  const waitingConversations = waiting.results.slice(0, WAITING_LIMIT)
  const hasMoreWaiting =
    waiting.results.length > WAITING_LIMIT || waiting.status === "CanLoadMore"
  const isWaitingLoading = waiting.status === "LoadingFirstPage"
  const answersToReview =
    (learning?.suggested ?? 0) + (learning?.needsAnswer ?? 0)
  const chatTotal =
    overview?.channelMetrics.find((metric) => metric.channel === "chat")
      ?.total ?? 0
  const voiceTotal =
    overview?.channelMetrics.find((metric) => metric.channel === "voice")
      ?.total ?? 0
  const topIntents = overview?.topIntents.slice(0, 5) ?? []
  const topIntentMax = Math.max(1, ...topIntents.map((intent) => intent.count))

  // Last week, for the "compared with" chips. Rates need conversations on
  // both sides to mean anything.
  type Previous = NonNullable<typeof overview>["previous"]
  const earlier = overview?.previous as Previous | undefined
  const previous = earlier?.isComplete ? earlier : undefined
  const previousRates =
    previous &&
    previous.totalConversations > 0 &&
    (overview?.totalConversations ?? 0) > 0
      ? previous
      : undefined
  const week = (overview?.daily as NonNullable<typeof overview>["daily"] | undefined) ?? []

  // Before the first customer has ever written in there is nothing to count
  // and nothing waiting, so Home is only the setup steps and the shortcuts.
  const hasHadConversation =
    status === undefined ||
    (status.steps.find((step) => step.id === "conversation")?.done ??
      true) ||
    (overview?.totalConversations ?? 0) > 0 ||
    (leads?.totalLeads ?? 0) > 0 ||
    waitingConversations.length > 0

  return (
    <ConsolePage>
      {/* ── greeting ─────────────────────────────────────────────────────── */}
      <header className="dash-topbar items-end!">
        <div className="min-w-[min(100%,18rem)] flex-1">
          <p className="text-sm text-muted-foreground">
            {todayLabel(now, language)}
          </p>
          <h1 className="dash-greeting mt-1.5 text-balance">
            {greetingFor(now)}
            {orgName ? (
              <span className="text-muted-foreground">, {orgName}</span>
            ) : null}
            {/* The sky outside: a sun until six, then the moon. */}
            <Object3D
              className="ml-3 inline-block size-[0.95em] align-[-0.08em]"
              greet
              name={now.getHours() < 18 ? "sun" : "moon"}
            />
          </h1>
        </div>
        <div className="flex shrink-0 items-center gap-2 pb-1">
          <Button asChild size="sm" variant="outline">
            <Link href="/customization">Edit widget</Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/conversations">
              <InboxIcon className="size-3.5" />
              Open inbox
            </Link>
          </Button>
        </div>
      </header>

      {/* ── setup, until it is done ──────────────────────────────────────── */}
      {/* One sheet with the steps on a single line through it: done, next,
          still to come. No card per step. */}
      {status && !status.isSetupComplete ? (
        <section className="console-card px-5 py-5 sm:px-7 sm:py-6">
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
            <div className="min-w-0">
              <h2 className="console-title">Finish setting up</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                A few short steps before your assistant can answer customers.
              </p>
            </div>
            <div className="w-full max-w-56">
              <div className="flex items-baseline justify-between gap-2">
                <span className="console-label">Steps done</span>
                <span className="text-sm font-medium tabular-nums">
                  {status.completedCount}/{status.totalCount}
                </span>
              </div>
              <Meter
                className="mt-2"
                tone="accent"
                value={(status.completedCount / status.totalCount) * 100}
              />
            </div>
          </div>

          <ol className="mt-7 grid gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-5">
            {ONBOARDING_STEPS.map((step) => {
              const stepStatus = status.steps.find(
                (entry) => entry.id === step.id
              )
              const isDone = stepStatus?.done ?? false
              const isNext =
                !isDone &&
                status.steps.find((entry) => !entry.done)?.id === step.id

              return (
                <li className="home-step min-w-0" key={step.id}>
                  <Link
                    className="group/step block rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    href={`/start?step=${step.id}`}
                  >
                    <span className="home-step-track">
                      <span
                        className="home-step-dot"
                        data-state={isDone ? "done" : isNext ? "next" : "later"}
                      >
                        {isDone ? <CheckIcon className="size-3" /> : null}
                      </span>
                      {isNext ? (
                        <span className="home-step-tag">Next</span>
                      ) : null}
                    </span>
                    <span
                      className={cn(
                        "mt-3.5 block text-sm leading-snug font-medium group-hover/step:underline group-hover/step:underline-offset-4",
                        isDone ? "text-muted-foreground" : "text-foreground"
                      )}
                    >
                      {step.title}
                    </span>
                    <span className="mt-1 block truncate text-[0.8125rem] text-muted-foreground">
                      {stepStatus?.detail ?? (isDone ? null : step.estimate)}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ol>
        </section>
      ) : null}

      {/* ── the week in four figures ─────────────────────────────────────── */}
      {hasHadConversation ? (
        <section className="report-strip grid grid-cols-2 lg:grid-cols-4">
          <Figure
            hint={
              overview ? (
                <>
                  {chatTotal} <span>chat</span> · {voiceTotal} <span>voice</span>
                </>
              ) : null
            }
            delta={
              <Delta
                current={overview?.totalConversations}
                goodWhen="neutral"
                hint={
                  previous
                    ? `${previous.totalConversations} the week before`
                    : undefined
                }
                previous={previous?.totalConversations}
              />
            }
            label="Conversations"
            period="Last 7 days"
            spark={
              week.length && (overview?.totalConversations ?? 0) > 0 ? (
                <ActivitySpark daily={week} />
              ) : null
            }
            value={overview?.totalConversations}
          />
          <Figure
            hint={<span>Resolved without a teammate</span>}
            delta={
              <Delta
                current={overview?.resolutionRate}
                hint={
                  previousRates
                    ? `${previousRates.resolutionRate}% the week before`
                    : undefined
                }
                kind="points"
                previous={previousRates?.resolutionRate}
              />
            }
            label="Answered by AI"
            meter={overview?.resolutionRate}
            period="Last 7 days"
            value={overview ? `${overview.resolutionRate}%` : undefined}
          />
          <Figure
            hint={<span>Handed over by the assistant</span>}
            label="Waiting for you"
            period="Right now"
            tone={waitingConversations.length > 0 ? "warning" : "neutral"}
            value={
              isWaitingLoading
                ? undefined
                : `${waitingConversations.length}${hasMoreWaiting ? "+" : ""}`
            }
          />
          <Figure
            hint={
              leads ? (
                <>
                  {leads.totalLeads} <span>in total</span>
                </>
              ) : null
            }
            label="New leads"
            period="Last 7 days"
            value={leads?.newcomerCount}
          />
        </section>
      ) : null}

      {/* ── shortcuts ────────────────────────────────────────────────────── */}
      {/* Plain links on the page; a card each made four boxes out of four
          words. */}
      <nav
        aria-label="Shortcuts"
        className="-mx-3 -my-2 grid grid-cols-2 gap-x-2 gap-y-1 lg:grid-cols-4"
      >
        {SHORTCUTS.map((shortcut) => (
          <Link
            className="dash-row group flex items-start gap-3 rounded-xl px-3 py-2.5"
            href={shortcut.href}
            key={shortcut.title}
            rel={shortcut.newTab ? "noreferrer" : undefined}
            target={shortcut.newTab ? "_blank" : undefined}
          >
            <span className="flex size-9 shrink-0 items-center justify-center">
              <DashIcon className="size-8" icon={shortcut.icon} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">
                {shortcut.title}
              </span>
              <span className="line-clamp-2 text-[0.8125rem] leading-snug text-muted-foreground">
                {shortcut.body}
              </span>
            </span>
            <ArrowRightIcon className="dash-row-chevron size-3.5 shrink-0 text-muted-foreground" />
          </Link>
        ))}
      </nav>

      {/* ── work ─────────────────────────────────────────────────────────── */}
      {hasHadConversation ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:items-start">
          <Panel>
            <PanelHeader
              actions={
                <Button asChild size="sm" variant="ghost">
                  <Link href="/conversations">
                    All conversations
                    <ArrowRightIcon className="size-3.5" />
                  </Link>
                </Button>
              }
              description="Conversations your assistant handed to a person."
              icon={MessagesSquareIcon}
              title="Waiting for you"
            />
            {isWaitingLoading ? (
              <div className="divide-y divide-[var(--console-hairline-soft)]">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div className="flex items-center gap-3 px-4 py-3 sm:px-5" key={index}>
                    <Skeleton className="size-7 rounded-full" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3 w-32" />
                      <Skeleton className="h-3 w-3/4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : waitingConversations.length === 0 ? (
              <div className="flex items-center gap-3 px-4 py-6 sm:px-5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--console-positive)_14%,transparent)] text-[var(--console-positive)]">
                  <CheckIcon className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium">Nothing is waiting for you</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    When your assistant hands a conversation over, it shows up
                    here.
                  </p>
                </div>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--console-hairline-soft)]">
                {waitingConversations.map((conversation) => {
                  const activityAt =
                    conversation.lastCustomerMessageAt ??
                    conversation.lastOperatorMessageAt ??
                    conversation._creationTime
                  const preview = richMessagePreview(
                    conversation.lastMessage?.text ?? ""
                  )

                  return (
                    <li key={conversation._id}>
                      <Link
                        className="dash-row flex items-center gap-3 px-4 py-2.5 sm:px-5"
                        href={`/conversations/${conversation._id}`}
                      >
                        <DicebearAvatar
                          className="shrink-0"
                          imageUrl={
                            conversation.contactSession.metadata
                              ?.instagramProfilePic
                          }
                          seed={conversation.contactSession._id}
                          size={28}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-[13px] font-medium">
                              {conversation.contactSession.name}
                            </span>
                            <ConversationPriorityBadge
                              priority={conversation.priority}
                            />
                          </div>
                          <p className="truncate text-xs text-muted-foreground">
                            {preview || "—"}
                          </p>
                        </div>
                        <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                          {formatDistanceToNowStrict(new Date(activityAt))}
                        </span>
                        <ChevronRightIcon className="dash-row-chevron -mr-1 size-4 shrink-0 text-muted-foreground" />
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </Panel>

          <div className="grid gap-4">
            <Panel>
              <PanelHeader
                actions={
                  <Button asChild size="sm" variant="ghost">
                    <Link href="/teach">
                      Teach answers
                      {answersToReview > 0 ? (
                        <span className="console-numeral rounded-full bg-muted px-1.5 text-[10px]">
                          {answersToReview}
                        </span>
                      ) : null}
                    </Link>
                  </Button>
                }
                icon={CircleHelpIcon}
                title="Questions it couldn't answer"
              />
              {overview === undefined ? (
                <div className="space-y-2 px-4 py-4 sm:px-5">
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-4/5" />
                  <Skeleton className="h-3 w-2/3" />
                </div>
              ) : overview.unansweredQuestions.length === 0 ? (
                <p className="px-4 py-5 text-xs text-muted-foreground sm:px-5">
                  Your assistant had an answer for every question this week.
                </p>
              ) : (
                <ul className="divide-y divide-[var(--console-hairline-soft)]">
                  {overview.unansweredQuestions.slice(0, 5).map((item) => (
                    <li
                      className="flex items-start gap-3 px-4 py-2.5 sm:px-5"
                      key={item.question}
                    >
                      <p className="line-clamp-2 min-w-0 flex-1 text-[13px] leading-snug">
                        {item.question}
                      </p>
                      <span className="console-numeral shrink-0 text-xs text-muted-foreground">
                        ×{item.count}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel>
              <PanelHeader icon={SparklesIcon} title="What customers ask about" />
              {overview === undefined ? (
                <div className="space-y-3 px-4 py-4 sm:px-5">
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-3/4" />
                </div>
              ) : topIntents.length === 0 ? (
                <p className="px-4 py-5 text-xs text-muted-foreground sm:px-5">
                  Topics appear here once customers start writing in.
                </p>
              ) : (
                <ul className="space-y-2.5 px-4 py-4 sm:px-5">
                  {topIntents.map((intent) => (
                    <li key={intent.label}>
                      <div className="flex items-baseline justify-between gap-3 text-[13px]">
                        <span className="truncate">
                          {humanizeIntent(intent.label)}
                        </span>
                        <span className="console-numeral shrink-0 text-xs text-muted-foreground">
                          {intent.count}
                        </span>
                      </div>
                      <Meter
                        className="mt-1.5"
                        tone="neutral"
                        value={(intent.count / topIntentMax) * 100}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>
      ) : null}
    </ConsolePage>
  )
}

/** One figure of the week: the number, what it counts, and one line of detail. */
const Figure = ({
  label,
  period,
  value,
  hint,
  meter,
  delta,
  spark,
  tone = "neutral",
}: {
  label: string
  period: string
  value: React.ReactNode | undefined
  hint?: React.ReactNode
  meter?: number
  /** A `Delta` against the week before, shown beside the number. */
  delta?: React.ReactNode
  /** A small chart of the period, at the end of the number's line. */
  spark?: React.ReactNode
  tone?: "neutral" | "warning"
}) => (
  <div className="flex min-w-0 flex-col">
    <div className="flex min-h-10 items-end gap-2.5">
      {value === undefined ? (
        <Skeleton className="h-9 w-16 rounded-md" />
      ) : (
        <>
          <span
            className={cn(
              "report-stat-value",
              tone === "warning" && "text-[var(--console-warning)]!"
            )}
            data-empty={
              value === 0 || value === "0" || value === "0%" ? "" : undefined
            }
          >
            {isRollable(value) ? <RollingNumber value={String(value)} /> : value}
          </span>
          {delta ? <span className="pb-1">{delta}</span> : null}
        </>
      )}
      {spark ? <span className="ml-auto pb-0.5">{spark}</span> : null}
    </div>
    <div className="mt-3 flex min-w-0 items-baseline gap-2">
      <span className="truncate text-sm font-medium">{label}</span>
      <span className="shrink-0 text-xs text-muted-foreground">{period}</span>
    </div>
    {hint ? (
      <span className="mt-1 truncate text-[0.8125rem] text-muted-foreground">
        {hint}
      </span>
    ) : null}
    {typeof meter === "number" ? (
      <Meter className="mt-3 max-w-40" tone="accent" value={meter} />
    ) : null}
  </div>
)
