import { dateIn } from "./bookingMessages"
import type { OrderUpdateLanguage } from "./orderUpdates"
import { lastSaleDay } from "./sale"
import type { Quote } from "./shop"

/**
 * What the assistant says out loud when a wrong word would cost money. The
 * numbers are written out, because a voice left to read "408 000" by itself
 * sometimes says four hundred and eight, zero, zero, zero.
 */

export type SpokenLanguage = OrderUpdateLanguage

type Gender = "m" | "f"

const WORDS = {
  uz: {
    ones: "nol bir ikki uch to'rt besh olti yetti sakkiz to'qqiz".split(" "),
    tens: " o'n yigirma o'ttiz qirq ellik oltmish yetmish sakson to'qson".split(
      " "
    ),
  },
  ru: {
    ones: "ноль один два три четыре пять шесть семь восемь девять десять одиннадцать двенадцать тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать".split(
      " "
    ),
    tens: "  двадцать тридцать сорок пятьдесят шестьдесят семьдесят восемьдесят девяносто".split(
      " "
    ),
    hundreds:
      " сто двести триста четыреста пятьсот шестьсот семьсот восемьсот девятьсот".split(
        " "
      ),
  },
  en: {
    ones: "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
      " "
    ),
    tens: "  twenty thirty forty fifty sixty seventy eighty ninety".split(" "),
  },
}

const SCALES: Record<
  SpokenLanguage,
  Array<string | [string, string, string]>
> = {
  uz: ["", "ming", "million", "milliard", "trillion"],
  ru: [
    "",
    ["тысяча", "тысячи", "тысяч"],
    ["миллион", "миллиона", "миллионов"],
    ["миллиард", "миллиарда", "миллиардов"],
    ["триллион", "триллиона", "триллионов"],
  ],
  en: ["", "thousand", "million", "billion", "trillion"],
}

const russianForm = (value: number, forms: [string, string, string]) => {
  const tens = value % 100
  const units = value % 10

  return tens > 10 && tens < 20
    ? forms[2]
    : units === 1
      ? forms[0]
      : units > 1 && units < 5
        ? forms[1]
        : forms[2]
}

/** 1 to 999. */
const hundredsIn = (
  value: number,
  language: SpokenLanguage,
  gender: Gender
): string[] => {
  const hundred = Math.floor(value / 100)
  const rest = value % 100
  const parts: string[] = []

  if (language === "uz") {
    const { ones, tens } = WORDS.uz
    if (hundred) parts.push(ones[hundred]!, "yuz")
    if (rest >= 10) parts.push(tens[Math.floor(rest / 10)]!)
    if (rest % 10) parts.push(ones[rest % 10]!)
    return parts
  }

  const { ones, tens } = WORDS[language]
  const small = (unit: number) =>
    language === "ru" && gender === "f" && unit <= 2
      ? ["", "одна", "две"][unit]!
      : ones[unit]!

  if (hundred) {
    parts.push(
      ...(language === "ru"
        ? [WORDS.ru.hundreds[hundred]!]
        : [ones[hundred]!, "hundred"])
    )
  }
  if (rest >= 20) {
    parts.push(tens[Math.floor(rest / 10)]!)
    if (rest % 10) parts.push(small(rest % 10))
  } else if (rest) {
    parts.push(small(rest))
  }

  return parts
}

export const numberInWords = (
  value: number,
  language: SpokenLanguage,
  gender: Gender = "m"
): string => {
  let left = Math.round(Math.abs(value))

  if (left === 0) {
    return WORDS[language].ones[0]!
  }

  const groups: string[] = []

  for (let scale = 0; left > 0 && scale < 5; scale += 1) {
    const group = left % 1000
    left = Math.floor(left / 1000)

    if (group) {
      const name = SCALES[language][scale]!
      groups.unshift(
        [
          ...hundredsIn(
            group,
            language,
            scale === 1 ? "f" : scale ? "m" : gender
          ),
          typeof name === "string" ? name : russianForm(group, name),
        ]
          .filter(Boolean)
          .join(" ")
      )
    }
  }

  return groups.join(" ")
}

export const moneyInWords = (value: number, language: SpokenLanguage) =>
  `${numberInWords(value, language)} ${language === "ru" ? "сум" : "so'm"}`

