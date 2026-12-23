"use client"

import { useCallback } from "react"
import { ConvexError } from "convex/values"

import { useLanguage } from "@/lib/i18n/language-provider"

/** 1250000 → "1 250 000", with a space that never breaks across lines. */
export const groupDigits = (value: number) =>
  String(Math.round(value)).replace(/\B(?=(\d{3})+$)/g, "\u00a0")

/** Money in the dashboard's language: so'm, or сум in Russian. */
export const useMoney = () => {
  const { language } = useLanguage()

  return useCallback(
    (value: number) =>
      `${groupDigits(value)}\u00a0${language === "ru" ? "сум" : "so'm"}`,
    [language]
  )
}

/** Reads an amount however it was typed or pasted: "690 000 so'm", "690,000.00". */
export const parseAmount = (text: string) => {
  const digits = text
    .trim()
    .replace(/[.,]\d{1,2}(?!\d)/, "")
    .replace(/\D/g, "")

  return digits ? Number(digits.slice(0, 13)) : undefined
}

/** +998901234567 → "+998 90 123 45 67"; anything else is shown as it is. */
export const formatPhone = (phone: string) =>
  phone.replace(
    /^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/,
    "+998\u00a0$1\u00a0$2\u00a0$3\u00a0$4"
  )

/** The server's own explanation when it gave one. */
export const errorText = (error: unknown, fallback: string) =>
  error instanceof ConvexError &&
  typeof (error.data as { message?: unknown })?.message === "string"
    ? (error.data as { message: string }).message
    : fallback
