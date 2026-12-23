"use client"

import { useCallback, useEffect, useRef, useState } from "react"

/**
 * The sample shop every option's live demo talks to. Matching is a plain
 * keyword lookup in the browser: no model call, so a visitor can't run up a
 * bill, and anything the shop's pages don't cover goes to a person, which is
 * what the product does.
 */
type Lang = "en" | "uz" | "ru"
type Page = {
  title: string
  words: string
  text: Record<Lang, string>
}

export const SHOP = "Libos Store"

export const SHOP_PAGES: Page[] = [
  {
    title: "Delivery",
    words:
      "deliver delivery shipping courier sunday sundays weekend yetkazib yetkazish yetkazasizmi dostavka kuryer yakshanba доставка доставляете доставки курьер воскресенье воскресеньям выходные",
    text: {
      en: "Yes, couriers work on Saturdays and Sundays too. Delivery in Tashkent is 25 000 soms and arrives the next day.",
      uz: "Ha, kuryerlar shanba va yakshanba kunlari ham ishlaydi. Toshkent bo'ylab yetkazish 25 000 so'm, ertasi kuni yetib boradi.",
      ru: "Да, курьеры работают и в субботу, и в воскресенье. Доставка по Ташкенту стоит 25 000 сумов, привезём на следующий день.",
    },
  },
  {
    title: "Returns",
    words:
      "return returns refund exchange swap back week qaytarish qaytarsam qaytarib almashtirish hafta haftadan вернуть возврат обмен обменять неделю",
    text: {
      en: "Yes. You have 14 days to return or exchange unworn items if you keep the receipt.",
      uz: "Ha. Kiyilmagan mahsulotni chek bilan 14 kun ichida qaytarish yoki almashtirish mumkin.",
      ru: "Да. Неношеные вещи можно вернуть или обменять в течение 14 дней при наличии чека.",
    },
  },
  {
    title: "Payment",
    words:
      "pay payment card cash installments installment credit click payme uzcard humo to'lov to'lash karta naqd muddatli nasiya оплата оплатить карта картой наличные рассрочка рассрочку частями",
    text: {
      en: "You can pay with Click, Payme, Uzcard, Humo or cash. Installments with Uzum Nasiya start from 1 000 000 soms.",
      uz: "Click, Payme, Uzcard, Humo yoki naqd pul bilan to'lash mumkin. 1 000 000 so'mdan Uzum Nasiya orqali muddatli to'lov bor.",
      ru: "Можно оплатить через Click, Payme, Uzcard, Humo или наличными. От 1 000 000 сумов есть рассрочка через Uzum Nasiya.",
    },
  },
  {
    title: "Sizes",
    words:
      "size sizes fit bigger smaller try o'lcham razmer kattaroq kichikroq размер размеры больше меньше примерить",
    text: {
      en: "Sizes go from XS to 3XL. If you are between two sizes, take the larger one.",
      uz: "O'lchamlar XS dan 3XL gacha. Ikki o'lcham orasida bo'lsangiz, kattarog'ini oling.",
      ru: "Размеры от XS до 3XL. Если вы между двумя размерами, берите больший.",
    },
  },
  {
    title: "Store and hours",
    words:
      "open hours address where location store time manzil qayerda ochiq soat vaqti адрес где находитесь часы открыты время",
    text: {
      en: "The store is at 12 Amir Temur Street in Tashkent, open every day from 10:00 to 21:00.",
      uz: "Do'kon Toshkentda, Amir Temur ko'chasi 12-uyda. Har kuni 10:00 dan 21:00 gacha ochiq.",
      ru: "Магазин в Ташкенте, улица Амира Темура, 12. Открыты каждый день с 10:00 до 21:00.",
    },
  },
]

const HAND_OVER: Record<Lang, string> = {
  en: "That isn't in the shop's pages, so I won't guess. I've passed this chat to the team, with everything you wrote.",
  uz: "Bu do'kon sahifalarida yo'q, shuning uchun taxmin qilmayman. Suhbatni jamoaga to'liq holda uzatdim.",
  ru: "Этого нет на страницах магазина, поэтому гадать не буду. Я передал чат команде вместе со всей перепиской.",
}

export const STARTERS = [
  "Do you deliver on Sundays?",
  "Bir haftadan keyin qaytarsam bo'ladimi?",
  "Можно оплатить частями?",
  "Do you sell gift cards?",
]

const langOf = (text: string): Lang => {
  if (/[\u0400-\u04ff]/.test(text)) return "ru"
  if (
    /o'|g'|\b(bormi|qancha|qayerda|bo'ladimi|mumkinmi|kerak|salom|qachon|yakshanba|ochiq|narxi|haftadan|qaytarish|yetkaz\w*)\b/i.test(
      text.replace(/[‘’ʻ`]/g, "'")
    )
  )
    return "uz"
  return "en"
}

export type ShopMessage = {
  id: number
  from: "customer" | "assistant"
  text: string
  source?: string
  handedOver?: boolean
}

export function useShopChat(opening: ShopMessage[] = []) {
  const [messages, setMessages] = useState<ShopMessage[]>(opening)
  const [pending, setPending] = useState(false)
  const [asked, setAsked] = useState<string[]>([])
  const busy = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const nextId = useRef(100)
  const closed = messages.some((message) => message.handedOver)

  useEffect(() => () => clearTimeout(timer.current), [])

  /** Returns false when the question was not taken, so the box keeps its text. */
  const ask = useCallback(
    (raw: string) => {
      const text = raw.trim().slice(0, 160)
      if (!text || busy.current || closed) return false
      busy.current = true
      setPending(true)
      setAsked((list) => [...list, text])
      setMessages((list) => [
        ...list,
        { id: nextId.current++, from: "customer", text },
      ])
      const words = new Set(
        text
          .toLowerCase()
          .replace(/[‘’ʻ`]/g, "'")
          .split(/[^\p{L}\p{N}']+/u)
      )
      const best = SHOP_PAGES.map((page) => ({
        page,
        hits: page.words.split(" ").filter((word) => words.has(word)).length,
      })).sort((a, b) => b.hits - a.hits)[0]!
      const lang = langOf(text)
      timer.current = setTimeout(() => {
        setMessages((list) => [
          ...list,
          best.hits
            ? {
                id: nextId.current++,
                from: "assistant",
                text: best.page.text[lang],
                source: best.page.title,
              }
            : {
                id: nextId.current++,
                from: "assistant",
                text: HAND_OVER[lang],
                handedOver: true,
              },
        ])
        busy.current = false
        setPending(false)
      }, 1100)
      return true
    },
    [closed]
  )

  const reset = useCallback(() => {
    clearTimeout(timer.current)
    busy.current = false
    setPending(false)
    setAsked([])
    setMessages(opening)
  }, [opening])

  return {
    messages,
    pending,
    closed,
    ask,
    reset,
    starters: STARTERS.filter((text) => !asked.includes(text)),
  }
}
