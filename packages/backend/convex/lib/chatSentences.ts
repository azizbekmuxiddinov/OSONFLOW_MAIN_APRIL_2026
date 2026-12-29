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

const dateOnly = (speech: Speech, day: string) => {
  const text = dateIn(speech.language, day)

  return speech.isCyrillicUzbek ? toCyrillic(text) : text
}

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
  /**
   * With `offerFrom`, their whole cashback balance, the cashback in the quote is
   * still only an offer: the full total stands above it, and the one question
   * at the end is about the total with cashback.
   */
  askYes: (
    quote: Quote,
    phone: string,
    address: string,
    { offerFrom, suggestion }: AskYesExtras = {}
  ) =>
    say(
      speech,
      {
        uz: `Buyurtmangiz:\n{lines}\n${quote.discount === undefined ? "" : "Chegirma ({code}): -{discount}\n"}${quote.bonusUsed && !offerFrom ? "Keshbek: -{bonus}\n" : ""}Yetkazib berish: ${quote.deliveryFee ? "{delivery}" : "bepul"}\nJami: {total}, to'lov naqd, yetkazib berilganda.\nManzil: {address}\nTelefon: {phone}\n${suggestion ? "Bunga {extra} ham mos keladi ({extraPrice}). Kerak bo'lsa, yozing.\n" : ""}${offerFrom ? `Sizda {balance} keshbek bor. ${offerFrom === quote.bonusUsed ? "Uni ishlatsangiz" : "Shu buyurtmada {bonus} ishlatsangiz"}, {withBonus} to'laysiz.\nKeshbek bilan rasmiylashtiraymi?` : "Tasdiqlaysizmi?"}`,
        ru: `Ваш заказ:\n{lines}\n${quote.discount === undefined ? "" : "Скидка ({code}): -{discount}\n"}${quote.bonusUsed && !offerFrom ? "Кэшбэк: -{bonus}\n" : ""}Доставка: ${quote.deliveryFee ? "{delivery}" : "бесплатно"}\nИтого: {total}, оплата наличными при получении.\nАдрес: {address}\nТелефон: {phone}\n${suggestion ? "К этому подойдёт {extra} ({extraPrice}). Если нужно, напишите.\n" : ""}${offerFrom ? `У вас есть кэшбэк: {balance}. ${offerFrom === quote.bonusUsed ? "С ним" : "На этот заказ можно потратить {bonus}, тогда"} к оплате будет {withBonus}.\nОформить с кэшбэком?` : "Оформляем?"}`,
        en: `Your order:\n{lines}\n${quote.discount === undefined ? "" : "Discount ({code}): -{discount}\n"}${quote.bonusUsed && !offerFrom ? "Cashback: -{bonus}\n" : ""}Delivery: ${quote.deliveryFee ? "{delivery}" : "free"}\nTotal: {total}, cash on delivery.\nAddress: {address}\nPhone: {phone}\n${suggestion ? "{extra} goes well with this ({extraPrice}). If you'd like it, just say so.\n" : ""}${offerFrom ? `You have {balance} of cashback. ${offerFrom === quote.bonusUsed ? "With it" : "You can use {bonus} on this order, and then"} you pay {withBonus}.\nShall I place it with the cashback?` : "Shall I place it?"}`,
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
        total: moneyIn(
          speech,
          quote.total + (offerFrom ? (quote.bonusUsed ?? 0) : 0)
        ),
        address,
        phone,
        extra: suggestion?.name ?? "",
        extraPrice: moneyIn(speech, suggestion?.price ?? 0),
        balance: moneyIn(speech, offerFrom ?? 0),
        bonus: moneyIn(speech, quote.bonusUsed ?? 0),
        withBonus: moneyIn(speech, quote.total),
      }
    ),
  /** Asked together with the address, before there is a total to agree to. */
  suggest: (suggestion: { name: string; price: number }) =>
    say(
      speech,
      {
        uz: "Bunga {extra} ham mos keladi, narxi {price}. Qo'shaymi?",
        ru: "К этому подойдёт {extra}, цена {price}. Добавить?",
        en: "{extra} goes well with this, {price}. Shall I add it?",
      },
      { extra: suggestion.name, price: moneyIn(speech, suggestion.price) }
    ),
  placed: (
    number: number,
    total: number,
    { bonusUsed, bonusToEarn }: { bonusUsed?: number; bonusToEarn?: number } = {}
  ) =>
    say(
      speech,
      {
        uz: `Buyurtmangiz qabul qilindi. Raqami: {number}. Jami {total}, to'lov naqd, yetkazib berilganda.${bonusUsed ? " {used} keshbekdan to'landi." : ""}${bonusToEarn ? " Buyurtma yetkazib berilgach, sizga {earn} keshbek qo'shiladi." : ""}`,
        ru: `Ваш заказ принят. Номер: {number}. Итого {total}, оплата наличными при получении.${bonusUsed ? " Кэшбэком оплачено {used}." : ""}${bonusToEarn ? " После доставки вам начислим {earn} кэшбэка." : ""}`,
        en: `Your order is accepted. Number: {number}. Total {total}, cash on delivery.${bonusUsed ? " {used} was paid with cashback." : ""}${bonusToEarn ? " Once it is delivered, you get {earn} of cashback." : ""}`,
      },
      {
        number: String(number),
        total: moneyIn(speech, total),
        used: moneyIn(speech, bonusUsed ?? 0),
        earn: moneyIn(speech, bonusToEarn ?? 0),
      }
    ),
})

