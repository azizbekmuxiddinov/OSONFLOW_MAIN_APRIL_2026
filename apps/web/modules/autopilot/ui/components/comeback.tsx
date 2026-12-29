"use client"

import Link from "next/link"
import type { FunctionReturnType } from "convex/server"
import { formatDistanceToNow } from "date-fns"

import type { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"

import { useMoney } from "@/modules/shop/lib/money"
import "@/modules/shop/ui/styles/orders.css"

import { keepAmounts } from "../../lib/example"

type Won = NonNullable<FunctionReturnType<typeof api.private.autopilot.getWon>>

/** What came back, and the latest one the way it really happened. */
export const Comeback = ({ won }: { won: Won }) => {
  const money = useMoney()
  const { latest } = won

  return (
    <section className="report-panel px-5 py-6 sm:px-6">
      <p className="report-stat-value">{money(won.total)}</p>
      <p className="mt-3 text-[0.9375rem] leading-snug text-muted-foreground">
        {won.orders === 1
          ? "1 order placed after we wrote, in the last 30 days"
          : `${won.orders} orders placed after we wrote, in the last 30 days`}
      </p>

      <div className="mt-7 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-[0.9375rem] font-semibold">The latest one</h2>
        <p className="text-[0.8125rem] text-muted-foreground">
          {formatDistanceToNow(latest.orderedAt, { addSuffix: true })}
        </p>
      </div>
      <div className="order-chat mt-3" translate="no">
        <p data-from="shop">{keepAmounts(latest.text)}</p>
        {latest.reply ? <p data-from="customer">{latest.reply}</p> : null}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="min-w-0 text-[0.9375rem] font-semibold tabular-nums">
          {latest.customerName ? (
            <span translate="no">{`${latest.customerName}, `}</span>
          ) : null}
          <span>{`order №${latest.orderNumber} for ${money(latest.orderTotal)}`}</span>
        </p>
        <Button asChild size="sm" variant="secondary">
          <Link href={`/conversations/${latest.conversationId}`}>
            Open conversation
          </Link>
        </Button>
      </div>
    </section>
  )
}
