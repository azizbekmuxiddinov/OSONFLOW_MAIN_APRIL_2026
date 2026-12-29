"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowRightIcon } from "lucide-react"

import { addDays, dayOf } from "@workspace/backend/lib/bookingTimes"

import { useMoney } from "@/modules/shop/lib/money"

import { useTotals } from "../../lib/totals"

/** Under the week on Home: what it came to. Nothing until there is money. */
export const EarnedLine = () => {
  const [today] = useState(() => dayOf(Date.now()))
  const totals = useTotals(addDays(today, -29), today)
  const money = useMoney()

  if (!totals?.total) {
    return null
  }

  return (
    <Link
      className="group -my-1 flex w-fit max-w-full items-center gap-3 rounded-lg px-1 text-[1.1875rem] leading-snug font-semibold tracking-[-0.02em] outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      href="/earnings"
    >
      <span className="tabular-nums underline-offset-4 group-hover:underline">
        {`Osonflow took orders for ${money(totals.total)} in the last 30 days`}
      </span>
      <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  )
}
