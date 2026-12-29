"use client"

import {
  formatShopPrice,
  SHOP_CART_COPY,
  SHOP_COPY,
  SHOP_MONTHLY_COPY,
  type ShopLanguage,
} from "@workspace/ui/lib/shop-window"

import type { PlacedOrder, ShopOrder } from "./cart-api"
import { Panel } from "./panel"
import { useMainButton, type TelegramApp } from "./telegram"

const STEPS = ["new", "sent", "delivered"] as const

const Progress = ({
  status,
  language,
}: {
  status: ShopOrder["status"]
  language: ShopLanguage
}) => {
  const names = SHOP_CART_COPY[language].status

  if (status === "cancelled") {
    return <p className="shop-order-cancelled">{names.cancelled}</p>
  }

  const at = STEPS.indexOf(status)

  return (
    <ol className="shop-steps">
      {STEPS.map((step, index) => (
        <li
          aria-current={index === at ? "step" : undefined}
          data-done={index <= at ? "" : undefined}
          key={step}
        >
          {names[step]}
        </li>
      ))}
    </ol>
  )
}

const Order = ({
  order,
  language,
}: {
  order: ShopOrder
  language: ShopLanguage
}) => {
  const words = SHOP_CART_COPY[language]
  const price = (value: number) => formatShopPrice(value, language)
  const monthlyWords = SHOP_MONTHLY_COPY[language]

  return (
    <article className="shop-order">
      <Progress language={language} status={order.status} />
      {order.messages.length > 0 ? (
        <section className="shop-order-words">
          <h4>{words.shopWrote}</h4>
          {order.messages.map((message, index) => (
            <p key={index}>{message}</p>
          ))}
        </section>
      ) : null}
      <ul>
        {order.items.map((item) => (
          <li key={`${item.name}:${item.option ?? ""}`}>
            <span>
              {item.quantity > 1 ? `${item.quantity} × ` : ""}
              {item.name}
              {item.option ? ` · ${item.option}` : ""}
            </span>
            <span>{price(item.price * item.quantity)}</span>
          </li>
        ))}
        {order.discount > 0 ? (
          <li>
            <span>{words.discount}</span>
            <span>{`−${price(order.discount)}`}</span>
          </li>
        ) : null}
        {order.bonusUsed > 0 ? (
          <li>
            <span>{words.bonus}</span>
            <span>{`−${price(order.bonusUsed)}`}</span>
          </li>
        ) : null}
        <li>
          <span>{words.deliveryLine}</span>
          <span>
            {order.deliveryFee ? price(order.deliveryFee) : words.free}
          </span>
        </li>
        <li data-total="">
          <span>{words.total}</span>
          <span>{price(order.total)}</span>
        </li>
      </ul>
      {order.monthlyAsk ? (
        <p className="shop-note">
          {`${monthlyWords.title}: ${monthlyWords.choice(order.monthlyAsk.months, price(order.monthlyAsk.perMonth))}. ${monthlyWords.asked(price(order.total))}`}
        </p>
      ) : null}
      <p className="shop-note">{`${words.deliverTo}: ${order.address}`}</p>
    </article>
  )
}

/** Right after ordering, and whenever the same customer comes back. */
export const OrdersPanel = ({
  orders,
  placed,
  language,
  telegram,
  buttonColors,
  onClose,
}: {
  orders: ShopOrder[]
  /** Set only just after ordering. */
  placed: PlacedOrder | null
  language: ShopLanguage
  telegram: TelegramApp | null
  buttonColors: { color: string; text: string }
  onClose: () => void
}) => {
  const copy = SHOP_COPY[language]
  const words = SHOP_CART_COPY[language]
  const shown = placed
    ? orders.filter((order) => order.number === placed.number)
    : orders
  const title = placed
    ? placed.isRepeat
      ? words.alreadyAccepted(placed.number)
      : words.accepted(placed.number)
    : words.yourOrders

  useMainButton(telegram, { text: words.done, run: onClose }, buttonColors)

  return (
    <Panel
      className="shop-orders"
      closeLabel={copy.close}
      label={title}
      onClose={onClose}
    >
      <h2 className="shop-sheet-head">{placed ? null : title}</h2>
      <div className="shop-sheet-body">
        {placed ? (
          <p className="shop-order-accepted" role="status">
            {title}
          </p>
        ) : null}
        {placed ? (
          <p className="shop-order-hint">
            {placed.bonusToEarn > 0
              ? `${words.acceptedHint} ${words.bonusBack(formatShopPrice(placed.bonusToEarn, language))}.`
              : words.acceptedHint}
          </p>
        ) : null}
        {shown.map((order) => (
          <section key={order.number}>
            {placed ? null : <h3>{words.orderNumber(order.number)}</h3>}
            <Order language={language} order={order} />
          </section>
        ))}
      </div>
      <div className="shop-sheet-foot">
        <button
          className="shop-button shop-in-page-main"
          data-main=""
          onClick={onClose}
          type="button"
        >
          {words.done}
        </button>
        {placed && !orders?.[0]?.monthlyAsk ? (
          <p className="shop-note">{words.payment}</p>
        ) : null}
      </div>
    </Panel>
  )
}
