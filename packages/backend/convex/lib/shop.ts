/**
 * The shop's rules with no database in them: how a product is found by the
 * words a customer used, what an order costs, and what has to be true before an
 * order the assistant filled in may be placed.
 *
 * The assistant never decides a price. It names products and amounts; the
 * totals, the stock and the checks below are all worked out here.
 */

import { likeness, readQuery, readWords, type SearchWord } from "./searchWords"

export const MAX_PRODUCTS = 500
export const MAX_PRODUCT_OPTIONS = 30
export const MAX_ORDER_LINES = 20
export const MAX_LINE_QUANTITY = 100
export const MAX_PRICE = 1_000_000_000_000

export type ProductOption = { name: string; stock?: number }

export type ShopProduct = {
  _id: string
  name: string
  description?: string
  /** What is charged now; the two below are only set while a sale is on. */
  price: number
  regularPrice?: number
  saleEndsAt?: number
  stock?: number
  options?: ProductOption[]
  isActive: boolean
}

export type DeliveryRules = {
  deliveryFee?: number
  freeDeliveryFrom?: number
}

export type RequestedLine = {
  product: string
  option?: string
  quantity: number
}

export type OrderLine = {
  productId: string
  name: string
  option?: string
  price: number
  quantity: number
}

/* ── words ──────────────────────────────────────────────────────────────── */

export const CYRILLIC: Record<string, string> = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  д: "d",
  е: "e",
  ё: "yo",
  ж: "j",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "x",
  ц: "s",
  ч: "ch",
  ш: "sh",
  щ: "sh",
  ъ: "",
  ы: "i",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
  ў: "o",
  қ: "k",
  ғ: "g",
  ҳ: "h",
}

/**
 * One spelling for a word however it was typed: the same product is written in
 * Uzbek Latin on the list, in Cyrillic by one customer and without its
 * apostrophes by the next.
 */
