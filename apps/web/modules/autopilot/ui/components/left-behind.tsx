"use client"

import Link from "next/link"
import type { FunctionReturnType } from "convex/server"
import { formatDistanceToNow } from "date-fns"

import type { api } from "@workspace/backend/_generated/api"
import { productLabel } from "@workspace/backend/lib/autopilotTexts"

import { ReportSection } from "@/modules/dashboard/ui/components/report"
import { formatPhone, useMoney } from "@/modules/shop/lib/money"

import { reminderLabel } from "../../lib/labels"

type LeftBehind = FunctionReturnType<typeof api.private.autopilot.getLeftBehind>

export const LeftBehindSection = ({
  left,
  isReminding,
  now,
}: {
  left: LeftBehind
  isReminding: boolean
  now: number
}) => {
  const money = useMoney()

  return (
    <ReportSection
      flush
      lede="These customers saw their total in the last 3 days and haven't said yes."
      title={
        left.count === 1
          ? `1 order left unfinished, ${money(left.total)}`
          : `${left.count} orders left unfinished, ${money(left.total)}`
      }
    >
      <ul>
        {left.quotes.map((quote) => (
          <li
            className="shop-row grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 px-5 py-3.5 sm:px-6"
            key={quote._id}
          >
            <div className="min-w-0">
              <Link
                className="shop-row-open text-[0.9375rem] font-semibold"
                href={`/conversations/${quote.conversationId}`}
              >
                {quote.customerName || quote.phone ? (
                  <span className="tabular-nums" translate="no">
                    {quote.customerName || formatPhone(quote.phone ?? "")}
                  </span>
                ) : (
                  "No name given"
                )}
              </Link>
              <p
                className="mt-0.5 text-[0.8125rem] leading-snug text-muted-foreground"
                translate="no"
              >
                {quote.items
                  .map(
                    (item) =>
                      `${item.quantity > 1 ? `${item.quantity} × ` : ""}${productLabel(item)}`
                  )
                  .join(", ")}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[0.9375rem] font-semibold tabular-nums">
                {money(quote.total)}
              </p>
              <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">
                {isReminding && quote.remindAt && quote.remindAt > now
                  ? reminderLabel(quote.remindAt, now)
                  : formatDistanceToNow(quote.quotedAt, { addSuffix: true })}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </ReportSection>
  )
}