const lineAloud = (
  line: { name: string; option?: string; quantity: number },
  language: SpokenLanguage
) => {
  const amount = {
    uz: () => `${numberInWords(line.quantity, "uz")} dona`,
    ru: () =>
      `${numberInWords(line.quantity, "ru", "f")} ${russianForm(line.quantity, ["штука", "штуки", "штук"])}`,
    en: () => `${numberInWords(line.quantity, "en")} of them`,
  }[language]

  return [
    line.name,
    ...(line.option ? [line.option] : []),
    ...(line.quantity > 1 ? [amount()] : []),
  ].join(", ")
}

/** More than this read aloud is a list nobody listens to. */
const LINES_ALOUD = 3

export const voiceSentences = (language: SpokenLanguage) => {
  const pick = (texts: Record<SpokenLanguage, string>) => texts[language]
  const money = (value: number) => moneyInWords(value, language)
  const number = (value: number) => numberInWords(value, language)

  return {
    salePrice: (sale: {
      price: number
      regularPrice: number
      saleEndsAt?: number
    }) => {
      const was = money(sale.regularPrice)
      const now = money(sale.price)
      const day = sale.saleEndsAt
        ? dateIn(language, lastSaleDay(sale.saleEndsAt))
        : ""

      return pick({
        uz: `${was} o'rniga ${now}${day ? `, ${day}gacha` : ""}`,
        ru: `${now} вместо ${was}${day ? `, до ${day} включительно` : ""}`,
        en: `${now} instead of ${was}${day ? `, until ${day}` : ""}`,
      })
    },
    basket: (quote: Quote) => {
      const lines =
        quote.lines.length > LINES_ALOUD
          ? pick({
              uz: `${number(quote.lines.length)} xil mahsulot`,
              ru: `товаров разных видов: ${number(quote.lines.length)}`,
              en: `${number(quote.lines.length)} different products`,
            })
          : quote.lines.map((line) => lineAloud(line, language)).join("; ")
      const fee = quote.deliveryFee

      return pick({
        uz: `Savatda: ${lines}. Yetkazib berish ${fee ? money(fee) : "bepul"}. Jami ${money(quote.total)}. Yana biror narsa kerakmi yoki buyurtma beramizmi?`,
        ru: `В корзине: ${lines}. Доставка ${fee ? money(fee) : "бесплатно"}. Итого ${money(quote.total)}. Добавить что-то ещё или оформляем?`,
        en: `In your basket: ${lines}. Delivery is ${fee ? money(fee) : "free"}. The total is ${money(quote.total)}. Anything else, or shall we order?`,
      })
    },
    form: (total: number) =>
      pick({
        uz: `Ekranda ism, telefon va manzilingizni yozing, keyin buyurtma tugmasini bosing. Jami ${money(total)}, to'lov naqd pulda, yetkazib berilganda.`,
        ru: `Напишите на экране имя, телефон и адрес и нажмите кнопку заказа. Итого ${money(total)}, оплата наличными при получении.`,
        en: `Type your name, phone and address on the screen, then press the order button. The total is ${money(total)}, in cash on delivery.`,
      }),
    placed: (orderNumber: number, total: number) =>
      pick({
        uz: `Buyurtmangiz qabul qilindi. Buyurtma raqami: ${number(orderNumber)}. Jami ${money(total)}, to'lov naqd pulda, yetkazib berilganda. Rahmat!`,
        ru: `Ваш заказ принят. Номер заказа: ${number(orderNumber)}. Итого ${money(total)}, оплата наличными при получении. Спасибо!`,
        en: `Your order is accepted. The order number is ${number(orderNumber)}. The total is ${money(total)}, in cash on delivery. Thank you!`,
      }),
    changed: (total: number) =>
      pick({
        uz: `Narx hozirgina o'zgardi. Yangi jami ${money(total)}. Ekranda tekshirib, rozi bo'lsangiz, tugmani yana bosing.`,
        ru: `Цена только что изменилась. Новый итог ${money(total)}. Проверьте на экране и, если согласны, нажмите кнопку ещё раз.`,
        en: `The price has just changed. The new total is ${money(total)}. Check it on the screen and press the button again if you agree.`,
      }),
  }
}

export const sayExactly = (text: string) =>
  `\n\nSay exactly this to the customer, changing no word, name or number:\n${text}`
