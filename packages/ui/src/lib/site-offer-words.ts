import { formatShopPrice, type ShopLanguage } from "./shop-window"

/**
 * What a website offer is made of and what it says by itself. Shared by the
 * script on the shop's website and the dashboard's preview, so what the owner
 * sees is what a visitor gets.
 */

export type OfferKind = "message" | "product" | "discount" | "wheel"
export type OfferPrizeKind = "percent" | "fixed" | "gift" | "none"

export type OfferSlice = {
  /** Null is "no luck this time". */
  id: string | null
  kind: OfferPrizeKind
  value?: number
  text?: string
}

export type OfferWin = {
  prizeId: string | null
  kind: OfferPrizeKind
  value?: number
  text?: string
  minOrder?: number
  code?: string
  endsAt?: number
}

export type OfferSpinResult =
  | { status: "won"; win: OfferWin }
  | { status: "phone" | "already" | "over" | "busy" | "failed" }

export type SiteOffer = {
  id: string
  kind: OfferKind
  title?: string
  text?: string
  button?: string
  question?: string
  product?: {
    id: string
    name: string
    price: number
    imageUrl: string | null
  } | null
  code?: {
    code: string
    kind: "percent" | "fixed"
    value: number
    minOrder?: number
    endsAt?: number
  } | null
  slices?: OfferSlice[]
}

const MONTHS: Record<ShopLanguage, string[]> = {
  uz: "yanvar fevral mart aprel may iyun iyul avgust sentabr oktabr noyabr dekabr".split(
    " "
  ),
  ru: "января февраля марта апреля мая июня июля августа сентября октября ноября декабря".split(
    " "
  ),
  en: "January February March April May June July August September October November December".split(
    " "
  ),
}

/** The last whole day in Uzbekistan before the moment something ends. */
const lastDay = (endsAt: number, language: ShopLanguage) => {
  const at = new Date(endsAt - 1 + 5 * 60 * 60 * 1000)
  const month = MONTHS[language][at.getUTCMonth()]

  return language === "uz"
    ? `${at.getUTCDate()}-${month}`
    : `${at.getUTCDate()} ${month}`
}

type OfferWords = {
  close: string
  copy: string
  copied: string
  useInChat: string
  openChat: string
  orderInChat: string
  look: string
  message: string
  discount: string
  wheel: string
  wheelText: string
  phone: string
  spin: string
  consent: string
  prize: string
  ready: string
  noLuck: string
  noLuckText: string
  backToShop: string
  gift: (phone: string, day: string) => string
  once: string
  until: (day: string) => string
  from: (sum: string) => string
  problem: Record<Exclude<OfferSpinResult["status"], "won">, string>
  /** The visitor's own first message. */
  codeMessage: (code: string) => string
}

