import { addDays, dayOf, isDay, startOfDay } from "./bookingTimes"

/**
 * Sale prices, with no database in them; the dashboard shows a sale with the
 * very same code before it is saved.
 *
 * `price` is always what is charged now. While a sale is on, `regularPrice`
 * keeps the normal price and `price` holds the lower one. A sale whose last
 * day has passed is over even if nothing has tidied the product up yet: every
 * place that reads a price reads it through `priceNow`.
 */

export type SaleFields = {
  price: number
  regularPrice?: number
  saleEndsAt?: number
}

export const priceNow = <T extends SaleFields>(
  product: T,
  now = Date.now()
): T =>
  product.regularPrice !== undefined &&
  product.saleEndsAt !== undefined &&
  product.saleEndsAt <= now
    ? {
        ...product,
        price: product.regularPrice,
        regularPrice: undefined,
        saleEndsAt: undefined,
      }
    : product

export const isDiscounted = <T extends SaleFields>(
  product: T
): product is T & { regularPrice: number } =>
  product.regularPrice !== undefined && product.regularPrice > product.price

/** What it costs without the sale, whether or not there is one. */
export const normalPriceOf = (product: SaleFields) =>
  product.regularPrice ?? product.price

/** The last day of a sale; it ends at the midnight after it. */
export const lastSaleDay = (saleEndsAt: number) => dayOf(saleEndsAt - 1)

export const saleEndOf = (lastDay: string) => startOfDay(addDays(lastDay, 1))

export const MAX_SALE_PERCENT = 90
const MAX_SALE_DAYS = 366

/** A round price for the shop window, never higher than the percent promises. */
export const pricePercentOff = (normal: number, percent: number) => {
  const step = normal >= 10_000 ? 1000 : normal >= 1000 ? 100 : 1

  return Math.floor((normal * (100 - percent)) / 100 / step) * step
}

/* ── an honest crossed-out price ────────────────────────────────────────── */

const DAY_MS = 24 * 60 * 60 * 1000

/** How long a raised price has to be really charged before it is crossed out. */
export const HONEST_DAYS = 7

/** The lowest price a product had before it was last raised, and when. */
export type RaisedPrice<Id extends string = string> = {
  productId: Id
  price: number
  at: number
}

export const isRecentRaise = (raised: RaisedPrice, now: number) =>
  raised.at > now - HONEST_DAYS * DAY_MS

/** Whole days until the normal price may be crossed out; 0 when it may be now. */
export const daysUntilHonest = (
  normal: number,
  raised: RaisedPrice | undefined,
  now: number
) =>
  raised && isRecentRaise(raised, now) && normal > raised.price
    ? Math.ceil((raised.at + HONEST_DAYS * DAY_MS - now) / DAY_MS)
    : 0

/**
 * What the list of raised prices becomes when a normal price changes. A product
 * in its first day has no price anybody got used to, so fixing a typo there is
 * not a raise.
 */
export const noteRaise = <Id extends string>(
  list: RaisedPrice<Id>[],
  product: { _id: Id; createdAt: number },
  from: number,
  to: number,
  now: number
): RaisedPrice<Id>[] => {
  const recent = list.filter((item) => isRecentRaise(item, now))
  const before = recent.find((item) => item.productId === product._id)

  return to <= from || now - product.createdAt < DAY_MS
    ? recent
    : [
        ...recent.filter((item) => item !== before),
        {
          productId: product._id,
          price: Math.min(from, before?.price ?? from),
          at: now,
        },
      ]
}

/* ── may this sale start ────────────────────────────────────────────────── */

export type SaleTerms = {
  price: number
  /** "YYYY-MM-DD", the last day of the sale. Unset: until the owner ends it. */
  lastDay?: string
}

/** Why these terms cannot be saved, in the owner's words. Null when they can. */
export const saleProblem = (
  normal: number,
  { price, lastDay }: SaleTerms,
  honestIn: number,
  now: number
): string | null => {
  if (!(price > 0)) {
    return "Enter a sale price above zero."
  }

  if (price >= normal) {
    return "The sale price has to be lower than the normal price."
  }

  if (lastDay !== undefined) {
    if (!isDay(lastDay) || lastDay > addDays(dayOf(now), MAX_SALE_DAYS)) {
      return "Choose the last day again."
    }

    if (lastDay < dayOf(now)) {
      return "The last day of the sale has already passed."
    }
  }

  return honestIn > 0
    ? honestIn === 1
      ? "You raised this price less than 7 days ago. The crossed-out price has to be one you really sold at, so this sale can start in 1 day."
      : `You raised this price less than 7 days ago. The crossed-out price has to be one you really sold at, so this sale can start in ${honestIn} days.`
    : null
}
