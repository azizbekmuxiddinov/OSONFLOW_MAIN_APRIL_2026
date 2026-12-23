"use client"

import { useRef } from "react"
import { CheckIcon, CreditCardIcon, ExternalLinkIcon, MinusIcon } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { cn } from "@workspace/ui/lib/utils"
import { Object3D } from "@/modules/dashboard/ui/components/object-3d"

import "../styles/plan-card.css"

type SubscriptionState = {
  isActive: boolean
  isPro: boolean
  status: string | null
  provider: string | null
  currentPeriodEnd: number | null
} | undefined

type PricingTableProps = {
  subscription: SubscriptionState
}

/** What each plan includes, row by row, the way billing pages compare plans. */
const PLAN_ROWS: { feature: string; free: boolean; pro: boolean }[] = [
  { feature: "Support inbox and website chat widget", free: true, pro: true },
  { feature: "Knowledge base files and website training", free: false, pro: true },
  { feature: "AI voice support", free: false, pro: true },
  { feature: "Premium integrations", free: false, pro: true },
  { feature: "Customer memory and analytics", free: false, pro: true },
  { feature: "Team-ready organization billing", free: false, pro: true },
]

const formatDate = (timestamp: number | null) => {
  if (!timestamp) {
    return null
  }

  return new Intl.DateTimeFormat(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(timestamp))
}

const formatStatusLabel = (status: string | null) => {
  switch (status) {
    case "active":
      return "Active"
    case "trialing":
      return "Trial"
    case "past_due":
      return "Past due"
    case "canceled":
      return "Canceled"
    default:
      return status ? status.replaceAll("_", " ") : "Inactive"
  }
}

