import { clockOf, dayOf, endOf, weekdayOf } from "./bookingTimes"
import { dateIn } from "./bookingMessages"
import {
  detectOrderUpdateLanguage,
  type OrderUpdateLanguage,
} from "./orderUpdates"
import { describeLine, groupDigits, type ChatLine, type Quote } from "./shop"

/**
 * The sentences where one wrong word costs the customer something: what is
 * about to be booked or ordered, and what just was. The assistant is handed
 * them finished, in the customer's language, and only passes them on; left to
 * word them itself it mixed up services, prices, weekdays and years.
 */

type Speech = { language: OrderUpdateLanguage; isCyrillicUzbek: boolean }

/** Null for a language there are no sentences in: the assistant words it then. */
export const speechOf = (chat: ChatLine[]): Speech | null => {
  const linesOf = (role: ChatLine["role"]) =>
    chat
      .filter((line) => line.role === role)
      .map((line) => line.text)
      .reverse()
  const said = linesOf("user")
  const language =
    detectOrderUpdateLanguage(said) ??
    detectOrderUpdateLanguage(linesOf("assistant"))

  if (!language) {
    return null
  }

  const letters = said.join(" ")
  const cyrillic = (letters.match(/[а-яёўқғҳ]/gi) ?? []).length
  const latin = (letters.match(/[a-z]/gi) ?? []).length

  return { language, isCyrillicUzbek: language === "uz" && cyrillic > latin }
}

