import type { OrderUpdateLanguage } from "./orderUpdates"
import { firstName } from "./courierTexts"

/** What a customer is sent about reviews, and what the team hears of a bad one. */

type Language = OrderUpdateLanguage

const hello = (name: string) =>
  /^\p{L}/u.test(name.trim()) ? `${firstName(name)}, ` : ""

const capital = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1)

/** The dashboard shows this one too, so the owner sees what will be sent. */
export const reviewAskText = (
  language: Language,
  customerName: string,
  link: string
) =>
  capital(
    `${hello(customerName)}${
      {
        uz: `buyurtmangiz yoqdimi? Baho qo'ying, bu boshqa xaridorlarga tanlashda yordam beradi:`,
        ru: `понравился ли вам заказ? Оставьте оценку, она поможет другим покупателям с выбором:`,
        en: `did you like your order? Leave a rating, it helps other buyers choose:`,
      }[language]
    } ${link}`
  )

/** In Telegram the stars are buttons under the message, one product at a time. */
export const reviewStarsText = (
  language: Language,
  customerName: string,
  productName: string
) =>
  ({
    uz: `${capital(`${hello(customerName)}buyurtmangiz yoqdimi?`)}\n\n${productName}\n5 yulduzdan nechta qo'yasiz?`,
    ru: `${capital(`${hello(customerName)}понравился ли вам заказ?`)}\n\n${productName}\nСколько звёзд из 5 поставите?`,
    en: `${capital(`${hello(customerName)}did you like your order?`)}\n\n${productName}\nHow many stars out of 5?`,
  })[language]

export const REVIEW_TAPS: Record<
  Language,
  {
    next: (productName: string) => string
    thanks: string
    open: string
    /** Under what they rated `BAD_STARS` or less. */
    wordsBad: (productName: string) => string
    words: (productName: string) => string
    placeholder: string
    saved: string
    tooLate: string
    full: string
  }
> = {
  uz: {
    next: (name) => `Rahmat!\n\n${name}\nBunga-chi, nechta yulduz?`,
    thanks: "Rahmat, bahongizni yozib qo'ydik. 7 kun ichida o'zgartira olasiz.",
    open: "Sharhimni ochish",
    wordsBad: (name) =>
      `${name}: nima yoqmadi? Shu xabarga javob qilib yozing yoki rasm yuboring, do'kon o'qiydi.`,
    words: (name) =>
      `${name} haqida bir-ikki so'z yoki rasm qo'shasizmi? Shu xabarga javob qilib yuboring. Ixtiyoriy.`,
    placeholder: "Sharhingiz",
    saved: "Rahmat, sharhingizga qo'shdik.",
    tooLate: "Bu sharhni endi o'zgartirib bo'lmaydi.",
    full: "Sharhga 3 tagacha rasm qo'shsa bo'ladi.",
  },
  ru: {
    next: (name) => `Спасибо!\n\n${name}\nА здесь сколько звёзд?`,
    thanks:
      "Спасибо, оценка записана. Изменить её можно в течение 7 дней.",
    open: "Открыть мой отзыв",
    wordsBad: (name) =>
      `${name}: что не понравилось? Напишите в ответ на это сообщение или пришлите фото, магазин прочитает.`,
    words: (name) =>
      `${name}: хотите добавить пару слов или фото? Ответьте на это сообщение. Это по желанию.`,
    placeholder: "Ваш отзыв",
    saved: "Спасибо, добавили к отзыву.",
    tooLate: "Этот отзыв уже нельзя изменить.",
    full: "К отзыву можно добавить не больше 3 фото.",
  },
  en: {
    next: (name) => `Thank you!\n\n${name}\nHow many stars for this one?`,
    thanks: "Thank you, your rating is saved. You can change it for 7 days.",
    open: "Open my review",
    wordsBad: (name) =>
      `${name}: what was wrong? Reply to this message in words or with a photo, the shop will read it.`,
    words: (name) =>
      `${name}: want to add a few words or a photo? Reply to this message. Only if you like.`,
    placeholder: "Your review",
    saved: "Thank you, added to your review.",
    tooLate: "This review can no longer be changed.",
    full: "A review can have up to 3 photos.",
  },
}

export const starsLine = (stars: number) =>
  "★".repeat(stars) + "☆".repeat(5 - stars)

/**
 * For the team's Telegram. Names and words are already safe to put in HTML.
 * Sent for `BAD_STARS` and less.
 */
export const badReviewAlert = (
  language: Language,
  review: {
    number: number
    name: string
    phone: string
    items: Array<{ name: string; stars: number; text?: string }>
  }
) => {
  const { number, name, phone, items } = review

  return [
    {
      uz: `<b>№${number}</b> buyurtmaga yomon baho qo'yildi`,
      ru: `<b>№${number}</b>: плохая оценка заказа`,
      en: `<b>№${number}</b>: a bad rating for this order`,
    }[language],
    ...items.map(
      (item) =>
        `${starsLine(item.stars)} ${item.name}${item.text ? `\n«${item.text}»` : ""}`
    ),
    `${name}, ${phone}`,
    {
      uz: "Qo'ng'iroq qilib, nima bo'lganini so'rang. Mijoz sharhini 7 kun ichida o'zgartira oladi.",
      ru: "Позвоните и спросите, что случилось. Клиент может изменить отзыв в течение 7 дней.",
      en: "Call and ask what happened. The customer can change their review for 7 days.",
    }[language],
  ].join("\n\n")
}

export const REVIEWS_BUTTON: Record<Language, string> = {
  uz: "Sharhlarni ochish",
  ru: "Открыть отзывы",
  en: "Open reviews",
}
