"use client"

import { useMemo } from "react"

import { dayOf, weekdayOf } from "@workspace/backend/lib/bookingTimes"

import { useLanguage } from "@/lib/i18n/language-provider"

/**
 * Dates in the dashboard's language. Written out here because browsers know
 * no Uzbek month names, and because a business's day is a day in Tashkent,
 * wherever the owner is reading from.
 */
const WORDS = {
  en: {
    days: [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
      "Sunday",
    ],
    short: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    months: [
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
    ],
  },
  uz: {
    days: [
      "Dushanba",
      "Seshanba",
      "Chorshanba",
      "Payshanba",
      "Juma",
      "Shanba",
      "Yakshanba",
    ],
    short: ["Du", "Se", "Cho", "Pay", "Ju", "Sha", "Yak"],
    months: [
      "yanvar",
      "fevral",
      "mart",
      "aprel",
      "may",
      "iyun",
      "iyul",
      "avgust",
      "sentabr",
      "oktabr",
      "noyabr",
      "dekabr",
    ],
  },
  ru: {
    days: [
      "Понедельник",
      "Вторник",
      "Среда",
      "Четверг",
      "Пятница",
      "Суббота",
      "Воскресенье",
    ],
    short: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"],
    months: [
      "января",
      "февраля",
      "марта",
      "апреля",
      "мая",
      "июня",
      "июля",
      "августа",
      "сентября",
      "октября",
      "ноября",
      "декабря",
    ],
  },
}

/** Everything here comes out translated already: mark it `translate="no"`. */
export const useDates = () => {
  const { language } = useLanguage()

  return useMemo(() => {
    const words = WORDS[language]
    /** "24 December", "24-dekabr", "24 декабря" */
    const date = (day: string) => {
      const number = Number(day.slice(8))
      const month = words.months[Number(day.slice(5, 7)) - 1]

      return language === "uz" ? `${number}-${month}` : `${number} ${month}`
    }
    const weekday = (index: number) => words.days[index - 1]!
    const shortWeekdayAt = (index: number) => words.short[index - 1]!
    const shortWeekday = (day: string) => shortWeekdayAt(weekdayOf(day))

    return {
      date,
      weekday,
      shortWeekday,
      shortWeekdayAt,
      /** "Thursday, 24 December" */
      long: (day: string) => `${weekday(weekdayOf(day))}, ${date(day)}`,
      /** "Thu, 24 December" */
      short: (at: number) => `${shortWeekday(dayOf(at))}, ${date(dayOf(at))}`,
    }
  }, [language])
}
