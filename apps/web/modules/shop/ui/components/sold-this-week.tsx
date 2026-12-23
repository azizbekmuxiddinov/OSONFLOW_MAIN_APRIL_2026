"use client"

import { useState } from "react"
import Link from "next/link"
import { useQuery } from "convex/react"
import { ArrowRightIcon } from "lucide-react"

import { api } from "@workspace/backend/_generated/api"

import { useMoney } from "../../lib/money"
import "../styles/shop.css"

/** The week's sales on Home. Nothing at all until there has been an order. */
export const SoldThisWeek = () => {
  const [now] = useState(() => Date.now())
  const money = useMoney()
  const summary = useQuery(api.private.orders.getSummary, { now })

  if (!summary?.hasOrders) {
    return null
  }

  return (
    <Link
      className="dash-tile flex flex-wrap items-center gap-x-5 gap-y-3 rounded-[20px] p-5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-6"
      href="/orders"
    >
      <span className="min-w-0 flex-1">
        <span className="report-section-title block">Sold in chat</span>
        <span className="mt-1 block text-sm text-muted-foreground">
          <span>Last 7 days</span>
          {" · "}
          <span>
            {summary.week.orders === 1
              ? "1 order"
              : `${summary.week.orders} orders`}
          </span>
        </span>
      </span>
      {summary.newCount ? (
        <span className="shop-status" data-status="new">
          {summary.newCount === 1
            ? "1 order to send"
            : `${summary.newCount} orders to send`}
        </span>
      ) : null}
      <span className="flex items-center gap-4 text-[1.75rem] leading-none font-bold tracking-[-0.04em] tabular-nums">
        {money(summary.week.total)}
        <ArrowRightIcon className="size-4 text-muted-foreground" />
      </span>
    </Link>
  )
}
