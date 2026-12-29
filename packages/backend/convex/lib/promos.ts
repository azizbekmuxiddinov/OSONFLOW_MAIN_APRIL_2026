import { CYRILLIC, formatSom, type ChatLine } from "./shop"

/**
 * The rules of promo codes with no database in them: when two spellings are
 * the same code, whether the customer really typed one, and why a code cannot
 * be used on an order. What a code takes off is worked out in lib/shop.ts.
 */

export const MAX_PROMO_CODES = 200
export const MAX_CODE_LENGTH = 20
export const MIN_KEY_LENGTH = 3
export const MAX_USES = 1_000_000

/** A code that ended this long ago is no longer worth a line of prompt. */
export const ENDED_GRACE_MS = 30 * 24 * 60 * 60 * 1000

export type PromoRules = {
  code: string
  minOrder?: number
  endsAt?: number
  maxUses?: number
  oncePerCustomer: boolean
  isActive: boolean
  usedCount: number
}

/* ── one spelling ───────────────────────────────────────────────────────── */

/** Cyrillic capitals that look exactly like a Latin one. */
const LOOK_ALIKES: Record<string, string> = {
  А: "A",
  В: "B",
  Е: "E",
  К: "K",
  М: "M",
  Н: "H",
  О: "O",
  Р: "P",
  С: "C",
  Т: "T",
  У: "Y",
  Х: "X",
  І: "I",
  Ј: "J",
  Ѕ: "S",
}

const CYRILLIC_LETTER = /\p{Script=Cyrillic}/gu

const tidy = (value: string) =>
  value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "")

const bySight = (value: string) =>
  tidy(
    value.replace(CYRILLIC_LETTER, (letter) => LOOK_ALIKES[letter] ?? letter)
  )

const bySound = (value: string) =>
  tidy(
    value.replace(CYRILLIC_LETTER, (letter) =>
      letter === "Қ" ? "q" : (CYRILLIC[letter.toLowerCase()] ?? letter)
    )
  )

const capitals = (value: string) => value.normalize("NFC").toUpperCase()

/**
 * Every key a typed code could stand for. On a flyer САLE is read by its shape;
 * somebody writing ЯНГИ10 means the sound. Shape comes first.
 */
export const promoKeys = (typed: string) => {
  const value = capitals(typed)
  const isReadByShape = (value.match(CYRILLIC_LETTER) ?? []).every(
    (letter) => letter in LOOK_ALIKES
  )

  return Array.from(
    new Set([...(isReadByShape ? [bySight(value)] : []), bySound(value)])
  )
}

/** The key a code is stored and kept unique under. */
export const promoKey = (code: string) => promoKeys(code)[0] ?? ""

/** A code as the owner sees it: capitals, no spaces. */
export const cleanCode = (value: string) => capitals(value).replace(/\s+/g, "")

export const isUsableCode = (code: string) =>
  code.length <= MAX_CODE_LENGTH &&
  /^[\p{L}\p{N}_-]+$/u.test(code) &&
  promoKey(code).length >= MIN_KEY_LENGTH &&
  // Digits alone would match prices, sizes and phone numbers.
  /\p{L}/u.test(code)

/* ── what the customer typed ────────────────────────────────────────────── */

/** Endings Uzbek glues onto a word: "YANGI10ni qo'shing". */
const ENDING = /^(?:ni|ning|ga|da|dan|dagi|li|mi|ku|chi)$/

const typedKeys = (text: string) => {
  const words = text.split(/[^\p{L}\p{N}\p{M}'’‘ʻʼ`_-]+/u).filter(Boolean)

  // "YANGI 10" is the same code typed with a space.
  return words.flatMap((_, index) =>
    [1, 2, 3].flatMap((size) =>
      index + size <= words.length
        ? promoKeys(words.slice(index, index + size).join(""))
        : []
    )
  )
}

const textHasKey = (text: string, keys: string[]) =>
  typedKeys(text).some((typed) =>
    keys.some(
      (key) =>
        key.length >= MIN_KEY_LENGTH &&
        typed.startsWith(key) &&
        (typed === key || ENDING.test(typed.slice(key.length)))
    )
  )

/** The code came from the customer, not from the assistant's imagination. */
export const customerTypedCode = (code: string, chat: ChatLine[]) => {
  const keys = promoKeys(code)

  return chat.some(
    (line) => line.role === "user" && textHasKey(line.text, keys)
  )
}

const CODE_TALK =
  /promo|промо|купон|kupon|coupon|скидк|chegirma|чегирма|discount|(?<!\p{L})(?:kod|код|code)/iu

/** A code won on the website, K7M4-QX9P, with or without its dash. */
const WON_CODE =
  /(?<![\p{L}\p{N}])(?:[\p{L}\p{N}]{4}[-–][\p{L}\p{N}]{4}|(?=\p{L}*\d)[\p{L}\p{N}]{8})(?![\p{L}\p{N}])/u

/** An answer about somebody's code must not be saved for the next customer. */
export const mentionsPromoCode = (text: string, keys: string[]) =>
  keys.length > 0 &&
  (CODE_TALK.test(text) || WON_CODE.test(text) || textHasKey(text, keys))

/* ── whether it can be used ─────────────────────────────────────────────── */

export const unknownCode = (typed: string) =>
  `"${typed.slice(0, 40)}" is not a working promo code.`

/** Why this code cannot be used on this order, or null when it can. */
export const promoProblem = (
  promo: PromoRules,
  {
    typed,
    subtotal,
    now,
    usedByCustomer,
  }: { typed: string; subtotal: number; now: number; usedByCustomer: boolean }
) => {
  if (!promo.isActive) {
    return unknownCode(typed)
  }

  if (promo.endsAt !== undefined && now >= promo.endsAt) {
    return `The promo code ${promo.code} has ended.`
  }

  if (promo.oncePerCustomer && usedByCustomer) {
    return `This customer has already used the promo code ${promo.code}, and it works once per customer.`
  }

  if (promo.maxUses !== undefined && promo.usedCount >= promo.maxUses) {
    return `The promo code ${promo.code} has been used up.`
  }

  if (promo.minOrder !== undefined && subtotal < promo.minOrder) {
    return `The promo code ${promo.code} works from ${formatSom(promo.minOrder)} of products; this order has ${formatSom(subtotal)}.`
  }

  return null
}

/**
 * The customer answered after the assistant showed them this total. Once a
 * code has come up there are two totals in the chat, and the full price can
 * also stand there as the price of the goods, so an older mention is not
 * enough.
 */
export const answeredAfterQuote = (
  shown: { total: number; turn: number },
  total: number,
  chat: ChatLine[]
) => shown.total === total && lastCustomerTurn(chat) > shown.turn

export const lastCustomerTurn = (chat: ChatLine[]) =>
  chat.reduce(
    (last, line) =>
      line.role === "user" ? Math.max(last, line.turn ?? 0) : last,
    0
  )

/** The chat from the exchange in which a total was handed over. */
export const chatSinceQuote = (shown: { turn: number }, chat: ChatLine[]) =>
  chat.filter((line) => line.role === "user" || (line.turn ?? 0) >= shown.turn)
