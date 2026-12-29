import type { OrderUpdateLanguage } from "./orderUpdates"
import {
  bestMatch,
  customerSaidYes,
  lastExchange,
  normalizeWords,
  tokensOf,
  type ChatLine,
} from "./shop"

/** When Autopilot may write, and what a customer agreed to. No database. */

const HOUR_MS = 60 * 60 * 1000
export const DAY_MS = 24 * HOUR_MS
const TASHKENT_OFFSET_MS = 5 * HOUR_MS

/** Nobody hears from Autopilot more often than this, whatever the reason. */
export const ONE_MESSAGE_PER_MS = 3 * DAY_MS
/** An order this soon after a message is one the message brought back. */
export const WON_WITHIN_MS = 3 * DAY_MS
/** Instagram and WhatsApp close 24 hours after the customer's last message. */
export const REMINDER_WINDOW_MS = 23.5 * HOUR_MS

const MORNING_HOUR = 9
const EVENING_HOUR = 21

/** The same moment, or the next morning when it falls in the night. */
export const politeTime = (at: number) => {
  const local = at + TASHKENT_OFFSET_MS
  const midnight = Math.floor(local / DAY_MS) * DAY_MS
  const hour = (local - midnight) / HOUR_MS

  if (hour >= MORNING_HOUR && hour < EVENING_HOUR) {
    return at
  }

  return (
    midnight +
    (hour < MORNING_HOUR ? 0 : DAY_MS) +
    MORNING_HOUR * HOUR_MS -
    TASHKENT_OFFSET_MS
  )
}

/**
 * When to remind someone who went quiet at `quietSince`. Never at night; when
 * the morning would be past the 24 hours the messaging apps allow, the evening
 * before it.
 */
export const reminderTime = (quietSince: number, delayHours: number) => {
  const due = politeTime(quietSince + delayHours * HOUR_MS)

  return due - quietSince < REMINDER_WINDOW_MS
    ? due
    : due - (24 - EVENING_HOUR + MORNING_HOUR) * HOUR_MS - 5 * 60 * 1000
}

/* ── what the customer said ─────────────────────────────────────────────── */

/** Compared after `normalizeWords`, so one list covers both Uzbek alphabets. */
const NOT_WANTED =
  /(^| )(kerak ?mas|kerak emas|olmayman|olmaymiz|xohlamayman|istamayman|bekor kil\w*|fikrimdan kaytdim|ne nado|ne nujno|ne budu|ne xochu|peredumal\w*|otmen\w*|dont vant|do not vant|not interested|no longer|no thanks|no thank you|cancel)( |$)/
const JUST_NO = /^(yok|yo k|net|no|nope)( |$)/

/** They already turned the order down; a reminder would only annoy them. */
export const turnedItDown = (texts: string[]) =>
  texts.some((text) => {
    const words = normalizeWords(text)

    return (
      NOT_WANTED.test(words) ||
      (JUST_NO.test(words) && words.split(" ").length <= 3)
    )
  })

const ASKS_TO_HEAR =
  /(xabar ber|xabar kil|xabar yubor|habar ber|aytib koy|aytib yubor|aytvor|eslatib|yozib yubor|yozvor|soobsh|napishite kogda|napishi kogda|napomni|uvedom|dayte znat|day znat|let me knov|notify|tell me vhen|message me)/
const ASKS_NOT_TO =
  /(bermang|kilmang|kerak emas|kerakmas|ne nado|ne nujno|dont|do not)/

/**
 * A clear yes to hearing when this product is back: they asked for it
 * themselves, or answered yes to being asked about this very product.
 */
export const agreedToHear = (productName: string, chat: ChatLine[]) => {
  const last = chat[chat.length - 1]

  if (last?.role !== "user") {
    return false
  }

  const words = normalizeWords(last.text)

  if (ASKS_TO_HEAR.test(words)) {
    return !ASKS_NOT_TO.test(words)
  }

  const [offer] = lastExchange(chat)
  const offered = tokensOf(offer?.text ?? "")
  const name = tokensOf(productName)

  return (
    customerSaidYes(chat) &&
    name.filter((word) => bestMatch(word, offered) > 0).length * 2 >=
      name.length
  )
}

/* ── the sentences of the assistant's tool ──────────────────────────────── */

type Speech = { language: OrderUpdateLanguage; isCyrillicUzbek: boolean }

/** `phone`: a website visitor may be gone by then, so a number helps. */
export const waitSentences = ({ language, isCyrillicUzbek }: Speech) => {
  const pick = (texts: {
    uz: string
    cyrillic: string
    ru: string
    en: string
  }) =>
    language === "uz" && isCyrillicUzbek ? texts.cyrillic : texts[language]

  return {
    offer: (product: string) =>
      pick({
        uz: `Hozir sotuvda yo'q: ${product}. Kelishi bilan sizga shu yerda xabar beraymi?`,
        cyrillic: `Ҳозир сотувда йўқ: ${product}. Келиши билан сизга шу ерда хабар берайми?`,
        ru: `Сейчас нет в наличии: ${product}. Написать вам здесь, когда появится?`,
        en: `Out of stock right now: ${product}. Shall I write to you here when it's back?`,
      }),
    saved: (product: string, asksPhone: boolean) =>
      pick({
        uz: `Yozib qo'ydim: ${product}. Kelishi bilan shu yerga yozamiz.${asksPhone ? " Telefon raqamingizni ham qoldirsangiz, chatni yopib qo'ysangiz ham do'kon siz bilan bog'lana oladi." : ""}`,
        cyrillic: `Ёзиб қўйдим: ${product}. Келиши билан шу ерга ёзамиз.${asksPhone ? " Телефон рақамингизни ҳам қолдирсангиз, чатни ёпиб қўйсангиз ҳам дўкон сиз билан боғлана олади." : ""}`,
        ru: `Записал: ${product}. Напишем сюда, как только появится.${asksPhone ? " Оставьте и номер телефона: так магазин сможет связаться с вами, даже если вы закроете чат." : ""}`,
        en: `Noted: ${product}. We'll write here as soon as it's back.${asksPhone ? " Leave your phone number too, so the shop can reach you even if you close this chat." : ""}`,
      }),
    phoneSaved: () =>
      pick({
        uz: "Rahmat, raqamingizni ham yozib qo'ydim.",
        cyrillic: "Раҳмат, рақамингизни ҳам ёзиб қўйдим.",
        ru: "Спасибо, номер тоже записал.",
        en: "Thank you, I've noted your number too.",
      }),
  }
}
