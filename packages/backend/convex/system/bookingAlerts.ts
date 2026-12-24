import { v } from "convex/values"
import { internal } from "../_generated/api"
import type { Doc } from "../_generated/dataModel"
import { internalAction } from "../_generated/server"
import { clockOf, dayOf, weekdayOf } from "../lib/bookingTimes"
import { groupDigits } from "../lib/shop"
import {
  escapeTelegramHtml,
  getDashboardUrl,
  type TeamLanguage,
} from "../lib/teamTelegram"
import { deliver } from "./teamAlerts"

/**
 * Tells the team in Telegram that a customer booked, moved or gave back a time.
 * It goes to whoever gets alerts about orders: both are a customer buying.
 */

const DAYS: Record<TeamLanguage, { weekdays: string[]; months: string[] }> = {
  en: {
    weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    months:
      "January February March April May June July August September October November December".split(
        " "
      ),
  },
  uz: {
    weekdays: [
      "dushanba",
      "seshanba",
      "chorshanba",
      "payshanba",
      "juma",
      "shanba",
      "yakshanba",
    ],
    months:
      "yanvar fevral mart aprel may iyun iyul avgust sentabr oktabr noyabr dekabr".split(
        " "
      ),
  },
  ru: {
    weekdays: [
      "понедельник",
      "вторник",
      "среда",
      "четверг",
      "пятница",
      "суббота",
      "воскресенье",
    ],
    months:
      "января февраля марта апреля мая июня июля августа сентября октября ноября декабря".split(
        " "
      ),
  },
}

const whenWords = (start: number, language: TeamLanguage) => {
  const day = dayOf(start)
  const { weekdays, months } = DAYS[language]
  const date = Number(day.slice(8))
  const month = months[Number(day.slice(5, 7)) - 1]!

  return `${weekdays[weekdayOf(day) - 1]}, ${language === "uz" ? `${date}-${month}` : `${date} ${month}`}, ${clockOf(start)}`
}

const COPY: Record<
  TeamLanguage,
  {
    booked: (number: number) => string
    moved: (number: number, from: string) => string
    cancelled: (number: number) => string
    all: string
    open: string
    reply: string
  }
> = {
  en: {
    booked: (number) => `🗓 <b>New booking №${number}</b>`,
    moved: (number, from) =>
      `🗓 <b>Customer moved booking №${number}</b>\nIt was ${from}`,
    cancelled: (number) => `✖️ <b>Customer cancelled booking №${number}</b>`,
    all: "See bookings",
    open: "Open in Osonflow",
    reply: "↩️ Reply to this message to answer.",
  },
  uz: {
    booked: (number) => `🗓 <b>Yangi yozilish №${number}</b>`,
    moved: (number, from) =>
      `🗓 <b>Mijoz №${number} yozilish vaqtini o'zgartirdi</b>\nAvval: ${from}`,
    cancelled: (number) => `✖️ <b>Mijoz №${number} yozilishni bekor qildi</b>`,
    all: "Yozilganlarni ko'rish",
    open: "Osonflow'da ochish",
    reply: "↩️ Javob berish uchun shu xabarga javob yozing.",
  },
  ru: {
    booked: (number) => `🗓 <b>Новая запись №${number}</b>`,
    moved: (number, from) =>
      `🗓 <b>Клиент перенёс запись №${number}</b>\nБыло: ${from}`,
    cancelled: (number) => `✖️ <b>Клиент отменил запись №${number}</b>`,
    all: "Все записи",
    open: "Открыть в Osonflow",
    reply: "↩️ Ответьте на это сообщение, чтобы написать клиенту.",
  },
}

export const alertBooking = internalAction({
  args: { bookingId: v.id("bookings") },
  handler: async (ctx, args) => {
    const booking: Doc<"bookings"> | null = await ctx.runQuery(
      (internal as any).system.bookings.getForAlert,
      { bookingId: args.bookingId }
    )

    if (!booking?.conversationId) {
      return
    }

    const { conversationId } = booking

    await deliver(ctx, {
      organizationId: booking.organizationId,
      alertType: "order",
      preference: "order",
      conversationId,
      build: (_copy, language) => {
        const copy = COPY[language]
        const price =
          booking.price === undefined
            ? ""
            : `, ${groupDigits(booking.price)} ${language === "ru" ? "сум" : "so'm"}`

        return {
          html: [
            booking.status === "cancelled"
              ? copy.cancelled(booking.number)
              : booking.movedFrom !== undefined
                ? copy.moved(
                    booking.number,
                    whenWords(booking.movedFrom, language)
                  )
                : copy.booked(booking.number),
            `<b>${whenWords(booking.start, language)}</b>\n${escapeTelegramHtml(booking.serviceName)}${price}`,
            [booking.customerName, booking.phone, booking.note]
              .filter((value): value is string => Boolean(value))
              .map(escapeTelegramHtml)
              .join("\n"),
            copy.reply,
          ].join("\n\n"),
          buttons: [
            [
              { text: copy.all, url: `${getDashboardUrl()}/bookings` },
              {
                text: copy.open,
                url: `${getDashboardUrl()}/conversations/${conversationId}`,
              },
            ],
          ],
        }
      },
    })
  },
})
