import type { Doc, Id } from "../_generated/dataModel"
import {
  addDays,
  atMinutes,
  dayOf,
  minutesOf,
  shiftOn,
  type BookingRules,
} from "./bookingTimes"
import { contactKey, customerPhone, phoneKey } from "./customers"

/**
 * What an order adds to its day and how days add up, with no database in it.
 */

export type Counted = NonNullable<Doc<"earningsOrders">["counted"]>
export type Sums = { orders: number; total: number }
export type DayTotals = Omit<
  Doc<"earningsDays">,
  "_id" | "_creationTime" | "organizationId"
>

const MINUTE_STEP = 5
const NIGHT_FROM = 20 * 60
const NIGHT_TO = 9 * 60

export const buyerOf = (
  order: Pick<Doc<"orders">, "phone" | "contactSessionId">
) => {
  const phone = customerPhone(order.phone)

  return phone ? phoneKey(phone) : contactKey(order.contactSessionId)
}

/** Null for a cancelled order: it was not a sale. */
export const countedOf = (
  order: Doc<"orders">,
  isRepeat: boolean
): Counted | null => {
  if (order.status === "cancelled") {
    return null
  }

  const items = new Map<Id<"products">, Counted["items"][number]>()

  for (const item of order.items) {
    const known = items.get(item.productId)

    items.set(item.productId, {
      productId: item.productId,
      name: item.name,
      quantity: (known?.quantity ?? 0) + item.quantity,
      total: (known?.total ?? 0) + item.price * item.quantity,
    })
  }

  return {
    day: dayOf(order.createdAt),
    minute: Math.floor(minutesOf(order.createdAt) / MINUTE_STEP) * MINUTE_STEP,
    total: order.total,
    isDelivered: order.status === "delivered",
    isRepeat,
    source: order.source ?? "chat",
    channel: order.channel,
    ...(order.broughtBy ? { broughtBy: order.broughtBy } : {}),
    items: [...items.values()],
  }
}

export const emptyDay = (day: string): DayTotals => ({
  day,
  orders: 0,
  total: 0,
  delivered: { orders: 0, total: 0 },
  repeat: { orders: 0, total: 0 },
  places: [],
  brought: [],
  times: [],
  products: [],
})

const addSums = (left: Sums, right: Sums): Sums => ({
  orders: left.orders + right.orders,
  total: left.total + right.total,
})

/** Adds rows that stand for the same thing together and drops what is left empty. */
const merge = <T extends object>(
  rows: T[],
  keyOf: (row: T) => string,
  add: (left: T, right: T) => T,
  isEmpty: (row: T) => boolean
) => {
  const byKey = new Map<string, T>()

  for (const row of rows) {
    const known = byKey.get(keyOf(row))
    byKey.set(keyOf(row), known ? add(known, row) : row)
  }

  return [...byKey.entries()]
    .filter(([, row]) => !isEmpty(row))
    .sort(([left], [right]) => (left < right ? -1 : 1))
    .map(([, row]) => row)
}

const mergeSums = <T extends Sums>(rows: T[], keyOf: (row: T) => string) =>
  merge(
    rows,
    keyOf,
    (left, right) => ({ ...left, ...addSums(left, right) }),
    (row) => row.orders === 0
  )

/** Days added into one. The result carries the first one's name. */
export const sumDays = (days: DayTotals[], day = days[0]?.day ?? "") =>
  days.length === 0
    ? emptyDay(day)
    : {
        day,
        ...days.map(({ orders, total }) => ({ orders, total })).reduce(addSums),
        delivered: days.map((item) => item.delivered).reduce(addSums),
        repeat: days.map((item) => item.repeat).reduce(addSums),
        places: mergeSums(
          days.flatMap((item) => item.places),
          (place) => `${place.source}:${place.channel}`
        ),
        brought: mergeSums(
          days.flatMap((item) => item.brought),
          (row) => row.by
        ),
        times: mergeSums(
          days.flatMap((item) => item.times),
          (row) => String(row.minute).padStart(4, "0")
        ),
        products: merge(
          days.flatMap((item) => item.products),
          (row) => row.productId,
          (left, right) => ({
            ...right,
            quantity: left.quantity + right.quantity,
            total: left.total + right.total,
          }),
          (row) => row.quantity === 0
        ),
      }

/** One order as a day of its own; `-1` takes it out again. */
const asDay = (counted: Counted, sign: 1 | -1): DayTotals => {
  const sums = { orders: sign, total: sign * counted.total }
  const none = { orders: 0, total: 0 }

  return {
    day: counted.day,
    ...sums,
    delivered: counted.isDelivered ? sums : none,
    repeat: counted.isRepeat ? sums : none,
    places: [{ source: counted.source, channel: counted.channel, ...sums }],
    brought: counted.broughtBy ? [{ by: counted.broughtBy, ...sums }] : [],
    times: [{ minute: counted.minute, ...sums }],
    products: counted.items.map((item) => ({
      ...item,
      quantity: sign * item.quantity,
      total: sign * item.total,
    })),
  }
}

export const applyToDay = (
  day: DayTotals,
  counted: Counted,
  sign: 1 | -1
): DayTotals => sumDays([day, asDay(counted, sign)], day.day)

/** The days as they should be, worked out from the orders alone. */
export const recount = (orders: Doc<"orders">[]) => {
  const days = new Map<string, DayTotals>()
  const seen = new Set<string>()

  for (const order of [...orders].sort(
    (left, right) =>
      left.createdAt - right.createdAt ||
      left._creationTime - right._creationTime
  )) {
    const buyer = buyerOf(order)
    const counted = countedOf(order, seen.has(buyer))

    if (counted) {
      seen.add(buyer)
      days.set(
        counted.day,
        applyToDay(days.get(counted.day) ?? emptyDay(counted.day), counted, 1)
      )
    }
  }

  return [...days.values()].sort((left, right) =>
    left.day < right.day ? -1 : 1
  )
}

export const listDays = (from: string, to: string) => {
  const days: string[] = []

  for (let day = from; day <= to; day = addDays(day, 1)) {
    days.push(day)
  }

  return days
}

/** Orders placed while nobody was at work, and how the day's hours fill up. */
export const outsideHours = (
  days: DayTotals[],
  rules: Pick<BookingRules, "hours" | "closedDates"> | null
) => {
  const isWorking = (day: string, minute: number) => {
    if (!rules) {
      return minute >= NIGHT_TO && minute < NIGHT_FROM
    }

    const at = atMinutes(day, minute)

    // Yesterday's hours may run past midnight.
    return [day, addDays(day, -1)].some((opening) => {
      const shift = shiftOn(rules, opening)
      return shift !== null && shift.start <= at && at < shift.end
    })
  }

  const byHour = Array.from({ length: 24 }, () => ({ working: 0, outside: 0 }))
  let sums: Sums = { orders: 0, total: 0 }

  for (const { day, times } of days) {
    for (const time of times) {
      const hour = byHour[Math.floor(time.minute / 60)]!

      if (isWorking(day, time.minute)) {
        hour.working += time.orders
      } else {
        hour.outside += time.orders
        sums = addSums(sums, time)
      }
    }
  }

  return { ...sums, byHour }
}
