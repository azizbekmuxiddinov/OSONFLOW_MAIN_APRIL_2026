/**
 * Days, opening hours and free times for bookings, with no database in them.
 *
 * Every business is in Uzbekistan, which is UTC+5 all year with no clock
 * changes, so a local time is a fixed shift away from a timestamp. A day is a
 * "YYYY-MM-DD" key and a time of day is minutes after local midnight. The
 * dashboard imports this file too, so both sides agree on what a day is.
 */

const MINUTE_MS = 60_000
const DAY_MS = 24 * 60 * MINUTE_MS
const TASHKENT_OFFSET_MS = 5 * 60 * MINUTE_MS

export const DAY_MINUTES = 24 * 60
export const MAX_SERVICE_MINUTES = 12 * 60
/** A start time lands on one of these, so nobody is booked at 10:07. */
const START_STEP_MINUTES = 5

/**
 * Hours for one weekday, 1 (Monday) to 7 (Sunday). A closing time past
 * midnight runs on from the same day: 22:00 to 02:00 is 1320 to 1560.
 */
export type OpeningHours = { day: number; open: number; close: number }

export type BookingRules = {
  hours: OpeningHours[]
  /** Days off, as "YYYY-MM-DD". */
  closedDates: string[]
  /** How many customers can be served at the same time. */
  capacity: number
  noticeMinutes: number
  daysAhead: number
  /** A pause every open day, as minutes after midnight. */
  breakTime?: { start: number; end: number }
}

export type Busy = { start: number; end: number }

export const DEFAULT_BOOKING_RULES: BookingRules = {
  hours: [1, 2, 3, 4, 5, 6].map((day) => ({ day, open: 540, close: 1080 })),
  closedDates: [],
  capacity: 1,
  noticeMinutes: 60,
  daysAhead: 30,
}

/* ── days and clocks ────────────────────────────────────────────────────── */

export const dayOf = (at: number) =>
  new Date(at + TASHKENT_OFFSET_MS).toISOString().slice(0, 10)

export const startOfDay = (day: string) =>
  Date.parse(`${day}T00:00:00.000Z`) - TASHKENT_OFFSET_MS

export const isDay = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(startOfDay(value)) &&
  dayOf(startOfDay(value)) === value

export const addDays = (day: string, count: number) =>
  dayOf(startOfDay(day) + count * DAY_MS)

/** 1 for Monday to 7 for Sunday. */
export const weekdayOf = (day: string) =>
  new Date(`${day}T00:00:00.000Z`).getUTCDay() || 7

export const atMinutes = (day: string, minutes: number) =>
  startOfDay(day) + minutes * MINUTE_MS

export const minutesOf = (at: number) =>
  Math.floor((at - startOfDay(dayOf(at))) / MINUTE_MS)

