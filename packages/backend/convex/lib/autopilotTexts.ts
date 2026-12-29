import { dateIn } from "./bookingMessages"
import { dayOf } from "./bookingTimes"
import type { OrderUpdateLanguage } from "./orderUpdates"
import { describeLine, groupDigits } from "./shop"

/**
 * What Autopilot writes to a customer first, with no database in it. Templates,
 * never the model, so a price in them is always the real one and they cost no
 * tokens. The dashboard imports this file too, so its preview is the real thing.
 */

export const AUTOPILOT_KINDS = [
  "unfinished",
  "back_in_stock",
  "win_back",
] as const
export type AutopilotKind = (typeof AUTOPILOT_KINDS)[number]

export type AutopilotLanguage = OrderUpdateLanguage
export const AUTOPILOT_LANGUAGES = ["uz", "ru", "en"] as const
export type AutopilotTexts = Record<AutopilotLanguage, string>

/** All under a day, which is as long as Instagram and WhatsApp allow. */
export const DELAY_HOURS = [1, 3, 6, 20] as const
export const DEFAULT_DELAY_HOURS = 3
export const QUIET_DAYS = [30, 60, 90] as const
export const DEFAULT_QUIET_DAYS = 60
export const MAX_AUTOPILOT_TEXT = 500

/* ── blanks ─────────────────────────────────────────────────────────────── */

export type Blank = "name" | "order" | "total" | "product" | "price"

export const BLANKS: Record<AutopilotLanguage, Record<Blank, string>> = {
  uz: {
    name: "{ism}",
    order: "{buyurtma}",
    total: "{jami}",
    product: "{mahsulot}",
    price: "{narx}",
  },
  ru: {
    name: "{имя}",
    order: "{заказ}",
    total: "{итого}",
    product: "{товар}",
    price: "{цена}",
  },
  en: {
    name: "{name}",
    order: "{order}",
    total: "{total}",
    product: "{product}",
    price: "{price}",
  },
}

export const KIND_BLANKS: Record<AutopilotKind, readonly Blank[]> = {
  unfinished: ["name", "order", "total"],
  back_in_stock: ["name", "product", "price"],
  win_back: ["name", "product"],
}

/** Without these the customer would not know what they are saying yes to. */
const NEEDED: Record<AutopilotKind, readonly Blank[]> = {
  unfinished: ["order", "total"],
  back_in_stock: ["product"],
  win_back: [],
}

const FIELD_OF_WORD = new Map<string, Blank>(
  Object.values(BLANKS).flatMap((words) =>
    (Object.keys(words) as Blank[]).map(
      (field) => [words[field].slice(1, -1), field] as const
    )
  )
)

const BLANK = /\{([^{}]*)\}/g
const fieldOf = (word: string) => FIELD_OF_WORD.get(word.trim().toLowerCase())

export const DEFAULT_AUTOPILOT_TEXTS: Record<AutopilotKind, AutopilotTexts> = {
  unfinished: {
    uz: "{ism}, buyurtmangiz hali rasmiylashtirilmadi:\n{buyurtma}\nYetkazib berish bilan jami {jami}. Rasmiylashtiraymizmi?",
    ru: "{имя}, ваш заказ ещё не оформлен:\n{заказ}\nИтого с доставкой {итого}. Оформляем?",
    en: "{name}, your order isn't placed yet:\n{order}\nWith delivery it comes to {total}. Shall we place it?",
  },
  back_in_stock: {
    uz: "{ism}, siz so'ragan mahsulot yana sotuvda: {mahsulot}, {narx}. Buyurtma berasizmi?",
    ru: "{имя}, товар, о котором вы спрашивали, снова в продаже: {товар}, {цена}. Оформляем заказ?",
    en: "{name}, what you asked about is back: {product}, {price}. Would you like to order it?",
  },
  win_back: {
    uz: "{ism}, assalomu alaykum! Avval bizdan {mahsulot} xarid qilgan edingiz. Yana biror narsa kerak bo'lsa, shu yerga yozing, yordam beramiz.",
    ru: "{имя}, здравствуйте! Вы уже покупали у нас: {товар}. Если понадобится что-то ещё, напишите сюда, поможем.",
    en: "{name}, hello! You bought {product} from us before. If you need anything else, write to us here and we'll help.",
  },
}

export type AutopilotTextProblem =
  | { problem: "empty" }
  | { problem: "too_long" }
  | { problem: "unknown_blank"; blank: string }
  | { problem: "missing_blank"; blank: string }

/** What stops a text from being sent as written, or null when nothing does. */
export const checkAutopilotText = (
  kind: AutopilotKind,
  language: AutopilotLanguage,
  text: string
): AutopilotTextProblem | null => {
  if (!text.trim()) {
    return { problem: "empty" }
  }

  if (text.trim().length > MAX_AUTOPILOT_TEXT) {
    return { problem: "too_long" }
  }

  const used = new Set<Blank>()

  for (const [blank, word] of text.matchAll(BLANK)) {
    const field = fieldOf(word!)

    if (!field || !KIND_BLANKS[kind].includes(field)) {
      return { problem: "unknown_blank", blank }
    }

    used.add(field)
  }

  // A brace with no partner is a blank that lost half of itself.
  const stray = text.replace(BLANK, "").match(/[{}]\S*/)

  if (stray) {
    return { problem: "unknown_blank", blank: stray[0] }
  }

  const missing = NEEDED[kind].find((field) => !used.has(field))

  return missing
    ? { problem: "missing_blank", blank: BLANKS[language][missing] }
    : null
}