export const normalizeWords = (value: string) =>
  value
    .toLowerCase()
    .replace(/[ʻʼ‘’'`´]/g, "")
    .replace(/[а-яёўқғҳ]/g, (letter) => CYRILLIC[letter] ?? letter)
    .replace(/q/g, "k")
    .replace(/w/g, "v")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()

export const tokensOf = (value: string) =>
  normalizeWords(value).split(" ").filter(Boolean)

const commonPrefix = (left: string, right: string) => {
  let index = 0
  while (index < left.length && left[index] === right[index]) index += 1
  return index
}

/** How well one word matches another, allowing for the endings Uzbek adds. */
const wordMatch = (wanted: string, word: string) => {
  if (wanted === word) return 1
  // Numbers are sizes and models: 42 is not 420.
  if (/^\d+$/.test(wanted) || /^\d+$/.test(word)) return 0
  const shared = commonPrefix(wanted, word)
  if (shared >= 3 && (shared === wanted.length || shared === word.length)) {
    return 0.8
  }
  return shared >= 4 && shared / Math.max(wanted.length, word.length) >= 0.6
    ? 0.5
    : 0
}

export const bestMatch = (wanted: string, words: string[]) =>
  words.reduce((best, word) => Math.max(best, wordMatch(wanted, word)), 0)

type Searchable = {
  name: string
  description?: string | null
  options?: Array<{ name: string }>
}

const nearest = (
  wanted: SearchWord,
  words: SearchWord[],
  options?: { withTypos: boolean }
) =>
  words.reduce(
    (best, word) => Math.max(best, likeness(wanted, word, options)),
    0
  )

const scoreWords = (wanted: SearchWord[], product: Searchable) => {
  const name = readWords(normalizeWords(product.name))
  const rest = readWords(
    normalizeWords(
      [
        product.description ?? "",
        ...(product.options ?? []).map((option) => option.name),
      ].join(" ")
    )
  )

  return wanted.reduce(
    (score, word) =>
      score +
      nearest(word, name) * 3 +
      // A long text has a word close to almost anything.
      nearest(word, rest, { withTypos: false }),
    0
  )
}

export const scoreProduct = (product: Searchable, query: string) =>
  scoreWords(readQuery(normalizeWords(query)), product)

/** A match this much weaker than the best one is only noise under it. */
const WORTH_SHOWING = 0.4

/**
 * Best first. Endings, wrong letters, the other alphabet and the other
 * language are allowed for (see lib/searchWords.ts); the word as it is written
 * on the list always comes before a guess.
 */
export const searchProducts = <T extends Searchable>(
  products: T[],
  query: string,
  /** From 0 to 1: how close to the best match the others have to come. */
  worthShowing = WORTH_SHOWING
): T[] => {
  const wanted = readQuery(normalizeWords(query))
  const scored = products
    .map((product) => ({ product, score: scoreWords(wanted, product) }))
    .filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score)

  return scored
    .filter(({ score }) => score >= scored[0]!.score * worthShowing)
    .map(({ product }) => product)
}

/**
 * The one product a name stands for, or the ones it could stand for. An order
 * is never placed on a guess between two.
 */
export const resolveProduct = <T extends ShopProduct>(
  products: T[],
  name: string
): { product: T } | { candidates: T[] } => {
  const wanted = normalizeWords(name)
  const exact = products.filter((item) => normalizeWords(item.name) === wanted)

  if (exact.length === 1) return { product: exact[0]! }
  if (exact.length > 1) return { candidates: exact }

  const words = wanted.split(" ").filter(Boolean)
  const complete = products.filter((item) => {
    const itemWords = tokensOf(item.name)
    return (
      words.length > 0 && words.every((word) => bestMatch(word, itemWords) > 0)
    )
  })

  if (complete.length === 1) return { product: complete[0]! }

  // Another alphabet, language or a wrong letter, where only one product has
  // all of it: the customer still sees its full name before they agree.
  if (complete.length === 0) {
    const asked = readQuery(wanted)
    const close = products.filter((item) => {
      const itemWords = readWords(
        normalizeWords(
          [item.name, ...(item.options ?? []).map(({ name }) => name)].join(" ")
        )
      )
      return (
        asked.length > 0 &&
        asked.every((word) => nearest(word, itemWords) >= 0.6)
      )
    })

    if (close.length === 1) return { product: close[0]! }
  }

  return {
    candidates: (complete.length
      ? complete
      : searchProducts(products, name)
    ).slice(0, 5),
  }
}

/* ── money and stock ────────────────────────────────────────────────────── */

export const groupDigits = (value: number) =>
  Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ")

export const formatSom = (value: number) => `${groupDigits(value)} so'm`

export const isAvailable = (product: ShopProduct) =>
  product.options?.length
    ? product.options.some((option) => option.stock !== 0)
    : product.stock !== 0

const stockWords = (stock?: number) =>
  stock === undefined ? "in stock" : stock > 0 ? `${stock} left` : "sold out"

/**
 * One product as the assistant reads it. A sale price comes with the finished
 * words for it, because the small model mixes up which price is the old one.
 */
export const describeProduct = (
  product: ShopProduct,
  {
    withDetails = true,
    saleWords,
  }: { withDetails?: boolean; saleWords?: string } = {}
) => {
  const parts = [
    `${product.name} — ${formatSom(product.price)}${saleWords ? ` ON SALE, write its price as "${saleWords}"` : ""}`,
  ]

  if (product.options?.length) {
    parts.push(
      `options: ${product.options
        .map((option) => `${option.name} (${stockWords(option.stock)})`)
        .join(", ")}`
    )
  } else {
    parts.push(stockWords(product.stock))
  }

  if (withDetails && product.description) {
    parts.push(product.description.replace(/\s+/g, " ").slice(0, 400))
  }

  return parts.join("; ")
}

export const deliveryFeeFor = (subtotal: number, rules: DeliveryRules) => {
  const fee = rules.deliveryFee ?? 0
  return rules.freeDeliveryFrom !== undefined &&
    subtotal >= rules.freeDeliveryFrom
    ? 0
    : fee
}

/** What a promo code takes off: a share of the goods, or a fixed amount. */
export type Discount = {
  code: string
  kind: "percent" | "fixed"
  value: number
}

/**
 * The so'm a discount takes off these goods. It is taken off the goods only
 * and never exceeds them, so the customer always pays at least the delivery.
 */
export const discountFor = (
  subtotal: number,
  { kind, value }: Pick<Discount, "kind" | "value">
) =>
  Math.max(
    0,
    Math.min(
      subtotal,
      kind === "fixed"
        ? Math.round(value)
        : // Split so that the largest orders stay exact.
          Math.floor(subtotal / 100) * value +
            Math.round(((subtotal % 100) * value) / 100)
    )
  )

export type Quote = {
  lines: OrderLine[]
  subtotal: number
  deliveryFee: number
  total: number
  /** Set together, only when a promo code was applied. */
  discount?: number
  promoCode?: string
  /** Cashback the customer pays with, already taken off `total`. */
  bonusUsed?: number
}

/**
 * Takes a promo code off a priced order. Free delivery was judged on the full
 * price of the goods and stays that way: using a code must never make an order
 * more expensive.
 */
export const applyDiscount = (quote: Quote, rule: Discount): Quote => {
  const discount = discountFor(quote.subtotal, rule)

  return {
    ...quote,
    discount,
    promoCode: rule.code,
    total: quote.subtotal - discount + quote.deliveryFee,
  }
}

/**
 * Prices a requested order from the product list. Anything that stops it —
 * an unknown product, a missing size, too few left — comes back as a sentence
 * the assistant can act on.
 */
export const quoteOrder = <T extends ShopProduct>(
  products: T[],
  requested: RequestedLine[],
  rules: DeliveryRules,
  discount?: Discount
): { quote: Quote } | { problems: string[] } => {
  const problems: string[] = []
  const lines = new Map<string, OrderLine & { available?: number }>()

  if (requested.length === 0) {
    return { problems: ["No products were given."] }
  }

  if (requested.length > MAX_ORDER_LINES) {
    return {
      problems: [`An order can hold at most ${MAX_ORDER_LINES} products.`],
    }
  }

  for (const request of requested) {
    const found = resolveProduct(products, request.product)

    if (!("product" in found)) {
      problems.push(
        found.candidates.length
          ? `"${request.product}" could be: ${found.candidates
              .map((item) => item.name)
              .join(" / ")}. Ask which one.`
          : `"${request.product}" is not on the product list.`
      )
      continue
    }

    const { product } = found
    const quantity = request.quantity

    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > MAX_LINE_QUANTITY
    ) {
      problems.push(
        `The amount of ${product.name} must be between 1 and ${MAX_LINE_QUANTITY}.`
      )
      continue
    }

    let option: ProductOption | undefined

    if (product.options?.length) {
      const wanted = normalizeWords(request.option ?? "")
      const choices = product.options
        .filter((item) => item.stock !== 0)
        .map((item) => item.name)
        .join(", ")
      option = wanted
        ? product.options.find((item) => normalizeWords(item.name) === wanted)
        : undefined

      if (!option) {
        problems.push(
          choices
            ? `${product.name} needs an option${request.option ? ` ("${request.option}" is not one of them)` : ""}. Available: ${choices}. Ask which one.`
            : `${product.name} is sold out.`
        )
        continue
      }
    }

    const available = option ? option.stock : product.stock
    const key = `${product._id}:${option?.name ?? ""}`
    const line = lines.get(key)

    lines.set(key, {
      productId: product._id,
      name: product.name,
      ...(option ? { option: option.name } : {}),
      price: product.price,
      quantity: (line?.quantity ?? 0) + quantity,
      available,
    })
  }

  for (const line of lines.values()) {
    const label = line.option ? `${line.name} (${line.option})` : line.name

    if (line.available !== undefined && line.quantity > line.available) {
      problems.push(
        line.available > 0
          ? `Only ${line.available} of ${label} left; the customer asked for ${line.quantity}.`
          : `${label} is sold out.`
      )
    } else if (line.quantity > MAX_LINE_QUANTITY) {
      problems.push(`At most ${MAX_LINE_QUANTITY} of ${label} per order.`)
    }
  }

  if (problems.length > 0) {
    return { problems }
  }

  const orderLines = Array.from(lines.values()).map(
    ({ available: _available, ...line }) => line
  )
  const subtotal = orderLines.reduce(
    (sum, line) => sum + line.price * line.quantity,
    0
  )
  const deliveryFee = deliveryFeeFor(subtotal, rules)
  const quote = {
    lines: orderLines,
    subtotal,
    deliveryFee,
    total: subtotal + deliveryFee,
  }

  return { quote: discount ? applyDiscount(quote, discount) : quote }
}

