import type { Doc } from "../_generated/dataModel"

/** The rules of website offers with no database in them. */

export const MAX_OFFERS = 20
export const MAX_SLICES = 8
export const MIN_SLICES = 3
export const MAX_PRIZE_LIMIT = 10_000
export const CODE_DAYS = 14
export const QUIET_DAYS = 7
export const ARRIVAL_WINDOW_MS = 3 * 24 * 60 * 60 * 1000
export const STATS_DAYS = 30

export type OfferPrize = NonNullable<Doc<"siteOffers">["prizes"]>[number]

const DAY_MS = 24 * 60 * 60 * 1000
const TASHKENT_MS = 5 * 60 * 60 * 1000

/** A moment as a calendar day in Uzbekistan: 2026-12-31. */
export const dayInTashkent = (at: number) =>
  new Date(at + TASHKENT_MS).toISOString().slice(0, 10)

/** The end of the day `days` from now, so "until 11 January" is the whole day. */
export const endOfDayAfter = (now: number, days: number) =>
  Date.parse(`${dayInTashkent(now + days * DAY_MS)}T00:00:00+05:00`) + DAY_MS

/** Even odds for every number below `max`, from the system's secure source. */
export const randomBelow = (max: number) => {
  const limit = Math.floor(2 ** 32 / max) * max
  const box = new Uint32Array(1)

  do {
    crypto.getRandomValues(box)
  } while (box[0]! >= limit)

  return box[0]! % max
}

/** No 0/O, 1/I/L, 5/S or 8/B: these are read out and typed on phones. */
const CODE_LETTERS = "ACDEFGHJKMNPQRTUVWXYZ"
const CODE_SIGNS = `${CODE_LETTERS}234679`

/** K7M4-QX9P. Starts with a letter, or it would read as a price. */
export const makePrizeCode = () => {
  const signs = Array.from({ length: 7 }, () =>
    CODE_SIGNS.charAt(randomBelow(CODE_SIGNS.length))
  ).join("")

  return `${CODE_LETTERS.charAt(randomBelow(CODE_LETTERS.length))}${signs.slice(0, 3)}-${signs.slice(3)}`
}

export const noLuckChance = (prizes: OfferPrize[]) =>
  Math.max(0, 100 - prizes.reduce((sum, prize) => sum + prize.chance, 0))

/** Prizes still on the wheel. */
export const prizesLeft = (offer: Doc<"siteOffers">) =>
  (offer.prizes ?? []).filter((prize) => !offer.goneIds?.includes(prize.id))

/**
 * Which prize a roll lands on, null for no luck. A prize that has run out
 * leaves the wheel, and the others keep their odds against each other.
 */
export const drawPrize = (
  offer: Doc<"siteOffers">,
  roll: (max: number) => number = randomBelow
): OfferPrize | null => {
  const prizes = prizesLeft(offer)
  const none = noLuckChance(offer.prizes ?? [])
  const total = prizes.reduce((sum, prize) => sum + prize.chance, none)
  let left = roll(total)

  for (const prize of prizes) {
    if (left < prize.chance) {
      return prize
    }

    left -= prize.chance
  }

  return null
}
