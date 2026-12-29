"use client"

import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"

import type { Doc } from "@workspace/backend/_generated/dataModel"

import { calendarDate } from "@/lib/i18n/english-date"
import { useCouriers } from "@/modules/couriers/lib/use-couriers"
import { formatPhone, useMoney } from "../../lib/money"
import "../styles/orders.css"

type PrintedOrder = Pick<
  Doc<"orders">,
  | "_id"
  | "number"
  | "items"
  | "customerName"
  | "phone"
  | "address"
  | "note"
  | "bonusUsed"
  | "total"
  | "courierId"
>

/** One sheet per courier, in the order they first come up. */
const byCourier = (orders: PrintedOrder[]) => {
  const sheets = new Map<PrintedOrder["courierId"], PrintedOrder[]>()

  for (const order of orders) {
    sheets.set(order.courierId, [...(sheets.get(order.courierId) ?? []), order])
  }

  return [...sheets.entries()]
}

/**
 * The orders on paper, for packing and for the courier. It sits beside the app
 * in the page and only the print stylesheet ever shows it.
 */
export const PackingList = ({
  orders,
  onDone,
}: {
  orders: PrintedOrder[]
  onDone: () => void
}) => {
  const money = useMoney()
  const { find, isLoading } = useCouriers()
  const done = useRef(onDone)
  const [printedAt] = useState(() => Date.now())

  useEffect(() => {
    done.current = onDone
  })

  useEffect(() => {
    // The couriers' names go on the paper too.
    if (isLoading) {
      return
    }

    // A beat for the translation to land before the page is captured.
    const timer = window.setTimeout(() => window.print(), 150)
    // Safari says the printing is over while its window is still open, so the
    // list stays until the page is used again.
    const finish = () => done.current()
    const listen = window.setTimeout(() => {
      window.addEventListener("pointerdown", finish, { once: true })
      window.addEventListener("keydown", finish, { once: true })
    }, 300)

    return () => {
      window.clearTimeout(timer)
      window.clearTimeout(listen)
      window.removeEventListener("pointerdown", finish)
      window.removeEventListener("keydown", finish)
    }
  }, [isLoading])

  return createPortal(
    <div className="order-print">
      {byCourier(orders).map(([courierId, sheet]) => {
        const courier = find(courierId)

        return (
          <section key={courierId ?? "none"}>
            <header>
              <div>
                <h1>Packing list</h1>
                {courier ? <p>{`Courier: ${courier.name}`}</p> : null}
                <p>{calendarDate(printedAt, { year: true })}</p>
              </div>
              <div style={{ textAlign: "right" }}>
                <p>
                  {sheet.length === 1 ? "1 order" : `${sheet.length} orders`}
                </p>
                <p>
                  <span>Cash to collect</span>
                  {": "}
                  <strong>
                    {money(sheet.reduce((sum, order) => sum + order.total, 0))}
                  </strong>
                </p>
              </div>
            </header>
            {sheet.map((order) => (
              <article key={order._id}>
                <div>
                  <h2>{`№${order.number}`}</h2>
                  <ul translate="no">
                    {order.items.map((item) => (
                      <li key={`${item.productId}:${item.option ?? ""}`}>
                        <span>
                          <strong>{`${item.quantity} × `}</strong>
                          {item.name}
                          {item.option ? ` (${item.option})` : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div translate="no">
                    {order.customerName ? (
                      <p>
                        <strong>{order.customerName}</strong>
                      </p>
                    ) : null}
                    <p>{formatPhone(order.phone)}</p>
                    <p>{order.address}</p>
                    {order.note ? <p>{order.note}</p> : null}
                  </div>
                  {/* The goods alone come to more, and the courier is asked why. */}
                  {order.bonusUsed ? (
                    <p style={{ marginTop: "2mm" }}>
                      <span>Paid with cashback</span>
                      {": "}
                      <span>{money(order.bonusUsed)}</span>
                    </p>
                  ) : null}
                  <p style={{ marginTop: "2mm" }}>
                    <span>Cash to collect</span>
                    {": "}
                    <span className="order-print-cash">
                      {money(order.total)}
                    </span>
                  </p>
                </div>
              </article>
            ))}
          </section>
        )
      })}
    </div>,
    document.body
  )
}