export const describeLine = (line: {
  name: string
  option?: string
  quantity: number
}) => `${line.quantity} × ${line.name}${line.option ? ` (${line.option})` : ""}`

export const describeQuote = (quote: Quote) =>
  [
    ...quote.lines.map(
      (line) =>
        `${describeLine(line)} = ${formatSom(line.price * line.quantity)}`
    ),
    ...(quote.discount === undefined
      ? []
      : [
          `Discount with code ${quote.promoCode}: -${formatSom(quote.discount)}`,
        ]),
    ...(quote.bonusUsed
      ? [`Paid with cashback: -${formatSom(quote.bonusUsed)}`]
      : []),
    `Delivery: ${quote.deliveryFee ? formatSom(quote.deliveryFee) : "free"}`,
    `Total: ${formatSom(quote.total)}`,
  ].join("\n")

/* ── what the customer really said ──────────────────────────────────────── */

export type ChatLine = {
  role: "user" | "assistant"
  text: string
  /** Which exchange it belongs to: a question and its answers share one. */
  turn?: number
}

const digitsOf = (value: string) => value.replace(/\D/g, "")

export const normalizePhone = (value: string) => {
  const digits = digitsOf(value)

  if (digits.length < 7 || digits.length > 15) {
    return null
  }

  // A local Uzbek number written without its country code.
  if (digits.length === 9) return `+998${digits}`

  return digits.length > 9 ? `+${digits}` : digits
}