const PAIRS: Array<[RegExp, string]> = [
  [/sh/g, "ш"],
  [/ch/g, "ч"],
  [/o'/g, "ў"],
  [/g'/g, "ғ"],
  [/ya/g, "я"],
  [/yo/g, "ё"],
  [/yu/g, "ю"],
  [/ye/g, "е"],
  [/(^|[^a-zа-яёўқғҳ])e/g, "$1э"],
]
const LETTERS: Record<string, string> = Object.fromEntries(
  [..."abdefghijklmnopqrstuvxyz"].map((letter, index) => [
    letter,
    [..."абдефгҳижклмнопқрстувхйз"][index]!,
  ])
)

/** Our own Uzbek words in the other alphabet; never used on a name. */
const toCyrillic = (text: string) =>
  text.replace(/\p{L}[\p{L}']*/gu, (word) => {
    const lower = PAIRS.reduce(
      (current, [from, to]) => current.replace(from, to),
      word.toLowerCase()
    ).replace(/[a-z]/g, (letter) => LETTERS[letter] ?? letter)

    return word[0] === word[0]!.toUpperCase()
      ? lower[0]!.toUpperCase() + lower.slice(1)
      : lower
  })

/** Picks the words; `names` are put back exactly as the business wrote them. */
const say = (
  speech: Speech,
  texts: Record<OrderUpdateLanguage, string>,
  names: Record<string, string> = {}
) => {
  const text = texts[speech.language]
  const parts = text.split(/(\{\w+\})/)

  return parts
    .map((part) => {
      const name = /^\{(\w+)\}$/.exec(part)?.[1]

      return name
        ? (names[name] ?? "")
        : speech.isCyrillicUzbek
          ? toCyrillic(part)
          : part
    })
    .join("")
}

const WEEKDAYS: Record<OrderUpdateLanguage, string[]> = {
  uz: "dushanba seshanba chorshanba payshanba juma shanba yakshanba".split(" "),
  ru: "понедельник вторник среда четверг пятница суббота воскресенье".split(
    " "
  ),
  en: "Monday Tuesday Wednesday Thursday Friday Saturday Sunday".split(" "),
}

const moneyIn = (speech: Speech, value: number) =>
  `${groupDigits(value)} ${speech.language === "ru" ? "сум" : speech.isCyrillicUzbek ? "сўм" : "so'm"}`

/** "25-dekabr (juma)" */
export const dayIn = (speech: Speech, day: string) => {
  const text = `${dateIn(speech.language, day)} (${WEEKDAYS[speech.language][weekdayOf(day) - 1]})`

  return speech.isCyrillicUzbek ? toCyrillic(text) : text
}

type Slot = { service: string; start: number; minutes: number; price?: number }

const slotIn = (speech: Speech, slot: Slot) =>
  [
    slot.service,
    dayIn(speech, dayOf(slot.start)),
    `${clockOf(slot.start)}-${clockOf(endOf(slot.start, slot.minutes))}`,
    ...(slot.price ? [moneyIn(speech, slot.price)] : []),
  ].join(", ")

export const bookingSentences = (speech: Speech) => ({
  askPhone: (slot: Slot) =>
    say(
      speech,
      {
        uz: "{slot}. Bu vaqt bo'sh.\nYozib qo'yishim uchun telefon raqamingizni yuboring.",
        ru: "{slot}. Это время свободно.\nЧтобы записать вас, пришлите номер телефона.",
        en: "{slot}. This time is free.\nTo book it, please send your phone number.",
      },
      { slot: slotIn(speech, slot) }
    ),
  askYes: (slot: Slot, phone: string) =>
    say(
      speech,
      {
        uz: "{slot}.\nTelefon: {phone}\nTasdiqlaysizmi?",
        ru: "{slot}.\nТелефон: {phone}\nЗаписываем?",
        en: "{slot}.\nPhone: {phone}\nShall I book it?",
      },
      { slot: slotIn(speech, slot), phone }
    ),
  booked: (slot: Slot, number: number) =>
    say(
      speech,
      {
        uz: "Yozib qo'ydim: {slot}. Yozuv raqami: {number}. Sizni kutamiz!",
        ru: "Готово, вы записаны: {slot}. Номер записи: {number}. Ждём вас!",
        en: "You're booked: {slot}. Booking number: {number}. See you then!",
      },
      { slot: slotIn(speech, slot), number: String(number) }
    ),
  askMove: (from: Slot, to: Slot) =>
    say(
      speech,
      {
        uz: "Hozirgi vaqt: {from}.\nYangi vaqt: {to}.\nKo'chiraymi?",
        ru: "Сейчас: {from}.\nНовое время: {to}.\nПереносим?",
        en: "Now: {from}.\nNew time: {to}.\nShall I move it?",
      },
      { from: slotIn(speech, from), to: slotIn(speech, to) }
    ),
  moved: (slot: Slot) =>
    say(
      speech,
      {
        uz: "Yozuvingiz ko'chirildi: {slot}. Sizni kutamiz!",
        ru: "Запись перенесена: {slot}. Ждём вас!",
        en: "Your booking has been moved: {slot}. See you then!",
      },
      { slot: slotIn(speech, slot) }
    ),
  askCancel: (slot: Slot, number: number) =>
    say(
      speech,
      {
        uz: "№{number} yozuvni bekor qilaymi? {slot}.",
        ru: "Отменить запись №{number}? {slot}.",
        en: "Shall I cancel booking №{number}? {slot}.",
      },
      { slot: slotIn(speech, slot), number: String(number) }
    ),
  cancelled: (slot: Slot) =>
    say(
      speech,
      {
        uz: "Yozuvingiz bekor qilindi: {slot}.",
        ru: "Запись отменена: {slot}.",
        en: "Your booking is cancelled: {slot}.",
      },
      { slot: slotIn(speech, slot) }
    ),
})

/** Free start times as spans: `[540, 750]` is any start from 09:00 to 12:30. */
export const freeTimesSentence = (
  speech: Speech,
  service: { name: string; price?: number },
  days: Array<{ day: string; spans: string[] }>
) =>
  say(
    speech,
    {
      uz: "{service}, bo'sh vaqtlar:\n{days}\nQaysi vaqt qulay?",
      ru: "{service}, свободное время:\n{days}\nКакое время вам удобно?",
      en: "{service}, free times:\n{days}\nWhich time suits you?",
    },
    {
      service: `${service.name}${service.price ? ` (${moneyIn(speech, service.price)})` : ""}`,
      days: days
        .map(({ day, spans }) => `${dayIn(speech, day)}: ${spans.join(", ")}`)
        .join("\n"),
    }
  )

export const orderSentences = (speech: Speech) => ({
  askYes: (quote: Quote, phone: string, address: string) =>
    say(
      speech,
      {
        uz: `Buyurtmangiz:\n{lines}\n${quote.discount === undefined ? "" : "Chegirma ({code}): -{discount}\n"}Yetkazib berish: ${quote.deliveryFee ? "{delivery}" : "bepul"}\nJami: {total}, to'lov naqd, yetkazib berilganda.\nManzil: {address}\nTelefon: {phone}\nTasdiqlaysizmi?`,
        ru: `Ваш заказ:\n{lines}\n${quote.discount === undefined ? "" : "Скидка ({code}): -{discount}\n"}Доставка: ${quote.deliveryFee ? "{delivery}" : "бесплатно"}\nИтого: {total}, оплата наличными при получении.\nАдрес: {address}\nТелефон: {phone}\nОформляем?`,
        en: `Your order:\n{lines}\n${quote.discount === undefined ? "" : "Discount ({code}): -{discount}\n"}Delivery: ${quote.deliveryFee ? "{delivery}" : "free"}\nTotal: {total}, cash on delivery.\nAddress: {address}\nPhone: {phone}\nShall I place it?`,
      },
      {
        lines: quote.lines
          .map(
            (line) =>
              `${describeLine(line)}: ${moneyIn(speech, line.price * line.quantity)}`
          )
          .join("\n"),
        code: quote.promoCode ?? "",
        discount: moneyIn(speech, quote.discount ?? 0),
        delivery: moneyIn(speech, quote.deliveryFee),
        total: moneyIn(speech, quote.total),
        address,
        phone,
      }
    ),
  placed: (number: number, total: number) =>
    say(
      speech,
      {
        uz: "Buyurtmangiz qabul qilindi. Raqami: {number}. Jami {total}, to'lov naqd, yetkazib berilganda.",
        ru: "Ваш заказ принят. Номер: {number}. Итого {total}, оплата наличными при получении.",
        en: "Your order is accepted. Number: {number}. Total {total}, cash on delivery.",
      },
      { number: String(number), total: moneyIn(speech, total) }
    ),
})

/** How a finished sentence is handed to the assistant. */
export const sendThis = (text: string | null | undefined) =>
  text
    ? `\n\nWrite exactly this to the customer, changing no word, name or digit:\n${text}`
    : ""
