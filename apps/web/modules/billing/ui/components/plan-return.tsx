"use client"

import { useState } from "react"
import Link from "next/link"
import { useQuery } from "convex/react"

import { api } from "@workspace/backend/_generated/api"
import { dayOf } from "@workspace/backend/lib/bookingTimes"

import { useTotals } from "@/modules/earnings/lib/totals"
import { useMoney } from "@/modules/shop/lib/money"

/**
 * What happened this month next to what the plan costs. Every sentence is
 * left out when it would not be true, so on a quiet month this is nothing.
 */
export const PlanReturn = ({ isActive }: { isActive: boolean }) => {
  const [today] = useState(() => dayOf(Date.now()))
  const firstDay = `${today.slice(0, 8)}01`
  const totals = useTotals(firstDay, today)
  const unanswered = useQuery(
    api.private.earnings.getAnsweredByTeamOnly,
    isActive ? "skip" : { from: firstDay }
  )
  const money = useMoney()

  if (!totals?.total && !unanswered) {
    return null
  }

  return (
    <section className="report-panel flex flex-col gap-3 px-6 py-5 sm:px-8">
      {totals?.total ? (
        <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[1.1875rem] leading-snug font-semibold tracking-[-0.02em]">
          <span className="tabular-nums">
            {`This month Osonflow took orders for ${money(totals.total)}.`}
          </span>
          <Link
            className="rounded text-sm font-medium tracking-normal text-muted-foreground underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
            href="/earnings"
          >
            See earnings
          </Link>
        </p>
      ) : null}
      {unanswered ? (
        <p className="max-w-[72ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
          {unanswered === 1
            ? "1 customer wrote to you this month. On Free only your team answers. On Pro your assistant answers by itself, day and night, and takes orders."
            : `${unanswered} customers wrote to you this month. On Free only your team answers. On Pro your assistant answers by itself, day and night, and takes orders.`}
        </p>
      ) : null}
    </section>
  )
}