/** The last phone number the customer typed, if there is one. */
export const phoneGiven = (chat: ChatLine[]) => {
  for (const line of [...chat].reverse()) {
    const [number] =
      line.role === "user"
        ? (line.text.match(/\+?\d(?:[\s()-]*\d){8,}/g) ?? [])
        : []

    if (number) {
      return normalizePhone(number)
    }
  }

  return null
}

/** The customer typed this number themselves; models fill gaps with samples. */
export const customerGavePhone = (phone: string, chat: ChatLine[]) => {
  const tail = digitsOf(phone).slice(-7)

  return (
    tail.length === 7 &&
    chat.some(
      (line) => line.role === "user" && digitsOf(line.text).includes(tail)
    )
  )
}

const NOT_A_NAME =
  /^(tel|telefon\w*|telfon\w*|phone|number|nomer\w*|rakam\w*|mobil\w*|mening|menga|moy|my|ha|xa|da|yes|ok|salom|assalomu|alaykum|zdravstvuyte|privet|hello|hi|manzil\w*|adres\w*|address)$/

/**
 * "Bekzod 90 998 88 77": the name written right next to the phone number, for
 * when the assistant forgets to pass it on. Empty when it is not clear.
 */
export const nameBesidePhone = (
  phone: string,
  chat: ChatLine[],
  address = ""
) => {
  const tail = digitsOf(phone).slice(-7)
  const line = [...chat]
    .reverse()
    .find(({ role, text }) => role === "user" && digitsOf(text).includes(tail))
  const written = line?.text.match(/\+?\d(?:[\s()-]*\d){6,}/g) ?? []
  const number = written.find((item) => digitsOf(item).endsWith(tail))

  if (!line || !number) {
    return ""
  }

  const at = line.text.indexOf(number)
  const word = "\\p{Lu}[\\p{L}'ʻʼ‘’`]+"
  const name =
    new RegExp(`(?:^|[,.;!\\n])\\s*(${word}(?: ${word})?)[\\s,:-]*$`, "u").exec(
      line.text.slice(0, at)
    )?.[1] ??
    new RegExp(`^[\\s,;-]*(${word}(?: ${word})?)[\\s.!]*$`, "u").exec(
      line.text.slice(at + number.length)
    )?.[1] ??
    ""
  const words = tokensOf(name)
  const place = tokensOf(address)

  return words.some((item) => NOT_A_NAME.test(item) || place.includes(item))
    ? ""
    : name
}

