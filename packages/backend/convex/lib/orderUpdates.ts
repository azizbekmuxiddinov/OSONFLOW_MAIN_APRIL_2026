import { normalizeWords } from "./shop"

/**
 * The short messages a customer gets when the team moves their order along,
 * with no database in them: the words, the blanks in them, and which language
 * the customer speaks. Templates, never the model, so they cost no tokens.
 *
 * The dashboard imports this file too, so its preview is the real thing.
 */

export const ORDER_UPDATE_KINDS = ["sent", "delivered", "cancelled"] as const
export type OrderUpdateKind = (typeof ORDER_UPDATE_KINDS)[number]

export const ORDER_UPDATE_LANGUAGES = ["uz", "ru", "en"] as const
export type OrderUpdateLanguage = (typeof ORDER_UPDATE_LANGUAGES)[number]

export type OrderUpdateTexts = Record<OrderUpdateLanguage, string>
export type OrderUpdateSettings = Record<
  OrderUpdateKind,
  { enabled: boolean; texts: OrderUpdateTexts }
>

export const MAX_ORDER_UPDATE_LENGTH = 500

/** The blanks as they are written in each language's own words. */
export const PLACEHOLDERS: Record<
  OrderUpdateLanguage,
  { name: string; number: string }
> = {
  uz: { name: "{ism}", number: "{raqam}" },
  ru: { name: "{имя}", number: "{номер}" },
  en: { name: "{name}", number: "{number}" },
}

export const DEFAULT_ORDER_UPDATES: OrderUpdateSettings = {
  sent: {
    enabled: true,
    texts: {
      uz: "{ism}, №{raqam} buyurtmangiz yo'lga chiqdi.",
      ru: "{имя}, ваш заказ №{номер} уже в пути.",
      en: "{name}, your order №{number} is on its way.",
    },
  },
  delivered: {
    enabled: false,
    texts: {
      uz: "{ism}, №{raqam} buyurtmangiz yetkazildi. Xaridingiz uchun rahmat!",
      ru: "{имя}, ваш заказ №{номер} доставлен. Спасибо за покупку!",
      en: "{name}, your order №{number} has been delivered. Thank you for shopping with us!",
    },
  },
  cancelled: {
    enabled: true,
    texts: {
      uz: "{ism}, №{raqam} buyurtmangiz bekor qilindi. Savolingiz bo'lsa, shu yerga yozing.",
      ru: "{имя}, ваш заказ №{номер} отменён. Если есть вопросы, напишите нам здесь.",
      en: "{name}, your order №{number} has been cancelled. If you have a question, write to us here.",
    },
  },
}

/* ── blanks ─────────────────────────────────────────────────────────────── */

const BLANK = /\{([^{}]*)\}/g

const FIELD_OF_WORD = new Map<string, "name" | "number">(
  Object.values(PLACEHOLDERS).flatMap((words) =>
    (["name", "number"] as const).map(
      (field) => [words[field].slice(1, -1), field] as const
    )
  )
)

const fieldOf = (word: string) => FIELD_OF_WORD.get(word.trim().toLowerCase())

export type OrderUpdateTextProblem =
  | { problem: "empty" }
  | { problem: "too_long" }
  | { problem: "unknown_blank"; blank: string }

/** What stops a text from being sent as written, or null when nothing does. */
export const checkOrderUpdateText = (
  text: string
): OrderUpdateTextProblem | null => {
  if (!text.trim()) {
    return { problem: "empty" }
  }

  if (text.trim().length > MAX_ORDER_UPDATE_LENGTH) {
    return { problem: "too_long" }
  }

  for (const [blank, word] of text.matchAll(BLANK)) {
    if (!fieldOf(word!)) {
      return { problem: "unknown_blank", blank }
    }
  }

  // A brace with no partner is a blank that lost half of itself.
  const stray = text.replace(BLANK, "").match(/[{}]\S*/)

  return stray ? { problem: "unknown_blank", blank: stray[0] } : null
}

/**
 * Fills the blanks. A customer who gave no name leaves no gap behind: the
 * comma that followed it goes too, and the sentence starts with a capital.
 */
export const renderOrderUpdate = (
  text: string,
  { number, customerName }: { number: number; customerName: string }
) => {
  const name = customerName.trim().split(/\s+/)[0] ?? ""
  let filled = text.replace(BLANK, (blank, word: string) => {
    const field = fieldOf(word)
    return field === "name" ? name : field === "number" ? String(number) : blank
  })

  if (!name) {
    filled = filled
      .replace(/[ \t]+([,!.?])/g, "$1")
      .replace(/,+([!.?])/g, "$1")
      .replace(/^[ \t]*[,!.?]+[ \t]*/gm, "")
      .replace(/[ \t]{2,}/g, " ")
      .replace(/^\s*(\p{Ll})/u, (start) => start.toUpperCase())
  }

  return filled.trim()
}

/* ── the customer's language ────────────────────────────────────────────── */

/** Compared after `normalizeWords`, so one list covers both Uzbek alphabets. */
const wordSet = (words: string) =>
  new Set(words.split(" ").map((word) => normalizeWords(word)))