/**
 * Fills the blanks. A customer who gave no name leaves no gap behind: the
 * comma that followed it goes too, and the sentence starts with a capital.
 */
const fill = (text: string, values: Partial<Record<Blank, string>>): string => {
  const name = values.name?.trim().split(/\s+/)[0] ?? ""
  // The name goes in first, so tidying up never touches a product's own name.
  let filled = text.replace(BLANK, (blank, word: string) =>
    fieldOf(word) === "name" ? name : blank
  )

  if (!name) {
    filled = filled
      .replace(/[ \t]+([,!.?])/g, "$1")
      .replace(/,+([!.?])/g, "$1")
      .replace(/^[ \t]*[,!.?]+[ \t]*/gm, "")
      .replace(/[ \t]{2,}/g, " ")
      .replace(/^\s*(\p{Ll})/u, (start) => start.toUpperCase())
  }

  return filled
    .replace(BLANK, (blank, word: string) => {
      const field = fieldOf(word)
      return field ? (values[field] ?? "") : blank
    })
    .trim()
}

/* ── the whole message ──────────────────────────────────────────────────── */

export const moneyIn = (language: AutopilotLanguage, value: number) =>
  `${groupDigits(value)} ${language === "ru" ? "сум" : "so'm"}`

/** A code the owner attached, as far as the customer needs to know it. */
export type OfferedCode = {
  code: string
  kind: "percent" | "fixed"
  value: number
  minOrder?: number
  endsAt?: number
}

export type AutopilotFacts =
  | {
      kind: "unfinished"
      name: string
      lines: Array<{ name: string; option?: string; quantity: number }>
      total: number
      /** The total they were shown, when it is not the total any more. */
      previousTotal?: number
      /** Their own code, already counted in `total`. */
      usedCode?: string
      /** The owner's code, and what the order comes to with it. */
      offer?: { code: string; total: number }
    }
  | { kind: "back_in_stock"; name: string; product: string; price: number }
  | {
      kind: "win_back"
      name: string
      product: string
      offer?: OfferedCode
    }

const EXTRA: Record<
  AutopilotLanguage,
  {
    updated: (previous: string) => string
    used: (code: string) => string
    offer: (code: string, total: string) => string
    code: (code: string, off: string, from?: string, until?: string) => string
  }
> = {
  uz: {
    updated: (previous) => `Hisob yangilandi, avval ${previous} edi.`,
    used: (code) => `${code} promokodingiz hisobga olingan.`,
    offer: (code, total) =>
      `${code} promokodini yozsangiz, jami ${total} bo'ladi.`,
    code: (code, off, from, until) =>
      `Buyurtma berishda ${code} promokodini yozing: ${from ? `${from}dan boshlab ` : ""}${off} chegirma${until ? `, ${until}gacha` : ""}.`,
  },
  ru: {
    updated: (previous) => `Сумма обновилась, раньше было ${previous}.`,
    used: (code) => `Ваш промокод ${code} уже учтён.`,
    offer: (code, total) => `Напишите промокод ${code}, и выйдет ${total}.`,
    code: (code, off, from, until) =>
      `Напишите при заказе промокод ${code}: скидка ${off}${from ? ` на заказы от ${from}` : ""}${until ? `, до ${until}` : ""}.`,
  },
  en: {
    updated: (previous) => `The total has changed, it was ${previous} before.`,
    used: (code) => `Your promo code ${code} is already counted.`,
    offer: (code, total) =>
      `Type the promo code ${code} and it comes to ${total}.`,
    code: (code, off, from, until) =>
      `Type the promo code ${code} when you order: ${off} off${from ? ` on orders from ${from}` : ""}${until ? `, until ${until}` : ""}.`,
  },
}

/**
 * The owner's words with this customer's order in them, then a line of ours
 * for whatever changes the price. That line is only there while it is true.
 */
export const autopilotMessage = (
  text: string,
  language: AutopilotLanguage,
  facts: AutopilotFacts
) => {
  const extra = EXTRA[language]
  const money = (value: number) => moneyIn(language, value)

  switch (facts.kind) {
    case "unfinished": {
      const { total, previousTotal, usedCode, offer } = facts

      return [
        fill(text, {
          name: facts.name,
          order: facts.lines.map(describeLine).join("\n"),
          total: money(total),
        }),
        ...(previousTotal !== undefined && previousTotal !== total
          ? [extra.updated(money(previousTotal))]
          : []),
        ...(usedCode
          ? [extra.used(usedCode)]
          : offer
            ? [extra.offer(offer.code, money(offer.total))]
            : []),
      ].join("\n")
    }
    case "back_in_stock":
      return fill(text, {
        name: facts.name,
        product: facts.product,
        price: money(facts.price),
      })
    case "win_back": {
      const { offer } = facts

      return [
        fill(text, { name: facts.name, product: facts.product }),
        ...(offer
          ? [
              extra.code(
                offer.code,
                offer.kind === "percent"
                  ? `${offer.value}%`
                  : money(offer.value),
                offer.minOrder ? money(offer.minOrder) : undefined,
                // `endsAt` is the first moment it no longer works.
                offer.endsAt !== undefined
                  ? dateIn(language, dayOf(offer.endsAt - 1))
                  : undefined
              ),
            ]
          : []),
      ].join("\n")
    }
  }
}

export const productLabel = (product: { name: string; option?: string }) =>
  product.option ? `${product.name} (${product.option})` : product.name
