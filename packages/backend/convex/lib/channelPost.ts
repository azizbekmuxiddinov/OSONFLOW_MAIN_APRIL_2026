import type { OrderUpdateLanguage } from "./orderUpdates"
import { isDiscounted, priceNow, type SaleFields } from "./sale"
import { groupDigits } from "./shop"

/**
 * A product as a post in the shop's channel. The dashboard draws the same parts
 * it is sent from, so what the owner sees is what goes out.
 */

/** Telegram allows 1024 under a photo; this leaves room for everything else. */
export const MAX_POST_WORDS = 400
const MAX_OPTIONS_LENGTH = 300

const WORDS = {
  uz: {
    som: "so'm",
    price: "Narxi",
    available: "Bor",
    soldOut: "Tugadi",
    offSale: "Hozir sotuvda yo'q",
    order: "Buyurtma berish",
    ask: "Nechta kerakligini yozing, buyurtmani shu yerda qabul qilamiz.",
    askOption:
      "Qaysi biri va nechta kerakligini yozing, buyurtmani shu yerda qabul qilamiz.",
    askOnly: "Savolingiz bo'lsa, shu yerga yozing.",
    gone: "Bu mahsulot hozircha tugagan. Shunga o'xshashi kerak bo'lsa, yozing.",
  },
  ru: {
    som: "сум",
    price: "Цена",
    available: "Есть",
    soldOut: "Закончилось",
    offSale: "Сейчас не продаётся",
    order: "Заказать",
    ask: "Напишите, сколько вам нужно, и мы примем заказ прямо здесь.",
    askOption:
      "Напишите, какой вариант и сколько вам нужно, и мы примем заказ прямо здесь.",
    askOnly: "Если есть вопросы, напишите сюда.",
    gone: "Этот товар пока закончился. Напишите, если нужен похожий.",
  },
  en: {
    som: "so'm",
    price: "Price",
    available: "Available",
    soldOut: "Sold out",
    offSale: "Not on sale now",
    order: "Order",
    ask: "Tell us how many you need and we'll take the order right here.",
    askOption:
      "Tell us which one and how many you need, and we'll take the order right here.",
    askOnly: "If you have a question, write to us here.",
    gone: "This one is sold out for now. Write to us if you'd like something similar.",
  },
} as const

export type PostedProduct = SaleFields & {
  name: string
  stock?: number
  options?: Array<{ name: string; stock?: number }>
  isActive: boolean
}

export type PostParts = {
  /** Said above everything when it cannot be bought. */
  notice: string | null
  name: string
  priceLabel: string
  price: string | null
  oldPrice: string | null
  optionsLabel: string
  options: string | null
  words: string | null
  /** Null when there is nothing to order. */
  button: string | null
}

const optionsLeft = (product: PostedProduct) => {
  const names = (product.options ?? [])
    .filter((option) => option.stock !== 0)
    .map((option) => option.name)
  let line = ""

  for (const name of names) {
    const next = line ? `${line}, ${name}` : name

    if (next.length > MAX_OPTIONS_LENGTH) {
      return `${line}…`
    }

    line = next
  }

  return line || null
}

export const isOrderable = (product: PostedProduct) =>
  product.isActive &&
  (product.options?.length
    ? product.options.some((option) => option.stock !== 0)
    : product.stock !== 0)

/** `product` is null once it has been deleted from the shop. */
export const postParts = (
  stored: PostedProduct | null,
  args: { name: string; language: OrderUpdateLanguage; words?: string }
): PostParts => {
  const copy = WORDS[args.language]
  const product = stored && priceNow(stored)
  const isOpen = product !== null && isOrderable(product)
  const money = (value: number) => `${groupDigits(value)} ${copy.som}`

  return {
    notice: isOpen ? null : product?.isActive ? copy.soldOut : copy.offSale,
    name: product?.name ?? args.name,
    priceLabel: copy.price,
    price: product?.isActive ? money(product.price) : null,
    oldPrice:
      isOpen && isDiscounted(product)
        ? groupDigits(product.regularPrice)
        : null,
    optionsLabel: copy.available,
    options: isOpen ? optionsLeft(product) : null,
    words: args.words?.trim() || null,
    button: isOpen ? copy.order : null,
  }
}

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

export const postHtml = (parts: PostParts) =>
  [
    parts.notice && `<b>${escape(parts.notice)}</b>`,
    `<b>${escape(parts.name)}</b>`,
    parts.price &&
      `${parts.priceLabel}: ${parts.oldPrice ? `<s>${parts.oldPrice}</s> ` : ""}${parts.price}`,
    parts.options && `${parts.optionsLabel}: ${escape(parts.options)}`,
    parts.words && `\n${escape(parts.words)}`,
  ]
    .filter(Boolean)
    .join("\n")

/** What the bot answers when the button of a post opened the chat with it. */
export const chatAfterPost = (
  product: PostedProduct,
  language: OrderUpdateLanguage,
  takesOrders: boolean
) => {
  const copy = WORDS[language]
  const parts = postParts(product, { name: product.name, language })

  if (!parts.button) {
    return `${parts.name}\n${copy.gone}`
  }

  return [
    `**${parts.name}**`,
    `${parts.priceLabel}: ${parts.price}`,
    parts.options && `${parts.optionsLabel}: ${parts.options}`,
    `\n${!takesOrders ? copy.askOnly : parts.options ? copy.askOption : copy.ask}`,
  ]
    .filter(Boolean)
    .join("\n")
}

/* ── the button's address ───────────────────────────────────────────────── */

/**
 * What a post's button passes on: the product and the post it was under. Only
 * these characters are allowed there, and 64 of them in a link to a chat.
 */
export const startParameter = (productId: string, code: string) =>
  `p_${productId}_${code}`

export const readStartParameter = (value: string | null | undefined) => {
  const found = value?.match(/^p_([a-z0-9]{20,40})_([a-z0-9]{8,16})$/)

  return found ? { productId: found[1]!, code: found[2]! } : null
}

export type OrderPlace =
  | { kind: "telegram_shop"; bot: string }
  | { kind: "page"; url: string }
  | { kind: "chat"; bot: string }
  | { kind: "none" }

/**
 * A channel's buttons may only be ordinary links: Telegram opens a page inside
 * itself from there through the bot's own link and in no other way.
 */
export const orderLink = (
  place: OrderPlace,
  productId: string,
  code: string
): string | null => {
  const start = startParameter(productId, code)

  return place.kind === "telegram_shop"
    ? `https://t.me/${place.bot}?startapp=${start}`
    : place.kind === "chat"
      ? `https://t.me/${place.bot}?start=${start}`
      : place.kind === "page"
        ? `${place.url}?p=${productId}&from=${code}`
        : null
}
