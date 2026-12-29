"use client"

import Link from "next/link"
import { usePaginatedQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { formatDistanceToNow } from "date-fns"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"

import { ReportSection } from "@/modules/dashboard/ui/components/report"
import { formatPhone, useMoney } from "@/modules/shop/lib/money"
import { CHANNEL_LABELS } from "@/modules/shop/ui/components/order-parts"

import { MESSAGE_KINDS, whyNotSent } from "../../lib/labels"

type Message = FunctionReturnType<
  typeof api.private.autopilot.getMessages
>["page"][number]

const PAGE = 10

const MessageRow = ({ message }: { message: Message }) => {
  const money = useMoney()
  const { order, status } = message
  const isNotSent = status === "failed" || status === "skipped"
  const who =
    message.customerName || (message.phone ? formatPhone(message.phone) : "")

  return (
    <li className="shop-row grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 px-5 py-3.5 sm:px-6">
      <div className="min-w-0">
        <Link
          className="shop-row-open text-[0.9375rem] font-semibold"
          href={`/conversations/${message.conversationId}`}
        >
          {who ? <span translate="no">{who}</span> : "No name given"}
        </Link>
        <p className="mt-0.5 text-[0.8125rem] leading-snug text-muted-foreground">
          <span>{MESSAGE_KINDS[message.kind]}</span>
          {message.about ? (
            <span translate="no">{`: ${message.about}`}</span>
          ) : null}
        </p>
        {isNotSent ? (
          <p className="mt-1 text-[0.8125rem] leading-snug">
            {whyNotSent(message.reason, CHANNEL_LABELS[message.channel])}
          </p>
        ) : null}
      </div>
      <div className="text-right">
        {order ? (
          <span
            className="shop-status tabular-nums"
            data-status={order.isCancelled ? undefined : "delivered"}
          >
            {order.isCancelled
              ? "Order cancelled"
              : `Ordered for ${money(order.total)}`}
          </span>
        ) : (
          <span className="shop-status">
            {isNotSent
              ? "Not sent"
              : status === "sending"
                ? "Sending…"
                : "Sent"}
          </span>
        )}
        <p className="mt-1 text-[0.8125rem] text-muted-foreground">
          {formatDistanceToNow(message.at, { addSuffix: true })}
        </p>
      </div>
    </li>
  )
}

/** Nothing at all until something was written. */
export const RecentMessages = () => {
  const messages = usePaginatedQuery(
    api.private.autopilot.getMessages,
    {},
    { initialNumItems: PAGE }
  )

  if (!messages.results.length) {
    return null
  }

  return (
    <ReportSection flush title="What we wrote">
      <ul>
        {messages.results.map((message) => (
          <MessageRow key={message._id} message={message} />
        ))}
      </ul>
      {messages.status === "CanLoadMore" ||
      messages.status === "LoadingMore" ? (
        <div className="border-t border-[var(--console-hairline-soft)] px-5 py-3 sm:px-6">
          <Button
            disabled={messages.status === "LoadingMore"}
            onClick={() => messages.loadMore(PAGE * 2)}
            size="sm"
            variant="ghost"
          >
            Show more
          </Button>
        </div>
      ) : null}
    </ReportSection>
  )
}