/** At least one real word of the address came from the customer. */
export const customerGaveAddress = (address: string, chat: ChatLine[]) => {
  const said = new Set(
    chat
      .filter((line) => line.role === "user")
      .flatMap((line) => tokensOf(line.text))
  )
  const words = tokensOf(address).filter(
    (word) => word.length >= 3 || /\d/.test(word)
  )

  return words.some((word) => bestMatch(word, Array.from(said)) > 0)
}

const YES =
  /^(ha+|xa+|hop|xop|bopti|mayli|albatta|togri|roziman|buladi|boladi|tasdikla\w*|yozing|yozavering|da|aga|ok|okay|okey|davay\w*|konechno|verno|soglas\w*|xorosho|podtverj\w*|oformlyay\w*|zapis[iy]vay\w*|yes|yeah|yep|sure|correct|confirm\w*)( |$)/
/** Something else follows the yes, so it is not a yes to all of it. */
const CHANGES =
  /(^| )(lekin|ammo|fakat|yok|emas|boshka\w*|uzgar\w*|ozgar\w*|kerakmas|kushi\w*|koshi\w*|yana|no|ne|tolko|drug\w*|izmeni\w*|dobav\w*|eshy?[eo]|but|not|only|except|instead|change\w*|add|also)( |$)/

/**
 * The customer's last message is a plain yes. The assistant is meant to say so
 * itself, but it often checks again instead, and the customer would be asked
 * to confirm the same thing over and over.
 */
export const customerSaidYes = (chat: ChatLine[]) => {
  const last = chat[chat.length - 1]

  if (last?.role !== "user" || last.text.trim().endsWith("?")) {
    return false
  }

  const words = normalizeWords(last.text)

  return (
    YES.test(words) &&
    !CHANGES.test(words) &&
    !/\d/.test(words) &&
    words.split(" ").length <= 7
  )
}

/** The last thing the assistant wrote, with what the customer said to it. */
export const lastExchange = (chat: ChatLine[]) => {
  const at = chat.map((line) => line.role).lastIndexOf("assistant")

  return at < 0 ? [] : chat.slice(at)
}

const SIZE_WORDS =
  /^(razmer\w*|ulcham\w*|olcham\w*|size\w*|rang\w*|tsvet\w*|svet\w*)$/

/**
 * The size or variant meant: what the assistant passed on, written the way the
 * list has it, or else the one the customer last named. "42 razmer" is 42.
 * Null when it takes asking.
 */
