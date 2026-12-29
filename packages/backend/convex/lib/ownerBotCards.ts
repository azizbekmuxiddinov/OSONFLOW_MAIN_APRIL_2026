import type { Doc } from "../_generated/dataModel"
import { clockOf } from "./bookingTimes"
import { ownerCopy, type OwnerCopy } from "./ownerBotCopy"
import { describeLine, groupDigits, isAvailable } from "./shop"
import {
  escapeTelegramHtml,
  getDashboardUrl,
  teamCopy,
  truncateText,
  type InlineButton,
  type TeamLanguage,
} from "./teamTelegram"

/** The bot's messages about orders and products, with no database in them. */

export type Card = { html: string; buttons: InlineButton[][] }

/**
 * How long a move can be taken back with one tap. The customer is told only
 * after it has passed.
 */
export const UNDO_MS = 3 * 60 * 1000

/** A photo's caption ends at 1024 characters, a message at 4096. */
const NAME_LENGTH = 100

const say = (value: string, length = NAME_LENGTH) =>
  escapeTelegramHtml(truncateText(value, length))

const som = (copy: OwnerCopy, value: number) => copy.money(groupDigits(value))

const tap = (text: string, callback_data: string): InlineButton => ({
  text,
  callback_data,
})

/* ── orders ─────────────────────────────────────────────────────────────── */

export type CardOrder = Pick<
  Doc<"orders">,
  | "number"
  | "status"
  | "items"
  | "promoCode"
  | "discount"
  | "bonusUsed"
  | "monthlyAsk"
  | "deliveryFee"
  | "total"
  | "customerName"
  | "phone"
  | "address"
  | "note"
  | "channel"
  | "cancelledBy"
> & { _id: string; conversationId: string }

export type CardMove = Pick<
  Doc<"ownerBotMoves">,
  "from" | "to" | "userName" | "at"
> | null

export const canUndo = (
  order: Pick<Doc<"orders">, "status">,
  move: CardMove,
  now: number
) => move?.to === order.status && now - move.at < UNDO_MS

export const describeState = (
  copy: OwnerCopy,
  order: Pick<Doc<"orders">, "status" | "cancelledBy">
) =>
  order.status === "cancelled" && order.cancelledBy === "customer"
    ? copy.cancelledByCustomer
    : copy.state[order.status]

export const orderCard = (
  order: CardOrder,
  {
    language,
    move = null,
    shopName,
    canManage,
    isNews = false,
    isAskingToCancel = false,
    now,
  }: {
    language: TeamLanguage
    move?: CardMove
    /** Set for a person who works in several shops. */
    shopName?: string
    canManage: boolean
    /** The first message about it, rather than a look at where it is now. */
    isNews?: boolean
    isAskingToCancel?: boolean
    now: number
  }
): Card => {
  const alert = teamCopy(language)
  const copy = ownerCopy(language)
  const isOpen = order.status === "new" || order.status === "sent"
  const isAsking = isAskingToCancel && isOpen
  const hasMoved = move?.to === order.status
  const title =
    isNews && order.status === "cancelled"
      ? alert.orderCancelled(order.number, order.channel)
      : isNews && order.status === "new"
        ? alert.order(order.number, order.channel)
        : copy.order(order.number)
  const state = isNews
    ? null
    : [
        describeState(copy, order),
        hasMoved ? `${say(move.userName, 60)}, ${clockOf(move.at)}` : null,
      ]
        .filter(Boolean)
        .join(" · ")

  const buttons: InlineButton[][] = []

  if (isAsking) {
    buttons.push([
      tap(copy.cancelYes, `o:x:${order._id}`),
      tap(copy.cancelNo, `o:k:${order._id}`),
    ])
  } else {
    if (canManage && isOpen) {
      buttons.push([
        ...(order.status === "new"
          ? [tap(copy.sentButton, `o:s:${order._id}`)]
          : []),
        tap(copy.deliveredButton, `o:d:${order._id}`),
      ])
      buttons.push([tap(copy.cancelButton, `o:c:${order._id}`)])
    }

    if (canManage && canUndo(order, move, now)) {
      buttons.push([tap(copy.undoButton, `o:u:${order._id}`)])
    }

    buttons.push([
      ...(canManage && isOpen
        ? []
        : [{ text: alert.ordersButton, url: `${getDashboardUrl()}/orders` }]),
      {
        text: alert.openButton,
        url: `${getDashboardUrl()}/conversations/${order.conversationId}`,
      },
    ])
  }

  return {
    html: [
      [shopName ? say(shopName, 60) : null, title, state]
        .filter(Boolean)
        .join("\n"),
      [
        ...order.items.map(
          (item) =>
            `${say(describeLine(item))} — ${som(copy, item.price * item.quantity)}`
        ),
        ...(order.promoCode && order.discount !== undefined
          ? [
              alert.orderDiscount(
                escapeTelegramHtml(order.promoCode),
                som(copy, order.discount)
              ),
            ]
          : []),
        ...(order.bonusUsed
          ? [alert.orderBonus(som(copy, order.bonusUsed))]
          : []),
        alert.orderDelivery(
          order.deliveryFee ? som(copy, order.deliveryFee) : null
        ),
        alert.orderTotal(som(copy, order.total)),
        ...(order.monthlyAsk
          ? [
              alert.orderMonthly(
                order.monthlyAsk.months,
                som(copy, order.monthlyAsk.perMonth)
              ),
            ]
          : []),
      ].join("\n"),
      [
        order.customerName ? say(order.customerName) : null,
        // Telegram makes a phone number in the text one tap to call.
        `📞 ${escapeTelegramHtml(order.phone)}`,
        say(order.address, 300),
        order.note ? say(order.note, 400) : null,
      ]
        .filter(Boolean)
        .join("\n"),
      isAsking ? copy.cancelQuestion : alert.replyHint,
    ].join("\n\n"),
    buttons,
  }
}