/** Minutes after midnight as "09:30"; past midnight starts over. */
export const formatClock = (minutes: number) => {
  const inDay = ((minutes % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES

  return `${String(Math.floor(inDay / 60)).padStart(2, "0")}:${String(inDay % 60).padStart(2, "0")}`
}

export const clockOf = (at: number) => formatClock(minutesOf(at))

export const endOf = (start: number, minutes: number) =>
  start + minutes * MINUTE_MS

/* ── opening hours ──────────────────────────────────────────────────────── */

export const isValidHours = (hours: OpeningHours[]) =>
  new Set(hours.map((item) => item.day)).size === hours.length &&
  hours.every(
    ({ day, open, close }) =>
      [day, open, close].every(Number.isInteger) &&
      day >= 1 &&
      day <= 7 &&
      open >= 0 &&
      open < DAY_MINUTES &&
      close > open &&
      close <= open + DAY_MINUTES &&
      open % START_STEP_MINUTES === 0 &&
      close % START_STEP_MINUTES === 0
  )

/** The hours that begin on a day, or null when it is a day off. */
export const shiftOn = (
  rules: Pick<BookingRules, "hours" | "closedDates">,
  day: string
): Busy | null => {
  const hours = rules.closedDates.includes(day)
    ? undefined
    : rules.hours.find((item) => item.day === weekdayOf(day))

  return hours
    ? { start: atMinutes(day, hours.open), end: atMinutes(day, hours.close) }
    : null
}

/**
 * The unbroken stretch of open time a moment falls in. Shifts that touch are
 * one stretch, so a place open round the clock can be booked over midnight.
 */
const openStretchAt = (rules: BookingRules, at: number): Busy | null => {
  const day = dayOf(at)
  const shifts = [-1, 0, 1, 2]
    .map((offset) => shiftOn(rules, addDays(day, offset)))
    .filter((shift): shift is Busy => shift !== null)
  const stretch = shifts.find((shift) => shift.start <= at && at < shift.end)

  if (!stretch) {
    return null
  }

  return shifts.reduce(
    (open, shift) =>
      shift.start <= open.end && shift.end > open.end
        ? { ...open, end: shift.end }
        : open,
    stretch
  )
}

export const isValidBreak = ({ start, end }: { start: number; end: number }) =>
  [start, end].every(
    (at) => Number.isInteger(at) && at % START_STEP_MINUTES === 0
  ) &&
  start >= 0 &&
  end > start &&
  end <= DAY_MINUTES

/** A visit may end when the break starts and start when it ends. */
const isDuringBreak = (rules: BookingRules, start: number, end: number) => {
  const pause = rules.breakTime

  return (
    pause !== undefined &&
    [dayOf(start), dayOf(end)].some(
      (day) =>
        start < atMinutes(day, pause.end) && end > atMinutes(day, pause.start)
    )
  )
}

/* ── free times ─────────────────────────────────────────────────────────── */

/**
 * The most bookings running at any one moment of a stretch of time. Counting
 * the ones that merely touch it would call two back-to-back visits two people
 * at once.
 */
export const peakLoad = (busy: Busy[], start: number, end: number) => {
  const during = busy.filter((item) => item.start < end && item.end > start)
  const moments = [
    start,
    ...during.map((item) => item.start).filter((at) => at > start),
  ]

  return moments.reduce(
    (peak, at) =>
      Math.max(
        peak,
        during.filter((item) => item.start <= at && item.end > at).length
      ),
    0
  )
}

export type SlotProblem =
  | "bad_time"
  | "past"
  | "too_soon"
  | "too_far"
  | "closed"
  | "outside_hours"
  | "break"
  | "taken"

/** The one answer to "can this be booked", for lists, chats and the team. */
export const slotProblem = ({
  start,
  minutes,
  rules,
  busy,
  now,
}: {
  start: number
  minutes: number
  rules: BookingRules
  busy: Busy[]
  now: number
}): SlotProblem | null => {
  if (
    !Number.isInteger(start) ||
    start % (START_STEP_MINUTES * MINUTE_MS) !== 0
  ) {
    return "bad_time"
  }

  const earliest = now + rules.noticeMinutes * MINUTE_MS

  if (start < earliest) {
    return start < now ? "past" : "too_soon"
  }

  if (dayOf(start) > addDays(dayOf(now), rules.daysAhead)) {
    return "too_far"
  }

  const end = endOf(start, minutes)
  const stretch = openStretchAt(rules, start)

  if (!stretch || end > stretch.end) {
    return stretch || shiftOn(rules, dayOf(start)) ? "outside_hours" : "closed"
  }

  if (isDuringBreak(rules, start, end)) {
    return "break"
  }

  return peakLoad(busy, start, end) >= rules.capacity ? "taken" : null
}

/** How far apart the offered times are, so visits fit without gaps. */
export const stepFor = (minutes: number) =>
  minutes % 30 === 0 ? 30 : minutes >= 10 && 60 % minutes === 0 ? minutes : 15

/** Every time on a calendar day that can still be booked. */
export const freeStarts = ({
  day,
  minutes,
  rules,
  busy,
  now,
}: {
  day: string
  minutes: number
  rules: BookingRules
  busy: Busy[]
  now: number
}): number[] => {
  const dayStart = startOfDay(day)
  const dayEnd = dayStart + DAY_MS
  const step = stepFor(minutes) * MINUTE_MS
  const starts = new Set<number>()

  // Last night's hours may run on into this morning.
  for (const shift of [shiftOn(rules, addDays(day, -1)), shiftOn(rules, day)]) {
    if (!shift) {
      continue
    }

    for (let at = shift.start; at < shift.end && at < dayEnd; at += step) {
      if (
        at >= dayStart &&
        slotProblem({ start: at, minutes, rules, busy, now }) === null
      ) {
        starts.add(at)
      }
    }
  }

  return [...starts].sort((left, right) => left - right)
}

/** Start times that follow each other without a gap, as one run each. */
const runsOf = (starts: number[], step: number) => {
  const runs: number[][] = []

  for (const start of starts) {
    const run = runs[runs.length - 1]

    if (run && start - run[run.length - 1]! === step * MINUTE_MS) {
      run.push(start)
    } else {
      runs.push([start])
    }
  }

  return runs
}

/** The same free times for a customer's eyes: "09:00-12:30", "15:00". */
export const spansOf = (starts: number[], minutes: number) =>
  runsOf(starts, stepFor(minutes)).flatMap((run) =>
    run.length > 3
      ? [`${clockOf(run[0]!)}-${clockOf(run[run.length - 1]!)}`]
      : run.map(clockOf)
  )

/** "09:00 to 12:30 every 30 min, 15:00": a day's free times in few words. */
export const describeStarts = (starts: number[], minutes: number) => {
  const step = stepFor(minutes)

  return runsOf(starts, step)
    .map((run) =>
      run.length > 3
        ? `${clockOf(run[0]!)} to ${clockOf(run[run.length - 1]!)} every ${step} min`
        : run.map(clockOf).join(", ")
    )
    .join(", ")
}
