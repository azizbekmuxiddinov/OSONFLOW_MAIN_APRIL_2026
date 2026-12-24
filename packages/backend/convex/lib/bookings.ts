import {
  addDays,
  clockOf,
  dayOf,
  endOf,
  formatClock,
  isDay,
  minutesOf,
  weekdayOf,
  type OpeningHours,
} from "./bookingTimes"
import {
  bestMatch,
  customerSawTotal,
  formatSom,
  normalizeWords,
  resolveProduct,
  tokensOf,
  type ChatLine,
} from "./shop"

/**
 * Bookings in words: how the assistant is told about days and services, how a
 * day it names is read back, and whether the customer was really shown the
 * time that is about to be booked for them. No database in here.
 */

export type ServiceInfo = {
  _id: string
  name: string
  minutes: number
  price?: number
  description?: string
  isActive: boolean
}

const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
]
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]

/* ── what the assistant reads ───────────────────────────────────────────── */

/** "Thursday 24 December (24.12)" */
export const describeDay = (day: string) => {
  const [, month, date] = day.split("-") as [string, string, string]

  return `${WEEKDAYS[weekdayOf(day) - 1]} ${Number(date)} ${MONTHS[Number(month) - 1]} (${date}.${month})`
}

export const describeSlot = (start: number, minutes: number) =>
  `${describeDay(dayOf(start))}, ${clockOf(start)}-${clockOf(endOf(start, minutes))}`

export const describeService = (service: {
  name: string
  minutes: number
  price?: number
}) =>
  `${service.name}: ${service.minutes} min${service.price === undefined ? "" : `, ${formatSom(service.price)}`}`

/** "Mon-Fri 09:00-18:00, Sat 10:00-15:00" */
export const describeHours = (
  hours: OpeningHours[],
  breakTime?: { start: number; end: number }
) => {
  const runs: Array<{ from: number; to: number; text: string }> = []

  for (const { day, open, close } of [...hours].sort(
    (left, right) => left.day - right.day
  )) {
    const text = `${formatClock(open)}-${close === 1440 ? "24:00" : formatClock(close)}`
    const run = runs[runs.length - 1]

    if (run && run.to === day - 1 && run.text === text) {
      run.to = day
    } else {
      runs.push({ from: day, to: day, text })
    }
  }

  const short = (day: number) => WEEKDAYS[day - 1]!.slice(0, 3)

  return runs
    .map(
      ({ from, to, text }) =>
        `${short(from)}${to > from ? `-${short(to)}` : ""} ${text}`
    )
    .concat(
      breakTime
        ? [
            `break ${formatClock(breakTime.start)}-${breakTime.end === 1440 ? "24:00" : formatClock(breakTime.end)}`,
          ]
        : []
    )
    .join(", ")
}

/** The one service a name stands for, or the ones it could stand for. */
export const resolveService = <T extends ServiceInfo>(
  services: T[],
  name: string
): { service: T } | { candidates: T[] } => {
  const found = resolveProduct(
    services.map((service) => ({
      _id: service._id,
      name: service.name,
      description: service.description,
      price: service.price ?? 0,
      isActive: service.isActive,
      service,
    })),
    name
  )

  return "product" in found
    ? { service: found.product.service }
    : { candidates: found.candidates.map((item) => item.service) }
}

/* ── reading days and times ─────────────────────────────────────────────── */

// After `normalizeWords`, so one spelling covers Latin and Cyrillic.
const MONTH_WORDS = [
  /^(yanvar|jan(uary)?$)/,
  /^(fevral|feb(ruary)?$)/,
  /^(mart|march$)/,
  /^(aprel|apr(il)?$)/,
  /^may(a|da|ga|ning)?$/,
  /^(iyun|june?$)/,
  /^(iyul|july?$)/,
  /^(avgust|aug(ust)?$)/,
  /^(sentyabr|sentabr|sept?(ember)?$)/,
  /^(oktyabr|oktabr|oct(ober)?$)/,
  /^(noyabr|nov(ember)?$)/,
  /^(dekabr|dec(ember)?$)/,
]
const DAY_WORDS: Array<[RegExp, number]> = [
  [/^(mon(day)?$|dushanba|ponedelnik)/, 1],
  [/^(tue(sday)?$|seshanba|vtornik)/, 2],
  [/^(ved(nesday)?$|chorshanba|sred[aui])/, 3],
  [/^(thu(rsday)?$|payshanba|chetverg)/, 4],
  [/^(fri(day)?$|juma|pyatni)/, 5],
  [/^(sat(urday)?$|shanba|subbot)/, 6],
  [/^(sun(day)?$|yakshanba|voskresen)/, 7],
]

