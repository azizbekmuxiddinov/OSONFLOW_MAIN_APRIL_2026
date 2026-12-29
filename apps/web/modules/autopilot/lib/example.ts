import {
  autopilotMessage,
  type AutopilotKind,
  type AutopilotLanguage,
  type OfferedCode,
} from "@workspace/backend/lib/autopilotTexts"
import { discountFor } from "@workspace/backend/lib/shop"

export type Example = {
  lines: Array<{ name: string; option?: string; quantity: number }>
  subtotal: number
  total: number
  soldOut: { name: string; price: number }
}

/** Only for a shop with no products yet, which has nothing real to show. */
const SAMPLE: Example = {
  lines: [{ name: "Ryukzak", quantity: 1 }],
  subtotal: 275_000,
  total: 300_000,
  soldOut: { name: "Ryukzak", price: 275_000 },
}

const NAMES: Record<AutopilotLanguage, string> = {
  uz: "Aziza",
  ru: "Азиза",
  en: "Aziza",
}

export const EXAMPLE_YES: Record<AutopilotLanguage, string> = {
  uz: "Ha, rasmiylashtiring",
  ru: "Да, оформляйте",
  en: "Yes, please place it",
}

/** The example order is too small for this code, so its line stays out. */
export const isBelowMinimum = (
  example: Example | null,
  code: OfferedCode | undefined
) =>
  code?.minOrder !== undefined && (example ?? SAMPLE).subtotal < code.minOrder

const fillExample = (
  kind: AutopilotKind,
  language: AutopilotLanguage,
  text: string,
  example: Example | null,
  code?: OfferedCode
) => {
  const { lines, subtotal, total, soldOut } = example ?? SAMPLE
  const name = NAMES[language]

  switch (kind) {
    case "unfinished":
      return autopilotMessage(text, language, {
        kind,
        name,
        lines,
        total,
        offer:
          code && !isBelowMinimum(example, code)
            ? { code: code.code, total: total - discountFor(subtotal, code) }
            : undefined,
      })
    case "back_in_stock":
      return autopilotMessage(text, language, {
        kind,
        name,
        product: soldOut.name,
        price: soldOut.price,
      })
    case "win_back":
      return autopilotMessage(text, language, {
        kind,
        name,
        product: lines[0]!.name,
        offer: code,
      })
  }
}

/** An amount never breaks across lines, however narrow the bubble. */
export const keepAmounts = (text: string) =>
  text
    .replace(/(\d) (?=\d{3}(?!\d))/g, "$1\u00a0")
    .replace(/(\d) (?=so'm|сум)/g, "$1\u00a0")

/** The very message a customer would get, filled with this shop's product. */
export const exampleMessage = (...args: Parameters<typeof fillExample>) =>
  keepAmounts(fillExample(...args))
