"use client"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import { useQuery } from "convex/react"
import Link from "next/link"

import { useMoney } from "@/modules/shop/lib/money"
import {
  OrderStatusPill,
  ProductPhoto,
} from "@/modules/shop/ui/components/shop-parts"
import "@/modules/shop/ui/styles/shop.css"

type Line = { name: string; option?: string | null; quantity: number }

const linesText = (lines: Line[]) =>
  lines
    .map(
      (line) =>
        `${line.quantity > 1 ? `${line.quantity} × ` : ""}${line.name}${line.option ? ` ${line.option}` : ""}`
    )
    .join(", ")

/** What came of a voice call, above what was said in it. */
export const VoiceCallOutcome = ({
  conversationId,
}: {
  conversationId: Id<"aiVoiceConversations">
}) => {
  const money = useMoney()
  const outcome = useQuery(api.private.voiceShop.getForConversation, {
    conversationId,
  })

  if (!outcome) {
    return null
  }

  const { orders, seen, summary, unfinished } = outcome
  const hasSale = orders.length > 0 || unfinished.length > 0

  if (!summary && !hasSale && seen.length === 0) {
    return null
  }

  return (
    <section className="mx-auto mb-5 w-full max-w-4xl rounded-2xl bg-card px-4 py-4 text-sm sm:px-5">
      {summary ? (
        <p className="max-w-[65ch] leading-relaxed" translate="no">
          {summary}
        </p>
      ) : null}

      {hasSale || seen.length > 0 ? (
        <div
          className={
            summary
              ? "mt-4 grid gap-x-10 gap-y-5 border-t border-[var(--console-hairline-soft)] pt-4 lg:grid-cols-2"
              : "grid gap-x-10 gap-y-5 lg:grid-cols-2"
          }
        >
          {hasSale ? (
            <div className="min-w-0">
              {orders.length > 0 ? (
                <>
                  <h2 className="console-section-title">
                    Ordered in this call
                  </h2>
                  <ul className="mt-2.5 space-y-3">
                    {orders.map((order) => (
                      <li key={order.id}>
                        <div className="flex items-center gap-2.5">
                          <Link
                            className="font-semibold tabular-nums underline-offset-4 hover:underline"
                            href="/orders"
                          >
                            {`№${order.number}`}
                          </Link>
                          <OrderStatusPill status={order.status} />
                          <span className="ml-auto shrink-0 font-semibold tabular-nums">
                            {money(order.total)}
                          </span>
                        </div>
                        <p
                          className="mt-1 leading-relaxed break-words text-muted-foreground"
                          translate="no"
                        >
                          {linesText(order.items)}
                        </p>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
              {unfinished.length > 0 ? (
                <div className={orders.length > 0 ? "mt-5" : undefined}>
                  <h2 className="console-section-title">
                    Left in the basket, not ordered
                  </h2>
                  <p
                    className="mt-2 leading-relaxed break-words text-muted-foreground"
                    translate="no"
                  >
                    {linesText(unfinished)}
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}

          {seen.length > 0 ? (
            <div className="min-w-0">
              <h2 className="console-section-title">Products shown</h2>
              <ul className="mt-2 max-h-44 overflow-y-auto">
                {seen.map((product) => (
                  <li
                    className="flex items-center gap-3 py-1.5"
                    key={product.id}
                  >
                    <ProductPhoto
                      className="size-8 shrink-0"
                      url={product.imageUrl}
                    />
                    <span className="min-w-0 flex-1 truncate" translate="no">
                      {product.name}
                    </span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">
                      {money(product.price)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
