import { addDays, clockOf, dayOf } from "./bookingTimes"
import type { OrderUpdateLanguage } from "./orderUpdates"

/**
 * What a customer is told about their booking when the team changes it, and
 * shortly before it starts. Templates, never the model, so they cost no
 * tokens. The dashboard imports this file too, to show the real words.
 */

export const BOOKING_NOTICE_KINDS = [
  "moved",
  "cancelled",
  "restored",
  "reminder",
] as const
export type BookingNoticeKind = (typeof BOOKING_NOTICE_KINDS)[number]

/** How long before a visit the reminder goes out, in minutes. */
export const DEFAULT_REMIND_MINUTES = 120
export const REMIND_CHOICES = [0, 60, 120, 180, 1440] as const

const MONTHS: Record<OrderUpdateLanguage, string[]> = {
  uz: "yanvar fevral mart aprel may iyun iyul avgust sentabr oktabr noyabr dekabr".split(
    " "
  ),
  ru: "января февраля марта апреля мая июня июля августа сентября октября ноября декабря".split(
    " "
  ),
  en: "January February March April May June July August September October November December".split(
    " "
  ),
}

export const dateIn = (language: OrderUpdateLanguage, day: string) => {
  const date = Number(day.slice(8))
  const month = MONTHS[language][Number(day.slice(5, 7)) - 1]

  return language === "uz" ? `${date}-${month}` : `${date} ${month}`
}

const RELATIVE: Record<OrderUpdateLanguage, [string, string]> = {
  uz: ["bugun", "ertaga"],
  ru: ["сегодня", "завтра"],
  en: ["today", "tomorrow"],
}

/** "bugun", "ertaga", or the date when it is further away. */
const dayIn = (language: OrderUpdateLanguage, start: number, now: number) => {
  const day = dayOf(start)
  const today = dayOf(now)

  return day === today
    ? RELATIVE[language][0]
    : day === addDays(today, 1)
      ? RELATIVE[language][1]
      : language === "en"
        ? `on ${dateIn(language, day)}`
        : dateIn(language, day)
}

type Facts = { service: string; when: string; day: string; clock: string }

const TEXTS: Record<
  BookingNoticeKind,
  Record<OrderUpdateLanguage, (facts: Facts) => string>
> = {
  moved: {
    uz: ({ service, when }) =>
      `yozuvingiz boshqa vaqtga ko'chirildi: ${service}, ${when}. Bu vaqt to'g'ri kelmasa, shu yerga yozing.`,
    ru: ({ service, when }) =>
      `вашу запись перенесли: ${service}, ${when}. Если это время не подходит, напишите нам здесь.`,
    en: ({ service, when }) =>
      `your booking has been moved: ${service}, ${when}. If that time doesn't suit you, write to us here.`,
  },
  cancelled: {
    uz: ({ service, when }) =>
      `yozuvingiz bekor qilindi: ${service}, ${when}. Boshqa vaqt tanlash uchun shu yerga yozing.`,
    ru: ({ service, when }) =>
      `вашу запись отменили: ${service}, ${when}. Чтобы выбрать другое время, напишите нам здесь.`,
    en: ({ service, when }) =>
      `your booking has been cancelled: ${service}, ${when}. To choose another time, write to us here.`,
  },
  restored: {
    uz: ({ service, when }) =>
      `yozuvingiz yana o'z kuchida: ${service}, ${when}. Sizni kutamiz.`,
    ru: ({ service, when }) =>
      `ваша запись снова в силе: ${service}, ${when}. Ждём вас.`,
    en: ({ service, when }) =>
      `your booking is back on: ${service}, ${when}. See you then.`,
  },
  reminder: {
    uz: ({ service, day, clock }) =>
      `sizni ${day} soat ${clock} da kutamiz: ${service}. Kela olmasangiz, shu yerga yozing.`,
    ru: ({ service, day, clock }) =>
      `ждём вас ${day} в ${clock}: ${service}. Если не сможете прийти, напишите нам здесь.`,
    en: ({ service, day, clock }) =>
      `see you ${day} at ${clock}: ${service}. If you can't make it, write to us here.`,
  },
}

export const bookingMessage = (
  kind: BookingNoticeKind,
  language: OrderUpdateLanguage,
  booking: { customerName: string; serviceName: string; start: number },
  now: number
) => {
  const name = booking.customerName.trim().split(/\s+/)[0] ?? ""
  const clock = clockOf(booking.start)
  const text = TEXTS[kind][language]({
    service: booking.serviceName,
    when: `${dateIn(language, dayOf(booking.start))}, ${clock}`,
    day: dayIn(language, booking.start, now),
    clock,
  })

  return name ? `${name}, ${text}` : text[0]!.toUpperCase() + text.slice(1)
}