export const chooseOption = (
  options: ProductOption[],
  wanted: string | undefined,
  chat: ChatLine[]
): string | null => {
  const only = (found: ProductOption[]) =>
    found.length === 1 ? found[0]!.name : null
  const isIn = (option: ProductOption, words: string[]) => {
    const parts = tokensOf(option.name)
    return parts.length > 0 && parts.every((part) => words.includes(part))
  }

  if (wanted?.trim()) {
    const exact = options.filter(
      (item) => normalizeWords(item.name) === normalizeWords(wanted)
    )

    return only(
      exact.length
        ? exact
        : options.filter((item) => isIn(item, tokensOf(wanted)))
    )
  }

  for (const line of [...chat].reverse()) {
    if (line.role !== "user") {
      continue
    }

    // A phone number or a house number is not a size.
    const words = tokensOf(
      line.text
        .replace(/\+?\d(?:[\s()-]*\d){6,}/g, " ")
        // "Ok" is not "oq", though both are spelled the same below.
        .replace(/(^|[^\p{L}])(ok|ок)(?!\p{L})/giu, "$1 ")
    )
    const named = options.filter((item) => {
      const parts = tokensOf(item.name)

      if (!isIn(item, words)) {
        return false
      }
      if (parts.some((part) => part.length >= 3 && !/\d/.test(part))) {
        return true
      }

      const at = words.indexOf(parts[0]!)

      return (
        words.length === parts.length ||
        SIZE_WORDS.test(words[at - 1] ?? "") ||
        SIZE_WORDS.test(words[at + parts.length] ?? "")
      )
    })

    if (named.length > 0) {
      // "41 or 42" is still a question.
      return only(options.filter((item) => isIn(item, words)))
    }
  }

  return null
}

const joinDigits = (text: string) =>
  text.replace(/(\d)[\s.,'’_](?=\d{3}(?!\d))/gu, "$1")

const SOM = "(?:\\s*(?:so.?m|сум|сўм|sum))?"
/** What a product used to cost, said next to what it costs on sale. */
const OLD_PRICES = [
  new RegExp(`\\d+${SOM}[*_~\\s]*(?:o.?rniga|ўрнига|урнига|emas)`, "giu"),
  /(?:вместо|instead of|~~)[*_\s]*\d+/giu,
  /(?:eski|oldingi|avvalgi|odatdagi|эски|олдинги|аввалги|обычн\p{L}*|стар\p{L}+|прежн\p{L}+|раньше|было|normal\p{L}*|regular\p{L}*|usual\p{L}*|old|was|before)[^\d.\n]{0,24}\d+/giu,
]

export const namesOldPrice = (text: string) =>
  OLD_PRICES.some((pattern) => joinDigits(text).search(pattern) >= 0)

/**
 * The assistant told the customer this exact total, and they answered since.
 * "Yes" only means something once there was a price to say yes to.
 */
export const customerSawTotal = (total: number, chat: ChatLine[]) => {
  const lastCustomerLine = chat.map((line) => line.role).lastIndexOf("user")
  const plain = String(Math.round(total))
  const short = total % 1000 === 0 ? String(total / 1000) : null

  return chat
    .slice(0, Math.max(0, lastCustomerLine))
    .filter((line) => line.role === "assistant")
    .slice(-4)
    .some((line) => {
      // Seeing the old price crossed out is not agreeing to pay it.
      const text = OLD_PRICES.reduce(
        (current, pattern) => current.replace(pattern, " "),
        joinDigits(line.text)
      )

      // A code can bring the total to nothing, and a bare 0 is in many numbers.
      if (total === 0) {
        return /(?<![\d.,])0\W{0,4}(?:so|сум|сўм|sum)/iu.test(text)
      }

      return (
        new RegExp(`(?<!\\d)${plain}(?!\\d)`).test(text) ||
        (short !== null &&
          new RegExp(
            `(?<!\\d)${short}\\s?(?:ming|минг|тыс|k\\b|к(?![а-яё]))`,
            "i"
          ).test(text))
      )
    })
}

/* ── photos in replies ──────────────────────────────────────────────────── */

const MARKDOWN_PHOTO = /!\[[^\]]*\]\((https?:\/\/[^\s)]+)\)/g

/**
 * The website chat draws a Markdown photo itself. A messaging app would show
 * the raw link, so there the photo is taken out and sent as a photo.
 */
export const splitReplyPhotos = (reply: string) => {
  const photos = Array.from(
    new Set(Array.from(reply.matchAll(MARKDOWN_PHOTO), (match) => match[1]!))
  ).slice(0, 3)

  return {
    photos,
    text: photos.length
      ? reply
          .replace(MARKDOWN_PHOTO, "")
          .replace(/[ \t]+\n/g, "\n")
          .replace(/\n{3,}/g, "\n\n")
          .trim()
      : reply,
  }
}
