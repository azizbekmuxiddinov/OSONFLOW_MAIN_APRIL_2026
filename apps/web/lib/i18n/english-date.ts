/**
 * Dates as the dashboard writes them: always in this one English form, which
 * the pattern layer then says in Uzbek or Russian like any other text. Left to
 * the browser, a date came out in the browser's language next to a page in
 * another one, and no browser knows the Uzbek months.
 */
export const EN_MONTHS =
  "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")
export const EN_WEEKDAYS =
  "Sunday Monday Tuesday Wednesday Thursday Friday Saturday".split(" ")

const two = (value: number) => String(value).padStart(2, "0")

/** "15:04" */
export const clock = (at: number | Date) => {
  const date = new Date(at)

  return `${two(date.getHours())}:${two(date.getMinutes())}`
}

/** "24 Dec", "Thu, 24 Dec", "24 Dec 2026", "24 Dec, 15:04" */
export const calendarDate = (
  at: number | Date,
  {
    weekday,
    year,
    time,
  }: { weekday?: "short" | "long"; year?: boolean; time?: boolean } = {}
) => {
  const date = new Date(at)
  const name = EN_WEEKDAYS[date.getDay()]!
  const day = `${date.getDate()} ${EN_MONTHS[date.getMonth()]}`

  return [
    ...(weekday ? [weekday === "long" ? name : name.slice(0, 3)] : []),
    year ? `${day} ${date.getFullYear()}` : day,
    ...(time ? [clock(date)] : []),
  ].join(", ")
}
