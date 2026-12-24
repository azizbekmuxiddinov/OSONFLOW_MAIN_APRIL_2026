"use client"

import { useCallback } from "react"

import { useLanguage } from "@/lib/i18n/language-provider"

const TIME_ZONE = "Asia/Tashkent"

const UZ_MONTHS = [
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
]

/** A moment as a calendar day in Uzbekistan: 2026-12-31. */
export const dayOf = (at: number) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at)

/** The last day a code works; it ends at the midnight after it. */
export const lastDayOf = (endsAt: number) => dayOf(endsAt - 1)

/** "31 December", with the year only when it is not this one. */
export const useDayLabel = () => {
  const { language } = useLanguage()

  return useCallback(
    (day: string, today: string) => {
      const [year, month, date] = day.split("-").map(Number) as [
        number,
        number,
        number,
      ]
      const isThisYear = today.startsWith(`${year}-`)

      if (language === "uz") {
        return `${isThisYear ? "" : `${year}-yil `}${date}-${UZ_MONTHS[month - 1]}`
      }

      return new Intl.DateTimeFormat(language === "ru" ? "ru-RU" : "en-GB", {
        timeZone: "UTC",
        day: "numeric",
        month: "long",
        ...(isThisYear ? {} : { year: "numeric" }),
      }).format(Date.UTC(year, month - 1, date))
    },
    [language]
  )
}
