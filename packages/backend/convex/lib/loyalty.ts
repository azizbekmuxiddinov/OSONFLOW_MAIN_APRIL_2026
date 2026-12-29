import { normalizeWords, type ChatLine, type Quote } from "./shop"

/** The sums and the wording rules of cashback, with no database in them. */

export const MIN_PERCENT = 1
export const MAX_PERCENT = 30
export const BONUS_SHARES = [30, 50, 100]
export const EXPIRY_DAYS = [30, 60, 90, 180, 365]
export const MAX_GOES_WITH = 3

const DAY_MS = 24 * 60 * 60 * 1000

/** `percent` of an amount, rounded down to a whole so'm. */
export const shareOf = (amount: number, percent: number) =>
  // Split so that the largest orders stay exact.
  Math.floor(amount / 100) * percent +
  Math.floor(((amount % 100) * percent) / 100)

/** The money the customer really pays for the goods; delivery is not in it. */
export const paidForGoods = (order: {
  subtotal: number
  discount?: number
  bonusUsed?: number
}) =>
  Math.max(
    0,
    order.subtotal - (order.discount ?? 0) - (order.bonusUsed ?? 0)
  )

/**
 * The most cashback this order may be paid with. A promo code comes off the
 * goods first and cashback off what is left, so the two never overlap.
 */
export const bonusLimit = (
  quote: Pick<Quote, "subtotal" | "discount">,
  maxShare: number,
  balance: number
) => Math.min(balance, shareOf(paidForGoods(quote), maxShare))

/** Pays part of a priced order with cashback. */
export const applyBonus = (quote: Quote, bonus: number): Quote =>
  bonus > 0
    ? { ...quote, bonusUsed: bonus, total: quote.total - bonus }
    : quote

/** When what is on a balance ends; never, unless the owner set a number of days. */
export const bonusEndsAt = (
  account: { activeAt: number },
  settings: { expiresAfterDays?: number; countsFrom: number }
) =>
  settings.expiresAfterDays
    ? Math.max(account.activeAt, settings.countsFrom) +
      settings.expiresAfterDays * DAY_MS
    : undefined

/* ── what the customer said about it ────────────────────────────────────── */

const ABOUT_BONUS =
  /ke[shsx]+b[eaio]+k|кешб[еэи]к|кэшб[еэ]к|cash\s?-?back|bonus|бонус/iu
const WITHOUT_BONUS =
  /(?:ke[shsx]+b[eaio]+k|bonus)siz|(?:кешб[еэи]к|бонус)сиз|без\s+(?:кешб|кэшб|бонус)|without\s+(?:the\s+)?(?:cash|bonus)/iu
const NO = /^(yok|yo|kerakmas|kerak emas|net|ne nado|ne nujno|no|nope)( |$)/

export const mentionsBonus = (text: string) => ABOUT_BONUS.test(text)

const lastSaid = (chat: ChatLine[]) => {
  const last = chat[chat.length - 1]

  return last?.role === "user" ? last.text : ""
}

/** The customer has brought cashback up themselves. */
export const customerAskedForBonus = (chat: ChatLine[]) =>
  chat.some((line) => line.role === "user" && mentionsBonus(line.text))

/**
 * The answer to "shall I place it with your cashback?" is no. "No, another
 * address" is not such an answer, so a bare no has to be short.
 */
export const customerRefusesBonus = (chat: ChatLine[], wasOffered: boolean) => {
  const text = lastSaid(chat)
  const words = normalizeWords(text)

  return (
    WITHOUT_BONUS.test(text) ||
    (wasOffered &&
      NO.test(words) &&
      (words.split(" ").length <= 4 || mentionsBonus(text)))
  )
}