/** The account's plan in four figures, then the plan comparison. */
export const PricingTable = ({ subscription }: PricingTableProps) => {
  if (subscription === undefined) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-24 rounded-[14px]" />
        <Skeleton className="h-80 rounded-[14px]" />
      </div>
    )
  }

  const isPro = subscription.isPro
  const periodEnd = formatDate(subscription.currentPeriodEnd)
  const isPastDue = subscription.status === "past_due"
  const isCanceled = subscription.status === "canceled"

  return (
    <div className="flex flex-col gap-5">
      {/* The plan as the card you'd carry: what you're on, at a glance, with
          the plain facts beside it. */}
      <section className="flex flex-col items-start gap-x-12 gap-y-6 md:flex-row md:items-center">
        <PlanCard
          isPro={isPro}
          periodEnd={periodEnd}
          status={
            isPro ? formatStatusLabel(subscription.status) : "Free forever"
          }
          statusTone={isPastDue ? "critical" : isPro ? "positive" : "neutral"}
        />
        <dl className="grid w-full max-w-md grid-cols-2 gap-x-8 gap-y-5">
          <Cell
            label="Price"
            value={
              <>
                {isPro ? "$29.99" : "$0"}
                <span className="ml-1.5 font-sans text-sm font-normal tracking-normal text-muted-foreground">
                  / month
                </span>
              </>
            }
          />
          <Cell
            label={isCanceled ? "Access ends" : "Renews on"}
            value={isPro && periodEnd ? periodEnd : isPro ? "Monthly" : "—"}
          />
          <Cell
            label="Status"
            tone={isPastDue ? "critical" : isPro ? "positive" : "neutral"}
            value={isPro ? formatStatusLabel(subscription.status) : "Free forever"}
          />
          <Cell label="Payments" value={isPro ? "Polar" : "No card"} />
        </dl>
      </section>

      {isPastDue ? (
        <p className="report-panel px-4 py-3 text-[0.8125rem] text-[var(--console-critical)] sm:px-5">
          Your last payment did not go through. Update your card in Polar to
          keep Pro features running.
        </p>
      ) : null}

      <section className="report-panel overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse text-[0.8125rem]">
          <thead>
            <tr className="border-b border-[var(--console-hairline-soft)] align-bottom">
              <th className="px-4 py-4 text-left font-normal sm:px-5">
                <span className="console-label">Compare plans</span>
              </th>
              <PlanHeading
                current={!isPro}
                name="Free"
                note="The core support inbox and widget."
                price="$0"
              />
              <PlanHeading
                current={isPro}
                name="Pro"
                note="Billed through Polar. Cancel anytime."
                price="$29.99"
              />
            </tr>
          </thead>
          <tbody>
            {PLAN_ROWS.map((row) => (
              <tr
                className="border-b border-[var(--console-hairline-soft)] last:border-b-0"
                key={row.feature}
              >
                <td className="px-4 py-2.5 sm:px-5">{row.feature}</td>
                <Included current={!isPro} value={row.free} />
                <Included current={isPro} value={row.pro} />
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-[var(--console-hairline-soft)]">
              <td className="px-4 py-3.5 text-xs text-muted-foreground sm:px-5">
                Polar handles checkout, tax, receipts and invoices.
              </td>
              <td className="px-4 py-3.5" />
              <td className="px-4 py-3.5">
                {isPro ? (
                  <Button asChild size="sm" variant="outline">
                    <a href="/api/polar/portal">
                      <ExternalLinkIcon className="size-3.5" />
                      Manage billing
                    </a>
                  </Button>
                ) : (
                  <Button asChild size="sm">
                    <a href="/api/polar/checkout">
                      <CreditCardIcon className="size-3.5" />
                      Upgrade to Pro
                    </a>
                  </Button>
                )}
              </td>
            </tr>
          </tfoot>
        </table>
      </section>
    </div>
  )
}

const Cell = ({
  label,
  value,
  tone = "neutral",
}: {
  label: string
  value: React.ReactNode
  tone?: "neutral" | "positive" | "critical"
}) => (
  // The value large, its name underneath. Only a failed payment gets a colour.
  <div className="min-w-0">
    <dd
      className={cn(
        "flex min-w-0 flex-wrap items-baseline text-[1.375rem] leading-tight font-semibold tracking-[-0.015em]",
        tone === "critical" && "text-[var(--console-critical)]",
        value === "—" && "text-muted-foreground/60"
      )}
    >
      {value}
    </dd>
    <dt className="mt-1 text-sm text-muted-foreground">{label}</dt>
  </div>
)

/**
 * The plan as a card: Pro in the logo's ultramarine, Free in linen. It leans
 * toward the pointer and a sheen follows it across, the way a real card
 * catches the light when you turn it.
 */
const PlanCard = ({
  isPro,
  status,
  statusTone,
  periodEnd,
}: {
  isPro: boolean
  status: string
  statusTone: "neutral" | "positive" | "critical"
  periodEnd: string | null
}) => {
  const ref = useRef<HTMLDivElement>(null)

  const handleMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const card = ref.current
    if (!card || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return
    }
    const box = card.getBoundingClientRect()
    const x = (event.clientX - box.left) / box.width
    const y = (event.clientY - box.top) / box.height
    card.style.setProperty("--plan-x", `${(x * 100).toFixed(1)}%`)
    card.style.setProperty("--plan-y", `${(y * 100).toFixed(1)}%`)
    card.style.setProperty("--plan-rx", `${((0.5 - y) * 12).toFixed(2)}deg`)
    card.style.setProperty("--plan-ry", `${((x - 0.5) * 16).toFixed(2)}deg`)
  }

  const handleLeave = () => {
    const card = ref.current
    if (!card) return
    card.style.setProperty("--plan-rx", "0deg")
    card.style.setProperty("--plan-ry", "0deg")
  }

  return (
    <div className="plan-card-stage">
      <div
        className="plan-card"
        data-plan={isPro ? "pro" : "free"}
        onPointerLeave={handleLeave}
        onPointerMove={handleMove}
        ref={ref}
      >
        <span aria-hidden className="plan-card-lines" />
        <span aria-hidden className="plan-card-sheen" />

        <div className="relative flex items-start justify-between">
          <div>
            <p className="plan-card-brand">Osonflow</p>
            <p className="plan-card-name">{isPro ? "Pro" : "Free"}</p>
          </div>
          <Object3D
            className="size-11"
            name={isPro ? "key" : "widget"}
          />
        </div>

        <span aria-hidden className="plan-card-chip" />

        <div className="relative flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="plan-card-label">
              {periodEnd ? "Renews" : "Plan"}
            </p>
            <p className="plan-card-value truncate">
              {periodEnd ?? (isPro ? "Monthly" : "No card needed")}
            </p>
          </div>
          <span className="plan-card-status" data-tone={statusTone}>
            {status}
          </span>
        </div>
      </div>
    </div>
  )
}

const PlanHeading = ({
  name,
  price,
  note,
  current,
}: {
  name: string
  price: string
  note: string
  current: boolean
}) => (
  <th
    className={cn(
      "w-[28%] px-4 py-4 text-left align-bottom font-normal",
      current && "plan-column-current"
    )}
  >
    <div className="flex items-center gap-2">
      <span className="text-sm font-semibold">{name}</span>
      {current ? (
        <span className="rounded-full bg-foreground px-2 py-0.5 text-[10px] font-medium text-background">
          Current
        </span>
      ) : null}
    </div>
    <p className="mt-1.5">
      <span className="font-serif text-[1.625rem] leading-none font-semibold tracking-[-0.015em]">
        {price}
      </span>
      <span className="text-xs text-muted-foreground"> / month</span>
    </p>
    <p className="mt-1 text-xs text-muted-foreground">{note}</p>
  </th>
)

const Included = ({ value, current }: { value: boolean; current: boolean }) => (
  <td className={cn("px-4 py-2.5", current && "plan-column-current")}>
    {value ? (
      <CheckIcon aria-label="Included" className="size-4 text-foreground" />
    ) : (
      <MinusIcon
        aria-label="Not included"
        className="size-4 text-muted-foreground/50"
      />
    )}
  </td>
)