type AskYesExtras = {
  offerFrom?: number
  suggestion?: { name: string; price: number }
}

/** How cashback works here, and what this customer has if they may know it. */
export const bonusSentences = (speech: Speech) => {
  const terms = (bonus: { percent: number; maxShare: number }) =>
    say(
      speech,
      {
        uz: `Har bir yetkazib berilgan buyurtmadan {percent}% keshbek qaytadi. ${bonus.maxShare < 100 ? "U bilan keyingi buyurtmadagi mahsulotlarning {share}% gacha qismini to'lash mumkin." : "U bilan keyingi buyurtmadagi mahsulotlar uchun to'lash mumkin."}`,
        ru: `С каждого доставленного заказа возвращается {percent}% кэшбэка. ${bonus.maxShare < 100 ? "Им можно оплатить до {share}% стоимости товаров в следующем заказе." : "Им можно оплатить товары в следующем заказе."}`,
        en: `Every delivered order gives {percent}% back as cashback. ${bonus.maxShare < 100 ? "It can pay for up to {share}% of the products in your next order." : "It can pay for the products in your next order."}`,
      },
      { percent: String(bonus.percent), share: String(bonus.maxShare) }
    )

  return {
    terms,
    balance: (bonus: {
      percent: number
      maxShare: number
      balance: number
      endsAt?: number
    }) =>
      `${say(
        speech,
        bonus.balance
          ? {
              uz: `Sizda {balance} keshbek bor.${bonus.endsAt ? " Uni {day}gacha ishlatishingiz mumkin." : ""}`,
              ru: `У вас есть кэшбэк: {balance}.${bonus.endsAt ? " Его можно потратить до {day}." : ""}`,
              en: `You have {balance} of cashback.${bonus.endsAt ? " You can use it until {day}." : ""}`,
            }
          : {
              uz: "Hozircha sizda keshbek yo'q.",
              ru: "Пока у вас нет кэшбэка.",
              en: "You have no cashback yet.",
            },
        {
          balance: moneyIn(speech, bonus.balance),
          day: bonus.endsAt
            ? dateOnly(speech, dayOf(bonus.endsAt))
            : "",
        }
      )} ${terms(bonus)}`,
    /** The same words for every number, whether it has a balance or not. */
    unproven: (bonus: { percent: number; maxShare: number }) =>
      `${say(speech, {
        uz: "Keshbek miqdorini faqat avval buyurtmangiz yetkazib berilgan suhbatda ayta olaman.",
        ru: "Сумму кэшбэка я могу назвать только в том чате, где вам уже доставляли заказ.",
        en: "I can only tell a cashback amount in the chat where an order of yours was already delivered.",
      })} ${terms(bonus)}`,
    earned: (amount: number) =>
      say(
        speech,
        {
          uz: "Sizga {earn} keshbek qo'shildi, uni keyingi buyurtmada ishlatishingiz mumkin.",
          ru: "Вам начислено {earn} кэшбэка, его можно потратить в следующем заказе.",
          en: "You got {earn} of cashback to use on your next order.",
        },
        { earn: moneyIn(speech, amount) }
      ),
  }
}

/** How a finished sentence is handed to the assistant. */
export const sendThis = (text: string | null | undefined) =>
  text
    ? `\n\nWrite exactly this to the customer, changing no word, name or digit:\n${text}`
    : ""