/* ── products read from a photo ─────────────────────────────────────────── */

export const draftCard = (
  draft: Pick<
    Doc<"ownerBotDrafts">,
    "name" | "description" | "price" | "priceText" | "sizes" | "status"
  > & { _id: string; productId?: string },
  { language, shopName }: { language: TeamLanguage; shopName?: string }
): Card => {
  const copy = ownerCopy(language)
  const price =
    draft.price === undefined
      ? copy.noPrice
      : [
          `<b>${som(copy, draft.price)}</b>`,
          // Worth checking only where words were turned into a number.
          draft.priceText &&
          draft.priceText.replace(/\D/g, "") !== String(draft.price)
            ? `(${copy.priceReadFrom(say(draft.priceText, 60))})`
            : null,
        ]
          .filter(Boolean)
          .join(" ")
  const isOpen = draft.status === "open"

  return {
    html: [
      [
        shopName ? say(shopName, 60) : null,
        `<b>${say(draft.name, 120)}</b>`,
        price,
        draft.sizes.length
          ? copy.sizes(say(draft.sizes.join(", "), 200))
          : null,
      ]
        .filter(Boolean)
        .join("\n"),
      draft.description ? say(draft.description, 300) : null,
      draft.status === "added"
        ? copy.onSale
        : draft.status === "dropped"
          ? copy.dropped
          : draft.price === undefined
            ? copy.needsPrice
            : copy.notOnSale,
    ]
      .filter(Boolean)
      .join("\n\n"),
    buttons: isOpen
      ? [
          [
            draft.price === undefined
              ? tap(copy.setPriceButton, `d:p:${draft._id}`)
              : tap(copy.addButton, `d:a:${draft._id}`),
          ],
          [
            ...(draft.price === undefined
              ? []
              : [tap(copy.priceButton, `d:p:${draft._id}`)]),
            tap(copy.nameButton, `d:n:${draft._id}`),
          ],
          [tap(copy.dropButton, `d:x:${draft._id}`)],
        ]
      : draft.status === "added" && draft.productId
        ? [[tap(copy.changeButton, `p:m:${draft.productId}`)]]
        : [],
  }
}

/* ── products on the list ───────────────────────────────────────────────── */

type CardProduct = Pick<
  Doc<"products">,
  "name" | "price" | "regularPrice" | "stock" | "options" | "isActive"
> & { _id: string }

/** The parts of a product that have run out, by name. */
export const soldOutOptions = (product: Pick<CardProduct, "options">) =>
  (product.options ?? [])
    .filter((option) => option.stock === 0)
    .map((option) => option.name)

const describeStock = (copy: OwnerCopy, product: CardProduct) => {
  const words = (stock?: number) =>
    stock === undefined
      ? copy.inStock
      : stock > 0
        ? copy.left(stock)
        : copy.soldOut

  return product.options?.length
    ? product.options
        .map((option) => `${say(option.name, 40)}: ${words(option.stock)}`)
        .join("\n")
    : words(product.stock)
}

/** Whether "sold out" would throw away numbers somebody counted. */
export const hasCountedStock = (product: CardProduct) =>
  product.options?.length
    ? product.options.some((option) => (option.stock ?? 0) > 0)
    : (product.stock ?? 0) > 0

export const productCard = (
  product: CardProduct,
  {
    language,
    shopName,
    question,
  }: {
    language: TeamLanguage
    shopName?: string
    question?: "sold_out"
  }
): Card => {
  const copy = ownerCopy(language)
  const hasGaps = product.options?.length
    ? soldOutOptions(product).length > 0
    : product.stock === 0
  const id = product._id

  return {
    html: [
      [
        shopName ? say(shopName, 60) : null,
        `<b>${say(product.name, 120)}</b>`,
        som(copy, product.price),
        product.regularPrice !== undefined
          ? copy.saleOn(som(copy, product.regularPrice))
          : null,
      ]
        .filter(Boolean)
        .join("\n"),
      describeStock(copy, product),
      product.isActive ? null : copy.hidden,
      question === "sold_out" ? copy.soldOutQuestion : null,
    ]
      .filter(Boolean)
      .join("\n\n"),
    buttons:
      question === "sold_out"
        ? [[tap(copy.soldOutYes, `p:x:${id}`), tap(copy.no, `p:o:${id}`)]]
        : [
            [tap(copy.priceButton, `p:p:${id}`)],
            [
              ...(isAvailable(product)
                ? [tap(copy.soldOutButton, `p:z:${id}`)]
                : []),
              ...(hasGaps ? [tap(copy.backButton, `p:b:${id}`)] : []),
            ],
            [
              product.isActive
                ? tap(copy.hideButton, `p:h:${id}`)
                : tap(copy.showButton, `p:v:${id}`),
            ],
          ],
  }
}

export const productList = (
  products: { _id: string; name: string; price: number }[],
  { language, title }: { language: TeamLanguage; title: string }
): Card => {
  const copy = ownerCopy(language)

  return {
    html: title,
    buttons: products.map((product) => [
      tap(
        `${truncateText(product.name, 40)} · ${som(copy, product.price)}`,
        `p:o:${product._id}`
      ),
    ]),
  }
}
