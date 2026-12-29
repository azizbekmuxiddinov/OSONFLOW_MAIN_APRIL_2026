"use client"

import { useCallback } from "react"

import { useLanguage } from "@/lib/i18n/language-provider"

const UNITS = {
  en: { million: "M", thousand: "K" },
  uz: { million: "mln", thousand: "ming" },
  ru: { million: "млн", thousand: "тыс." },
}

/** 12500000 → "12.5 mln", for the axis of a chart. */
export const useShortMoney = () => {
  const { language } = useLanguage()

  return useCallback(
    (value: number) => {
      const units = UNITS[language]
      const [amount, unit] =
        value >= 1_000_000
          ? [value / 1_000_000, units.million]
          : value >= 1_000
            ? [value / 1_000, units.thousand]
            : [value, ""]
      const number = String(Math.round(amount * 10) / 10).replace(
        ".",
        language === "en" ? "." : ","
      )

      return unit
        ? `${number}${language === "en" ? "" : "\u00a0"}${unit}`
        : number
    },
    [language]
  )
}