export const OFFER_WORDS: Record<ShopLanguage, OfferWords> = {
  uz: {
    close: "Yopish",
    copy: "Nusxalash",
    copied: "Nusxalandi",
    useInChat: "Chatda ishlatish",
    openChat: "Chatni ochish",
    orderInChat: "Chatda buyurtma berish",
    look: "Mahsulotni ko'rish",
    message: "Savolingiz bormi?",
    discount: "Buyurtmangizga chegirma",
    wheel: "G'ildirakni aylantiring",
    wheelText: "Telefon raqamingizni yozing va bir marta aylantiring.",
    phone: "Telefon raqamingiz",
    spin: "Aylantirish",
    consent:
      "Raqamingiz do'konda qoladi. Sovg'a yoki buyurtma bo'yicha sizga qo'ng'iroq qilishlari mumkin.",
    prize: "Sizga chiqdi",
    ready: "Sovg'angiz saqlab qo'yildi",
    noLuck: "Omad kelmadi",
    noLuckText: "Bu safar sovg'a chiqmadi. Aylantirganingiz uchun rahmat.",
    backToShop: "Do'konga qaytish",
    gift: (phone, day) =>
      `${phone} raqamiga yozib qo'ydik. ${day}gacha buyurtma berganda shu raqamni ayting.`,
    once: "bir marta ishlaydi",
    until: (day) => `${day}gacha`,
    from: (sum) => `${sum}dan boshlab`,
    problem: {
      phone: "Raqamni tekshiring: +998 90 123 45 67.",
      already: "Bu taklifda bir marta aylantirish mumkin, siz aylantirgansiz.",
      over: "Sovg'alar tugadi. Bu taklif yopildi.",
      busy: "Hozir juda ko'p odam aylantiryapti. Birozdan keyin urinib ko'ring.",
      failed: "Aloqa uzildi. Yana bir marta bosing, sovg'a yo'qolmaydi.",
    },
    codeMessage: (code) =>
      `Menda ${code} promokodi bor. Shu kod bilan buyurtma bermoqchiman.`,
  },
  ru: {
    close: "Закрыть",
    copy: "Скопировать",
    copied: "Скопировано",
    useInChat: "Применить в чате",
    openChat: "Открыть чат",
    orderInChat: "Заказать в чате",
    look: "Посмотреть товар",
    message: "Есть вопрос?",
    discount: "Скидка на ваш заказ",
    wheel: "Крутите колесо",
    wheelText: "Оставьте номер телефона и крутите один раз.",
    phone: "Ваш номер телефона",
    spin: "Крутить",
    consent:
      "Номер останется у магазина. Вам могут позвонить по поводу приза или заказа.",
    prize: "Вам выпало",
    ready: "Ваш приз сохранён",
    noLuck: "Не повезло",
    noLuckText: "В этот раз приз не выпал. Спасибо, что попробовали.",
    backToShop: "Вернуться в магазин",
    gift: (phone, day) =>
      `Записали приз на номер ${phone}. Назовите его при заказе до ${day}.`,
    once: "действует один раз",
    until: (day) => `до ${day}`,
    from: (sum) => `от ${sum}`,
    problem: {
      phone: "Проверьте номер: +998 90 123 45 67.",
      already: "Крутить можно один раз, и вы уже пробовали.",
      over: "Призы закончились. Предложение закрыто.",
      busy: "Сейчас слишком много желающих. Попробуйте чуть позже.",
      failed: "Связь прервалась. Нажмите ещё раз, приз не пропадёт.",
    },
    codeMessage: (code) =>
      `У меня есть промокод ${code}. Хочу сделать заказ с ним.`,
  },
  en: {
    close: "Close",
    copy: "Copy",
    copied: "Copied",
    useInChat: "Use it in the chat",
    openChat: "Open the chat",
    orderInChat: "Order in chat",
    look: "See the product",
    message: "Do you have a question?",
    discount: "A discount on your order",
    wheel: "Spin the wheel",
    wheelText: "Leave your phone number and spin once.",
    phone: "Your phone number",
    spin: "Spin",
    consent:
      "The shop keeps your number. They may call you about your prize or your order.",
    prize: "You got",
    ready: "Your prize is saved",
    noLuck: "No luck",
    noLuckText: "No prize this time. Thank you for trying.",
    backToShop: "Back to the shop",
    gift: (phone, day) =>
      `We wrote it down for ${phone}. Say this number when you order, until ${day}.`,
    once: "works once",
    until: (day) => `until ${day}`,
    from: (sum) => `on orders from ${sum}`,
    problem: {
      phone: "Check the number: +998 90 123 45 67.",
      already: "One spin each, and you have already had yours.",
      over: "The prizes have run out. This offer is closed.",
      busy: "Too many people are spinning right now. Try again a little later.",
      failed: "The connection dropped. Press again, your prize is safe.",
    },
    codeMessage: (code) =>
      `I have the promo code ${code}. I'd like to order with it.`,
  },
}

/** "−10%", "−50 000 so'm", or the gift in the owner's words. */
export const prizeLabel = (
  prize: { kind: OfferPrizeKind; value?: number; text?: string },
  language: ShopLanguage
) =>
  prize.kind === "percent"
    ? `−${prize.value}%`
    : prize.kind === "fixed"
      ? `−${formatShopPrice(prize.value ?? 0, language)}`
      : prize.kind === "gift"
        ? (prize.text ?? "")
        : OFFER_WORDS[language].noLuck

/** "on orders from 200 000 so'm · until 11 January · works once" */
export const codeTerms = (
  code: { minOrder?: number; endsAt?: number },
  language: ShopLanguage,
  once = false
) => {
  const words = OFFER_WORDS[language]

  return [
    code.minOrder ? words.from(formatShopPrice(code.minOrder, language)) : null,
    code.endsAt ? words.until(lastDay(code.endsAt, language)) : null,
    once ? words.once : null,
  ]
    .filter(Boolean)
    .join(" · ")
}

export const giftTerms = (
  phone: string,
  endsAt: number,
  language: ShopLanguage
) => OFFER_WORDS[language].gift(phone, lastDay(endsAt, language))

/** +998 90 123 45 67, grouped while it is typed. */
export const formatOfferPhone = (typed: string): string => {
  let digits = typed.replace(/\D/g, "")

  // A whole number pasted after the +998 that is already there.
  if (digits.startsWith("998998")) {
    digits = digits.slice(3)
  }

  if (!digits.startsWith("998")) {
    return typed.trim().startsWith("+")
      ? `+${digits.slice(0, 15)}`
      : digits.length <= 9 && digits
        ? formatOfferPhone(`998${digits}`)
        : digits.slice(0, 15)
  }

  const local = digits.slice(3, 12)

  return [
    "+998",
    local.slice(0, 2),
    local.slice(2, 5),
    local.slice(5, 7),
    local.slice(7, 9),
  ]
    .filter(Boolean)
    .join(" ")
}
