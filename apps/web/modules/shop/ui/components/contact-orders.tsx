"use client"

import type { FunctionReturnType } from "convex/server"

import { api } from "@workspace/backend/_generated/api"

import { useMoney } from "../../lib/money"
import { OrderStatusPill } from "./shop-parts"
import "../styles/shop.css"

/** What this customer has ordered, beside their conversation. */
export const ContactOrders = ({
  orders,
}: {
  orders: FunctionReturnType<typeof api.private.orders.getForConversation>
}) => {
  const money = useMoney()

  return (
    <ul className="space-y-3">
      {orders.map((order) => (
        <li className="text-xs" key={order._id}>
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold tabular-nums">
              {`№${order.number}`}
            </span>
            <OrderStatusPill status={order.status} />
          </div>
          <p
            className="mt-1 mb-0! leading-relaxed text-muted-foreground"
            translate="no"
          >
            {order.items
              .map(
                (item) =>
                  `${item.quantity > 1 ? `${item.quantity} × ` : ""}${item.name}${item.option ? ` ${item.option}` : ""}`
              )
              .join(", ")}
          </p>
          <p className="mt-0.5 mb-0! tabular-nums">{money(order.total)}</p>
          {order.promoCode && order.discount !== undefined ? (
            <p
              className="mt-0.5 mb-0! break-words text-muted-foreground tabular-nums"
              translate="no"
            >
              {`${order.promoCode} −${money(order.discount)}`}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  )
}
