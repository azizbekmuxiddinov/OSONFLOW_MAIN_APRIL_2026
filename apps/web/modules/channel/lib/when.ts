"use client"

import { useCallback } from "react"

import { dayOf, useDayLabel } from "@/modules/shop/lib/promo-date"

/** Uzbekistan has one clock and never moves it. */
const OFFSET = "+05:00"

export const clockOf = (at: number) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tashkent",
    hour: "2-digit",
    minute: "2-digit",
  }).format(at)

/** A day and a time of day there, as a moment. */
export const momentOf = (day: string, clock: string) =>
  Date.parse(`${day}T${clock}:00${OFFSET}`)

/** "31 December, 18:00" */
export const useMoment = () => {
  const dayLabel = useDayLabel()

  return useCallback(
    (at: number) =>
      `${dayLabel(dayOf(at), dayOf(Date.now()))}, ${clockOf(at)}`,
    [dayLabel]
  )
}
