"use client"

import { useEffect, useRef } from "react"
import { createPortal } from "react-dom"

import { useLanguage } from "@/lib/i18n/language-provider"
import { formatPhone, useMoney } from "../../lib/money"
import type { Order } from "./order-sheet"
import "../styles/orders.css"

/**
 * The orders on paper, for packing and for the courier. It sits beside the app
 * in the page and only the print stylesheet ever shows it.
 */
export const PackingList = ({
  orders,
  onDone,
}: {
  orders: Order[]
  onDone: () => void
}) => {
  const { language } = useLanguage()
  const money = useMoney()
  const done = useRef(onDone)

  useEffect(() => {
    done.current = onDone
  })

  useEffect(() => {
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
  }, [])

  return createPortal(
    <div className="order-print">
      <header>
        <div>
          <h1>Packing list</h1>
          <p translate="no">
            {new Date().toLocaleDateString(
              { en: "en-GB", ru: "ru-RU", uz: "uz-Latn-UZ" }[language],
              { day: "numeric", month: "long", year: "numeric" }
            )}
          </p>
        </div>
        <div style={{ textAlign: "right" }}>
          <p>{orders.length === 1 ? "1 order" : `${orders.length} orders`}</p>
          <p>
            <span>Cash to collect</span>
            {": "}
            <strong>
              {money(orders.reduce((sum, order) => sum + order.total, 0))}
            </strong>
          </p>
        </div>
      </header>
      {orders.map((order) => (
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
              <span className="order-print-cash">{money(order.total)}</span>
            </p>
          </div>
        </article>
      ))}
    </div>,
    document.body
  )
}
