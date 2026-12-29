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
  LayoutGridIcon,
  PlayIcon,
  UserPlusIcon,
  type LucideIcon,
} from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { richMessagePreview } from "@workspace/ui/components/ai/rich-message"

import { useLanguage } from "@/lib/i18n/language-provider"
import { ONBOARDING_STEPS } from "@/modules/onboarding/lib/steps"
import { ConsolePage, Meter } from "../components/console"
import { HomeWaiting, HomeWeek } from "../components/home-week"
import { ReportSection } from "../components/report"
import { intentLabel } from "@/modules/dashboard/ui/lib/intent-labels"
import "../styles/report.css"
import "../styles/home.css"
import { CustomerAvatar } from "../components/customer-avatar"
import { BookedToday } from "@/modules/bookings/ui/components/booked-today"
import { EarnedLine } from "@/modules/earnings/ui/components/earned-line"
import { SoldThisWeek } from "@/modules/shop/ui/components/sold-this-week"
import { BadRatingsLine } from "@/modules/ratings/ui/components/bad-ratings-line"

/**
 * Where an owner starts the day.
 *
 * Until setup is finished the first thing on the page is what is left to do;
 * after that it is a daily summary: what customers asked and what Osonflow
 * answered this week, who is waiting on a person, and what the assistant could
 * not answer. Every block links to the page where the work actually happens.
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
const WAITING_LIMIT = 3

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

const ARRIVAL_DAYS = 14

/** New leads per local day, oldest first, ending today. */
const arrivalsByDay = (times: number[], now: Date) => {
  const days = Array.from({ length: ARRIVAL_DAYS }, () => 0)
  const midnight = new Date(now).setHours(0, 0, 0, 0)

  for (const time of times) {
    const age = Math.round(
      (midnight - new Date(time).setHours(0, 0, 0, 0)) / 86_400_000
    )
    if (age >= 0 && age < ARRIVAL_DAYS) {
      days[ARRIVAL_DAYS - 1 - age]! += 1
    }
  }

  return days
}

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
  const topIntents = overview?.topIntents.slice(0, 5) ?? []
  const topIntentMax = Math.max(1, ...topIntents.map((intent) => intent.count))

  // How this week compares with the one before, when there was one.
  type Previous = NonNullable<typeof overview>["previous"]
  const earlier = overview?.previous as Previous | undefined
  const weekBefore =
    earlier?.isComplete && earlier.totalConversations > 0
      ? earlier.totalConversations
      : null

  // Before the first customer has ever written in there is nothing to count
  // and nothing waiting, so Home is only the setup steps and the shortcuts.
  const hasHadConversation =
    status === undefined ||
    (status.steps.find((step) => step.id === "conversation")?.done ?? true) ||
    (overview?.totalConversations ?? 0) > 0 ||
    (leads?.totalLeads ?? 0) > 0 ||
    waitingConversations.length > 0

  const arrivals = arrivalsByDay(leads?.recentArrivals ?? [], now)
  const arrivalsMax = Math.max(1, ...arrivals)
  const nextStepId = status?.steps.find((entry) => !entry.done)?.id

  return (
    <ConsolePage>
      {/* ── greeting ─────────────────────────────────────────────────────── */}
      <header className="dash-topbar items-end!">
        <div className="min-w-[min(100%,18rem)] flex-1">
          <p className="text-sm font-medium text-muted-foreground">
            {todayLabel(now, language)}
          </p>
          <h1 className="dash-greeting mt-1 text-balance">
            {greetingFor(now)}
            {orgName ? (
              <span className="text-muted-foreground">, {orgName}</span>
            ) : null}
          </h1>
        </div>
        <div className="flex shrink-0 items-center gap-2 pb-1">
          <Button asChild size="sm" variant="secondary">
            <Link href="/customization">Edit widget</Link>
          </Button>
        </div>
      </header>

      {/* ── setup, until it is done ──────────────────────────────────────── */}
      {status && !status.isSetupComplete ? (
        <section className="home-setup">
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
            <div className="min-w-0">
              <h2 className="text-[1.75rem] leading-tight font-bold tracking-[-0.035em]">
                Finish setting up
              </h2>
              <p className="mt-1 text-[0.9375rem] text-white/80">
                A few short steps before your assistant can answer customers.
              </p>
            </div>
            <p className="home-setup-count">
              {`${status.completedCount}/${status.totalCount}`}
            </p>
          </div>

          <ol className="mt-7 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {ONBOARDING_STEPS.map((step, index) => {
              const stepStatus = status.steps.find(
                (entry) => entry.id === step.id
              )
              const isDone = stepStatus?.done ?? false
              const state = isDone
                ? "done"
                : nextStepId === step.id
                  ? "next"
                  : "later"

              return (
                <li className="min-w-0" key={step.id}>
                  <Link
                    aria-current={state === "next" ? "step" : undefined}
                    className="home-setup-step"
                    data-state={state}
                    href={`/start?step=${step.id}`}
                  >
                    <span className="flex items-center justify-between">
                      <span className="home-setup-mark">
                        {isDone ? (
                          <CheckIcon className="size-3.5" strokeWidth={3} />
                        ) : (
                          index + 1
                        )}
                      </span>
                      {state === "next" ? (
                        <ArrowRightIcon className="size-4 text-[#3a04ff]" />
                      ) : null}
                    </span>
                    <span className="mt-6 text-[0.9375rem] leading-tight font-semibold text-balance">
                      {step.title}
                    </span>
                    <span className="mt-1 text-[0.8125rem] leading-snug opacity-75">
                      {stepStatus?.detail ?? (isDone ? null : step.estimate)}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ol>
        </section>
      ) : null}

      {/* ── the week ─────────────────────────────────────────────────────── */}
      {hasHadConversation ? (
        <HomeWeek
          answered={overview?.resolved}
          answeredNote={
            overview ? `${overview.resolutionRate}% of conversations` : null
          }
          asked={overview?.totalConversations}
          askedNote={
            weekBefore === null
              ? "Last 7 days"
              : `Last 7 days, ${weekBefore} the week before`
          }
        >
          <HomeWaiting
            count={
              isWaitingLoading
                ? undefined
                : `${waitingConversations.length}${hasMoreWaiting ? "+" : ""}`
            }
          >
            <ul>
              {waitingConversations.map((conversation) => {
                const activityAt =
                  conversation.lastCustomerMessageAt ??
                  conversation.lastOperatorMessageAt ??
                  conversation._creationTime

                return (
                  <li key={conversation._id}>
                    <Link
                      className="home-waiting-row"
                      href={`/conversations/${conversation._id}`}
                    >
                      <CustomerAvatar
                        className="[&>span]:bg-white"
                        imageUrl={
                          conversation.contactSession.metadata
                            ?.instagramProfilePic
                        }
                        name={conversation.contactSession.name}
                        size={30}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-2">
                          <span className="truncate text-sm leading-tight font-semibold">
                            {conversation.contactSession.name}
                          </span>
                          <span className="ml-auto shrink-0 text-xs tabular-nums opacity-75">
                            {formatDistanceToNowStrict(new Date(activityAt))}
                          </span>
                        </span>
                        <span className="block truncate text-[0.8125rem] leading-snug opacity-80">
                          {richMessagePreview(
                            conversation.lastMessage?.text ?? ""
                          ) || "—"}
                        </span>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </HomeWaiting>
        </HomeWeek>
      ) : null}

      <EarnedLine />

      <BadRatingsLine />

      <SoldThisWeek />

      <BookedToday />

      {/* ── what to look at next ─────────────────────────────────────────── */}
      {hasHadConversation ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,0.85fr)]">
          <ReportSection
            bodyClassName="flex flex-col"
            title="Questions it couldn't answer"
          >
            {overview === undefined ? (
              <div className="space-y-2.5">
                <Skeleton className="h-9 w-4/5 rounded-xl" />
                <Skeleton className="h-9 w-3/5 rounded-xl" />
                <Skeleton className="h-9 w-2/3 rounded-xl" />
              </div>
            ) : overview.unansweredQuestions.length === 0 ? (
              <p className="report-lede">
                Your assistant had an answer for every question this week.
              </p>
            ) : (
              <ul className="space-y-2">
                {overview.unansweredQuestions.slice(0, 4).map((item) => (
                  <li
                    className="flex items-center justify-between gap-3"
                    key={item.question}
                  >
                    <p className="home-question" translate="no">
                      {item.question}
                    </p>
                    <span className="shrink-0 text-sm font-semibold text-muted-foreground tabular-nums">
                      {`${item.count}×`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {answersToReview > 0 || overview?.unansweredQuestions.length ? (
              <Button
                asChild
                className="mt-5 self-start"
                size="sm"
                variant="secondary"
              >
                <Link href="/teach">
                  Teach answers
                  {answersToReview > 0 ? (
                    <span className="rounded-full bg-[var(--ask)] px-1.5 text-[11px] leading-[1.125rem] font-semibold text-[#15122b] tabular-nums">
                      {answersToReview}
                    </span>
                  ) : null}
                </Link>
              </Button>
            ) : null}
          </ReportSection>

          <ReportSection title="What customers ask about">
            {overview === undefined ? (
              <div className="space-y-4">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            ) : topIntents.length === 0 ? (
              <p className="report-lede">
                Topics appear here once customers start writing in.
              </p>
            ) : (
              <ul className="space-y-3">
                {topIntents.map((intent) => (
                  <li key={intent.label}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate">
                        {humanizeIntent(intent.label)}
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums">
                        {intent.count}
                      </span>
                    </div>
                    <Meter
                      className="mt-1.5"
                      tone="accent"
                      value={(intent.count / topIntentMax) * 100}
                    />
                  </li>
                ))}
              </ul>
            )}
          </ReportSection>

          <Link
            className="dash-tile flex flex-col rounded-[20px] p-5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-6 md:col-span-2 xl:col-span-1"
            href="/leads"
          >
            <span className="flex items-center justify-between">
              <span className="report-section-title">New leads</span>
              <ArrowRightIcon className="size-4 text-muted-foreground" />
            </span>
            {leads === undefined ? (
              <Skeleton className="mt-5 h-10 w-16" />
            ) : (
              <span className="report-stat-value mt-5">
                {leads.newcomerCount}
              </span>
            )}
            <span className="mt-2 text-sm text-muted-foreground">
              Last 7 days
            </span>
            <span aria-hidden className="home-arrivals mt-6">
              {arrivals.map((count, index) => (
                <span
                  data-today={index === arrivals.length - 1 ? "" : undefined}
                  key={index}
                  style={{ height: `${(count / arrivalsMax) * 100}%` }}
                />
              ))}
            </span>
          </Link>
        </div>
      ) : null}

      {/* ── shortcuts ────────────────────────────────────────────────────── */}
      <nav
        aria-label="Shortcuts"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {SHORTCUTS.map((shortcut) => (
          <Link
            className="dash-tile group flex items-start gap-3.5 rounded-[20px] p-5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            href={shortcut.href}
            key={shortcut.title}
            rel={shortcut.newTab ? "noreferrer" : undefined}
            target={shortcut.newTab ? "_blank" : undefined}
          >
            <shortcut.icon
              className="mt-0.5 size-5 shrink-0 text-[var(--brand-ink)]"
              strokeWidth={1.8}
            />
            <span className="min-w-0 flex-1">
              <span className="block text-[0.9375rem] leading-tight font-semibold">
                {shortcut.title}
              </span>
              <span className="mt-1 block text-[0.8125rem] leading-snug text-pretty text-muted-foreground">
                {shortcut.body}
              </span>
            </span>
          </Link>
        ))}
      </nav>
    </ConsolePage>
  )
}