type NamedDate = { date: number; month: number; year?: number }

const CLOCK = "(?:[01]?\\d|2[0-3]):[0-5]\\d"

/** Every calendar date written out in a text; "tomorrow" is not one. */
export const datesIn = (text: string): NamedDate[] => {
  const found: NamedDate[] = []
  const rest = text
    .replace(
      /(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/g,
      (_all, year: string, month: string, date: string) => {
        found.push({
          date: Number(date),
          month: Number(month),
          year: Number(year),
        })
        return " ; "
      }
    )
    .replace(
      /(?<![\d.:/])(\d{1,2})[./](0[1-9]|1[0-2])(?:[./](\d{4}|\d{2}))?(?!\d)/g,
      (_all, date: string, month: string, year?: string) => {
        found.push({
          date: Number(date),
          month: Number(month),
          ...(year
            ? { year: year.length === 2 ? 2000 + Number(year) : Number(year) }
            : {}),
        })
        return " ; "
      }
    )
    .replace(new RegExp(CLOCK, "g"), " ; ")
  // Marks survive as words, so a number does not join a month across them.
  const words = normalizeWords(rest.replace(/;/g, " zz ")).split(" ")
  const dateOf = (word: string | undefined) => {
    const match = /^(\d{1,2})(st|nd|rd|th|chi|inchi)?$/.exec(word ?? "")
    const date = Number(match?.[1])

    return date >= 1 && date <= 31 ? date : null
  }

  words.forEach((word, index) => {
    const month = MONTH_WORDS.findIndex((pattern) => pattern.test(word)) + 1

    if (!month) {
      return
    }

    const before: number[] = []

    // "24, 25 va 26-dekabr" names three days.
    for (let at = index - 1; at >= 0; at -= 1) {
      const date = dateOf(words[at])

      if (date) {
        before.push(date)
      } else if (!/^(va|yoki|i|ili|and|or|of|the)$/.test(words[at]!)) {
        break
      }
    }

    const after = before.length ? null : dateOf(words[index + 1])
    const dates = before.length ? before : after ? [after] : []
    found.push(...dates.map((date) => ({ date, month })))
  })

  return found
}

/** Every clock time written out in a text, as minutes after midnight. */
export const timesIn = (text: string): number[] =>
  Array.from(
    new Set([
      ...Array.from(
        text.matchAll(/(?<![\d:.])([01]?\d|2[0-3]):([0-5]\d)(?![\d:])/g),
        (match) => Number(match[1]) * 60 + Number(match[2])
      ),
      // 10.30 is a time; 10.12 could as well be a date, so it is not read.
      ...Array.from(
        text.matchAll(
          /(?<![\d:.,])([01]?\d|2[0-3])\.(00|1[3-9]|[2-5]\d)(?![\d.])/g
        ),
        (match) => Number(match[1]) * 60 + Number(match[2])
      ),
    ])
  )

const pad = (value: number) => String(value).padStart(2, "0")

/** The coming days by name, so the assistant never works one out itself. */
export const describeWeek = (today: string) =>
  [0, 1, 2, 3, 4, 5, 6]
    .map((ahead) => {
      const day = describeDay(addDays(today, ahead))
      return ahead === 0
        ? `today ${day}`
        : ahead === 1
          ? `tomorrow ${day}`
          : day
    })
    .join(", ")

/**
 * The day a word or date stands for. The assistant never works one out: it
 * passes on "tomorrow" or "24.12" and this decides.
 */
export const parseDay = (value: string, today: string): string | null => {
  const text = value.trim()

  if (isDay(text)) {
    return text
  }

  const words = normalizeWords(text)

  if (/day after tomorrov|^(indin|poslezavtra)/.test(words)) {
    return addDays(today, 2)
  }
  if (/^(tomorrov|ertaga|zavtra)/.test(words)) return addDays(today, 1)
  if (/^(today|tonight|bugun|segodnya)/.test(words)) return today

  const named = datesIn(text)

  if (named.length > 1) {
    return null
  }

  if (named[0]) {
    const { date, month, year } = named[0]
    const thisYear = Number(today.slice(0, 4))
    const inYear = (wanted: number) => `${wanted}-${pad(month)}-${pad(date)}`
    // A day that has gone by this year means the next one.
    const day = inYear(
      year ?? (inYear(thisYear) < today ? thisYear + 1 : thisYear)
    )

    return isDay(day) ? day : null
  }

  const weekday = words
    .split(" ")
    .map((word) => DAY_WORDS.find(([pattern]) => pattern.test(word))?.[1])
    .find(Boolean)

  return weekday ? addDays(today, (weekday - weekdayOf(today) + 7) % 7) : null
}

/** "15:00", "9.30" or "15" as minutes after midnight. */
export const parseClock = (value: string): number | null => {
  const match = /^([01]?\d|2[0-3])(?:[:.]([0-5]\d))?$/.exec(value.trim())

  return match ? Number(match[1]) * 60 + Number(match[2] ?? 0) : null
}

/* ── what the customer really agreed to ─────────────────────────────────── */

const DECLINES =
  /^(yok|net|no|nope|not|ne nado|ne nujno|kerakmas|kerak emas|boshka|drugo[eyi]|bekor|otmen|cancel|stop|hali|shoshmang|podojdi)( |$)/

/** "No, another time" is not a yes to the time just shown. */
const isRefusal = (text: string) => DECLINES.test(normalizeWords(text))

/** The clock times out of `shown` that the customer named themselves. */
const timesNamedBy = (customer: string, shown: number[]) => {
  // A phone number is full of numbers that are not hours.
  const text = customer.replace(/\+?\d(?:[\s()-]*\d){6,}/g, " ")
  const exact = new Set(timesIn(text))
  const hasHalf = /yarim|polovin|half/.test(normalizeWords(text))
  const hours = hasHalf
    ? new Set<number>()
    : new Set(
        Array.from(
          text
            .replace(new RegExp(CLOCK, "g"), " ")
            .matchAll(/(?<![\d.,])(\d{1,2})(?![.,]?\d)/g),
          (match) => Number(match[1])
        )
      )

  return shown.filter((time) => {
    const hour = time / 60

    // "At 3" is 15:00 when 15:00 is what was offered.
    return (
      exact.has(time) ||
      (Number.isInteger(hour) && (hours.has(hour) || hours.has(hour - 12)))
    )
  })
}

const MONEY = /\d\s?(so['ʻʼ‘’`]?m|sum|сум|сўм|ming|минг|тыс)/i

const isNamedIn = (name: string, text: string) => {
  const words = tokensOf(text)
  const wanted = tokensOf(name)

  return wanted.length > 0 && wanted.every((word) => bestMatch(word, words) > 0)
}

/**
 * The same thing in the three languages, after `normalizeWords`: a list kept
 * in Uzbek is asked about in Russian every day.
 */
const SAME_THING = [
  /^(soch\w*|strij\w*|p[oa]dstri\w*|postri\w*|volos\w*|hair\w*)$/,
  /^(sokol\w*|borod\w*|britya?\w*|beard\w*|shave|shaving)$/,
  /^(tirnok\w*|manikyur\w*|pedikyur\w*|nogt\w*|nails?|manicure|pedicure)$/,
  /^(kosh|koshlar\w*|brov\w*|brovi|brovey|eyebrovs?|brovs?)$/,
  /^(kiprik\w*|resnits\w*|resnis\w*|lash\w*|eyelash\w*)$/,
  /^(massaj\w*|massage\w*)$/,
]

const isSameThing = (left: string, right: string) =>
  SAME_THING.some((words) => words.test(left) && words.test(right))

/**
 * The service the customer named themselves not long ago, by a word no other
 * service has. The assistant sometimes passes on its neighbour on the list.
 */
export const serviceCustomerNamed = (
  allServices: string[],
  chat: ChatLine[]
): string | null => {
  const own = allServices.map((name) => {
    const others = allServices
      .filter((other) => other !== name)
      .flatMap((other) => tokensOf(other))

    return {
      name,
      words: tokensOf(name).filter(
        (word) => word.length >= 3 && bestMatch(word, others) === 0
      ),
    }
  })

  const lines = chat.filter((line) => line.role === "user").slice(-4)

  for (const line of lines.reverse()) {
    const said = tokensOf(line.text)
    const named = own.filter(({ words }) =>
      words.some(
        (word) =>
          bestMatch(word, said) > 0 ||
          said.some((other) => isSameThing(word, other))
      )
    )

    if (named.length > 0) {
      return named.length === 1 ? named[0]!.name : null
    }
  }

  return null
}

const MOVE_WORDS =
  /(^| )(ku?o?chir\w*|surib|suring|surish\w*|keyinrok\w*|ertarok\w*|perenes\w*|perenos\w*|perezap\w*|peredvin\w*|move|reschedul\w*|postpone)( |$)/

/** The customer's last message is about changing the time they have. */
export const customerWantsToMove = (chat: ChatLine[]) => {
  const last = [...chat].reverse().find((line) => line.role === "user")

  return Boolean(last && MOVE_WORDS.test(normalizeWords(last.text)))
}

const NEAR_DAYS: Array<[RegExp, number]> = [
  [/(^| )(tomorrov|ertaga\w*|zavtra)( |$)/, 1],
  [/(^| )(today|bugun\w*|segodnya)( |$)/, 0],
]

/** "Tomorrow, 24 December" said on the 24th means nobody knows which day. */
const contradictsDay = (text: string, day: string, today: string) => {
  const words = normalizeWords(text.replace(/day after tomorrow/gi, " "))
  const named = NEAR_DAYS.filter(([pattern]) => pattern.test(words))

  return named.length === 1 && addDays(today, named[0]![1]) !== day
}

/** Exactly this service, not one whose longer name happens to contain it. */
const showsService = (
  service: string,
  allServices: string[],
  text: string,
  customer: string
) => {
  if (allServices.length <= 1) return true
  if (!isNamedIn(service, text)) return false

  const longest = (names: string[]) =>
    names.filter(
      (name) =>
        !names.some(
          (other) =>
            tokensOf(other).length > tokensOf(name).length &&
            isNamedIn(name, other)
        )
    )
  const isOnly = (names: string[]) => names.length === 1 && names[0] === service

  return (
    isOnly(longest(allServices.filter((name) => isNamedIn(name, text)))) ||
    isOnly(longest(allServices.filter((name) => isNamedIn(name, customer))))
  )
}

/**
 * Whether the assistant showed the customer this one service, day and time and
 * they said yes since. Only the last message that named a time counts, so a
 * "yes" is never applied to an earlier offer. When that message named several
 * times or days, the customer must have picked this one in their own words.
 */
export const customerAgreedToSlot = ({
  start,
  minutes,
  service,
  allServices,
  price,
  chat,
  movingFrom,
  now,
}: {
  start: number
  minutes: number
  price?: number
  service: string
  /** Every service it could be confused with, itself included. */
  allServices: string[]
  chat: ChatLine[]
  /** The time a booking has now, which a message about moving it repeats. */
  movingFrom?: number
  now: number
}) => {
  const lastCustomer = chat.map((line) => line.role).lastIndexOf("user")
  const offers = chat
    .map((line, index) => ({ ...line, index }))
    .slice(0, Math.max(0, lastCustomer))
    .filter((line) => line.role === "assistant")
    .slice(-4)
    .reverse()
  const offer = offers.find((line) => timesIn(line.text).length > 0)

  if (!offer) {
    return false
  }

  const answers = chat
    .slice(offer.index + 1)
    .filter((line) => line.role === "user")
    .map((line) => line.text)

  if (answers.some(isRefusal)) {
    return false
  }

  // A yes to the old price is not a yes to the new one.
  if (
    MONEY.test(offer.text) &&
    (price === undefined ||
      !customerSawTotal(price, [offer, { role: "user", text: "" }]))
  ) {
    return false
  }

  const time = minutesOf(start)
  const last = answers[answers.length - 1]!
  const said = answers.join("\n")

  // "And how much is it?" is a question, not a yes.
  if (last.trim().endsWith("?") && !timesNamedBy(last, [time]).length) {
    return false
  }

  // "10:00-10:30" shows one time, not two.
  const ends = [
    [start, endOf(start, minutes)],
    ...(movingFrom === undefined
      ? []
      : [[movingFrom, endOf(movingFrom, minutes)]]),
  ] as Array<[number, number]>
  const text = ends.reduce(
    (current, [from, to]) =>
      current.replace(
        new RegExp(
          `(${clockOf(from)}\\s*(?:-|–|—|dan|to|until|till|до|дан)\\s*)${clockOf(to)}`,
          "gi"
        ),
        "$1"
      ),
    offer.text
  )
  const times = timesIn(text)
  const old = movingFrom === undefined ? null : minutesOf(movingFrom)
  const otherTimes = times.filter((item) => item !== time && item !== old)

  if (!times.includes(time)) {
    return false
  }

  if (otherTimes.length > 0) {
    const named = timesNamedBy(said, times)

    if (named.length !== 1 || named[0] !== time) {
      return false
    }
  }

  const keyOf = (day: string) => {
    const [, month, date] = day.split("-")
    return `${Number(date)}.${Number(month)}`
  }
  const keysIn = (value: string) =>
    new Set(datesIn(value).map((item) => `${item.date}.${item.month}`))
  const day = keyOf(dayOf(start))
  const oldDay = movingFrom === undefined ? null : keyOf(dayOf(movingFrom))
  const days = keysIn(text)

  if (!days.has(day)) {
    return false
  }

  if ([...days].some((item) => item !== day && item !== oldDay)) {
    const named = keysIn(said)

    if (named.size !== 1 || !named.has(day)) {
      return false
    }
  }

  if (
    movingFrom === undefined &&
    contradictsDay(text, dayOf(start), dayOf(now))
  ) {
    return false
  }

  return showsService(service, allServices, text, said)
}

/**
 * The assistant's last message was about this one time, price included, so
 * sending the phone number it asked for is a yes. Picking from a list is not:
 * the customer sees the exact booking once before it is made.
 */
export const wasShownOnly = (
  slot: { start: number; minutes: number; price?: number },
  chat: ChatLine[]
) => {
  const shown = [...chat].reverse().find((line) => line.role === "assistant")
  const allowed = [
    minutesOf(slot.start),
    minutesOf(endOf(slot.start, slot.minutes)),
  ]

  return Boolean(
    shown &&
    timesIn(shown.text).includes(allowed[0]!) &&
    timesIn(shown.text).every((time) => allowed.includes(time)) &&
    (!slot.price ||
      customerSawTotal(slot.price, [shown, { role: "user", text: "" }]))
  )
}

const CANCEL_WORDS = /(^| )(bekor|otmen|otkaz|cancel)/
const KEEP_WORDS =
  /bekor kilma|ne (nado |nujno )?otmen|(dont|do not|not) cancel/

/**
 * The customer asked for a booking to be cancelled in so many words, or said
 * yes after the assistant asked about that very booking.
 */
export const customerAskedToCancel = (
  booking: { number: number; start: number },
  chat: ChatLine[]
) => {
  const lastCustomer = chat.map((line) => line.role).lastIndexOf("user")
  const last = chat[lastCustomer]

  if (!last) {
    return false
  }

  const words = normalizeWords(last.text)
  const isQuestion = last.text.trim().endsWith("?")

  if (KEEP_WORDS.test(words)) return false
  if (CANCEL_WORDS.test(words) && !isQuestion) return true
  if (isQuestion || isRefusal(last.text)) return false

  const [asked] = chat
    .slice(0, lastCustomer)
    .filter((line) => line.role === "assistant")
    .slice(-1)

  return Boolean(
    asked &&
    CANCEL_WORDS.test(normalizeWords(asked.text)) &&
    (new RegExp(`(?<!\\d)${booking.number}(?!\\d)`).test(asked.text) ||
      timesIn(asked.text).includes(minutesOf(booking.start)))
  )
}

/** A name is only kept when the customer gave it; it is never made up. */
export const customerGaveName = (name: string, chat: ChatLine[]) => {
  const said = chat
    .filter((line) => line.role === "user")
    .flatMap((line) => tokensOf(line.text))

  return tokensOf(name).some((word) => bestMatch(word, said) > 0)
}