const UZBEK_WORDS = wordSet(
  "salom assalomu alaykum rahmat raxmat kerak kerakmi bormi yo'q yoq qancha qanday qanaqa qachon qayerda qayerga qaysi narxi narxlar menga meni mening sizga sizda sizning sizlar olaman olmoqchiman olsam bo'ladi bo'ladimi bo'lsa buyurtma buyurtmam bering yuboring yetkazib yetkazish manzil manzilim telefon raqamim uchun bilan bitta ikkita uchta xo'p mayli bugun ertaga hozir nechi necha pul so'm iltimos tushunarli roziman tasdiqlayman uy ko'cha ko'chasi kvartal tuman tumani mahalla viloyati shahar shahri"
)
const RUSSIAN_LATIN_WORDS = wordSet(
  "skolko privet zdravstvuyte spasibo hochu xochu mojno mozhno nujno nuzhno kogda"
)
const ENGLISH_WORDS = wordSet(
  "the is are you your want would like how much please yes hello hi hey thanks thank my have has when need what where which price deliver order can get this that and with street apartment"
)
const UZBEK_ENDING =
  /(aman|yman|moqchi|moqchiman|ingiz|angiz|imiz|larni|yapti|ibdi|mikan|misiz|sizmi)$/

const languageOfLine = (
  line: string
): { language: OrderUpdateLanguage; weight: number } | null => {
  const text = line.replace(/https?:\/\/\S+/g, " ")
  const cyrillic = (text.match(/[а-яёўқғҳ]/gi) ?? []).length
  const latin = (text.match(/[a-z]/gi) ?? []).length

  if (cyrillic + latin < 2) {
    return null
  }

  const words = normalizeWords(text).split(" ").filter(Boolean)
  const count = (set: Set<string>) =>
    words.filter((word) => set.has(word)).length
  const uzbek =
    count(UZBEK_WORDS) +
    words.filter((word) => word.length >= 6 && UZBEK_ENDING.test(word)).length

  if (cyrillic >= latin) {
    // Russian writes these two the same way, so in Cyrillic they prove nothing.
    const shared = words.filter(
      (word) => word === "kvartal" || word === "telefon"
    ).length

    if (/[ўқғҳ]/i.test(text) || uzbek > shared) {
      return { language: "uz", weight: 2 }
    }

    // Letters Uzbek does not use make it Russian; a bare name or street does not.
    return { language: "ru", weight: /[ыщь]/i.test(text) ? 2 : 1 }
  }

  const english = count(ENGLISH_WORDS)
  const russian = count(RUSSIAN_LATIN_WORDS)
  const uzbekScore = uzbek + (/[og][ʻʼ‘’'`]/i.test(text) ? 1 : 0)
  const best = Math.max(english, russian, uzbekScore)

  if (best === 0) {
    return null
  }

  return {
    language: uzbekScore === best ? "uz" : russian === best ? "ru" : "en",
    weight: 2,
  }
}

const LANGUAGE_NAMES: Record<OrderUpdateLanguage, string> = {
  uz: "Uzbek",
  ru: "Russian",
  en: "English",
}

/**
 * Names the language for the assistant when a message makes it plain, or
 * nothing. Told in English what to do, it sometimes answers an Uzbek customer
 * in English. A line that could be Kazakh, Tajik or Ukrainian is left alone.
 */
export const answerInLanguage = (message: string) => {
  if (/[әңөұүһіїєґӣӯҷ]/i.test(message)) {
    return null
  }

  const found = languageOfLine(message)

  if (!found || found.weight < 2) {
    return null
  }

  const isCyrillic = /[а-яёўқғҳ]/i.test(message)
  const alphabet =
    found.language !== "uz"
      ? ""
      : isCyrillic
        ? " in Cyrillic letters"
        : " in Latin letters"

  // Word for word from English, these come out as "human engineer" and "bilim
  // bazasi", which no shop would say to a customer.
  const wording = {
    uz: isCyrillic
      ? ` Never write "инсон", "агент", "оператор" or "билим базаси": a person from the team is "ходимимиз", and when you do not know something say "бу ҳақда маълумотим йўқ".`
      : ` Never write "inson", "agent", "operator" or "bilim bazasi": a person from the team is "xodimimiz", and when you do not know something say "bu haqda ma'lumotim yo'q".`,
    ru: ` Never write "база знаний" or "агент": a person from the team is "наш сотрудник", and when you do not know something say "у меня нет информации об этом".`,
    en: ` Never mention a knowledge base or an agent: say "a person from our team".`,
  }[found.language]

  return `The customer's last message is in ${LANGUAGE_NAMES[found.language]}. Answer in ${LANGUAGE_NAMES[found.language]}${alphabet}, whatever language the notes above are in.${wording}`
}

/**
 * The language of someone's messages, newest first. Each message has a vote,
 * so one borrowed word does not decide it; a tie goes to the newer one.
 */
export const detectOrderUpdateLanguage = (
  lines: string[]
): OrderUpdateLanguage | null => {
  const votes = new Map<OrderUpdateLanguage, number>()

  for (const line of lines) {
    const vote = languageOfLine(line)

    if (vote) {
      votes.set(vote.language, (votes.get(vote.language) ?? 0) + vote.weight)
    }
  }

  let winner: OrderUpdateLanguage | null = null

  for (const [language, weight] of votes) {
    if (winner === null || weight > votes.get(winner)!) {
      winner = language
    }
  }

  return winner
}

/** "ru-RU" from a phone or browser, when it is a language we write in. */
export const languageOfCode = (code?: string): OrderUpdateLanguage | null =>
  ORDER_UPDATE_LANGUAGES.find((language) =>
    code?.toLowerCase().startsWith(language)
  ) ?? null
