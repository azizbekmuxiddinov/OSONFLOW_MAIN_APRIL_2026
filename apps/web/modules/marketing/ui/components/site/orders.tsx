"use client"

import { useEffect, useRef, useState } from "react"

import type { Language } from "@/lib/i18n/translations"
import { useLanguage } from "@/lib/i18n/language-provider"
import { keepPrices } from "./marked"
import { Head } from "./parts"
import { prefersStill } from "./use-scroll"

/**
 * The assistant's sentences are the ones the product sends, word for word:
 * convex/lib/chatSentences.ts and convex/lib/orderUpdates.ts. The rows are the
 * dashboard's, from modules/shop and modules/bookings.
 */
type Line = { from: "customer" | "assistant"; text: string }
type Sale = {
  shop: string
  chat: Line[]
  what: string
  extra?: string
  who: string
  where?: string
  /** What the customer gets when the team marks the order as sent. */
  told?: string
  /** What was already on the list. */
  earlier: { what: string; who: string; sum?: string }
}

const PHONE = "+998\u00a090\u00a0123\u00a045\u00a067"

const ORDER: Record<Language, Sale> = {
  en: {
    shop: "Libos Store",
    chat: [
      {
        from: "customer",
        text: `The denim jacket in M, please. Chilonzor 7, house 12. ${PHONE}`,
      },
      {
        from: "assistant",
        text: "Your order:\nDenim jacket, M: 420 000 so'm\nDelivery: 25 000 so'm\nTotal: 445 000 so'm, cash on delivery.\nShall I place it?",
      },
      { from: "customer", text: "Yes" },
      {
        from: "assistant",
        text: "Your order is accepted. Number: 1042. Total 445 000 so'm, cash on delivery.",
      },
    ],
    what: "Denim jacket",
    extra: "M",
    who: `Malika, ${PHONE}`,
    where: "Chilonzor 7, house 12",
    told: "Malika, your order №1042 is on its way.",
    earlier: {
      what: "Cotton shirt",
      who: "Sardor, +998\u00a093\u00a0555\u00a012\u00a008",
      sum: "235 000 so'm",
    },
  },
  uz: {
    shop: "Libos Store",
    chat: [
      {
        from: "customer",
        text: `Jinsi kurtkadan M o'lchami kerak. Chilonzor 7, 12-uy. ${PHONE}`,
      },
      {
        from: "assistant",
        text: "Buyurtmangiz:\nJinsi kurtka, M: 420 000 so'm\nYetkazib berish: 25 000 so'm\nJami: 445 000 so'm, to'lov naqd, yetkazib berilganda.\nTasdiqlaysizmi?",
      },
      { from: "customer", text: "Ha" },
      {
        from: "assistant",
        text: "Buyurtmangiz qabul qilindi. Raqami: 1042. Jami 445 000 so'm, to'lov naqd, yetkazib berilganda.",
      },
    ],
    what: "Jinsi kurtka",
    extra: "M",
    who: `Malika, ${PHONE}`,
    where: "Chilonzor 7, 12-uy",
    told: "Malika, №1042 buyurtmangiz yo'lga chiqdi.",
    earlier: {
      what: "Paxta ko'ylak",
      who: "Sardor, +998\u00a093\u00a0555\u00a012\u00a008",
      sum: "235 000 so'm",
    },
  },
  ru: {
    shop: "Libos Store",
    chat: [
      {
        from: "customer",
        text: `Джинсовую куртку M, пожалуйста. Чиланзар 7, дом 12. ${PHONE}`,
      },
      {
        from: "assistant",
        text: "Ваш заказ:\nДжинсовая куртка, M: 420 000 сум\nДоставка: 25 000 сум\nИтого: 445 000 сум, оплата наличными при получении.\nОформляем?",
      },
      { from: "customer", text: "Да" },
      {
        from: "assistant",
        text: "Ваш заказ принят. Номер: 1042. Итого 445 000 сум, оплата наличными при получении.",
      },
    ],
    what: "Джинсовая куртка",
    extra: "M",
    who: `Малика, ${PHONE}`,
    where: "Чиланзар 7, дом 12",
    told: "Малика, ваш заказ №1042 уже в пути.",
    earlier: {
      what: "Хлопковая рубашка",
      who: "Сардор, +998\u00a093\u00a0555\u00a012\u00a008",
      sum: "235 000 сум",
    },
  },
}

const BOOKING: Record<Language, Sale> = {
  en: {
    shop: "Tabassum Dental",
    chat: [
      { from: "customer", text: "Teeth cleaning on Friday at 16:00?" },
      {
        from: "assistant",
        text: "Teeth cleaning, 8 January (Friday), 16:00-16:40, 350 000 so'm. This time is free.\nTo book it, please send your phone number.",
      },
      { from: "customer", text: PHONE },
      {
        from: "assistant",
        text: "You're booked: Teeth cleaning, 8 January (Friday), 16:00-16:40. Booking number: 318. See you then!",
      },
    ],
    what: "Teeth cleaning",
    who: `Timur, ${PHONE}`,
    earlier: {
      what: "Check-up",
      who: "Nodira, +998\u00a097\u00a0410\u00a022\u00a063",
    },
  },
  uz: {
    shop: "Tabassum Dental",
    chat: [
      {
        from: "customer",
        text: "Juma kuni soat 16:00 ga tish tozalashga yozilsam bo'ladimi?",
      },
      {
        from: "assistant",
        text: "Tish tozalash, 8-yanvar (juma), 16:00-16:40, 350 000 so'm. Bu vaqt bo'sh.\nYozib qo'yishim uchun telefon raqamingizni yuboring.",
      },
      { from: "customer", text: PHONE },
      {
        from: "assistant",
        text: "Yozib qo'ydim: Tish tozalash, 8-yanvar (juma), 16:00-16:40. Yozuv raqami: 318. Sizni kutamiz!",
      },
    ],
    what: "Tish tozalash",
    who: `Temur, ${PHONE}`,
    earlier: {
      what: "Stomatolog ko'rigi",
      who: "Nodira, +998\u00a097\u00a0410\u00a022\u00a063",
    },
  },
  ru: {
    shop: "Tabassum Dental",
    chat: [
      { from: "customer", text: "Можно на чистку зубов в пятницу в 16:00?" },
      {
        from: "assistant",
        text: "Чистка зубов, 8 января (пятница), 16:00-16:40, 350 000 сум. Это время свободно.\nЧтобы записать вас, пришлите номер телефона.",
      },
      { from: "customer", text: PHONE },
      {
        from: "assistant",
        text: "Готово, вы записаны: Чистка зубов, 8 января (пятница), 16:00-16:40. Номер записи: 318. Ждём вас!",
      },
    ],
    what: "Чистка зубов",
    who: `Тимур, ${PHONE}`,
    earlier: {
      what: "Осмотр",
      who: "Нодира, +998\u00a097\u00a0410\u00a022\u00a063",
    },
  },
}

const KINDS = [
  { id: "order", label: "An order", talk: ORDER },
  { id: "booking", label: "A booking", talk: BOOKING },
] as const

const TOTAL: Record<Language, string> = {
  en: "445 000 so'm",
  uz: "445 000 so'm",
  ru: "445 000 сум",
}

export function Orders() {
  const { language } = useLanguage()
  const [kind, setKind] = useState(0)
  const { id, talk } = KINDS[kind]!
  return (
    <>
      <Head
        action={
          <div
            aria-label="What the customer wants"
            className="gx-switch"
            role="group"
          >
            {KINDS.map(({ id: key, label }, i) => (
              <button
                aria-pressed={kind === i}
                key={key}
                onClick={() => setKind(i)}
                type="button"
              >
                {label}
              </button>
            ))}
          </div>
        }
        label="Orders and bookings"
        title="It takes the order, too"
      >
        It checks the price and the free time, asks for a yes, and puts it on
        your list.
      </Head>
      <Play id={id} key={`${id}:${language}`} sale={talk[language]} />
    </>
  )
}

/** The chat writes itself once it is on screen; the last step is yours. */
function Play({ id, sale }: { id: "order" | "booking"; sale: Sale }) {
  const { language } = useLanguage()
  const ref = useRef<HTMLDivElement>(null)
  const [said, setSaid] = useState(1)
  const [seen, setSeen] = useState(false)
  const [done, setDone] = useState(false)
  const landed = said >= sale.chat.length

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        watch.disconnect()
        if (prefersStill()) setSaid(99)
        else setSeen(true)
      },
      { threshold: 0.35 }
    )
    watch.observe(el)
    return () => watch.disconnect()
  }, [])

  useEffect(() => {
    if (!seen || landed) return
    const next = sale.chat[said]!
    const timer = setTimeout(
      () => setSaid((n) => n + 1),
      next.from === "customer" ? 1500 : 1200
    )
    return () => clearTimeout(timer)
  }, [landed, said, sale, seen])

  const typing = seen && !landed && sale.chat[said]!.from === "assistant"

  return (
    <div className="gx-sale" ref={ref}>
      <div className="gx-chat" translate="no">
        <header>
          <b>{sale.shop}</b>
        </header>
        <div className="gx-chat__log">
          {sale.chat.map((line, i) => (
            <p data-from={line.from} data-wait={i >= said || undefined} key={i}>
              {keepPrices(line.text)}
              {typing && i === said ? (
                <span className="gx-dots">
                  <i />
                  <i />
                  <i />
                </span>
              ) : null}
            </p>
          ))}
          {sale.told ? (
            <p data-from="assistant" data-wait={!done || undefined}>
              {sale.told}
            </p>
          ) : null}
        </div>
      </div>

      <div className="gx-desk">
        <p className="gx-label">{id === "order" ? "Orders" : "Bookings"}</p>
        {id === "order" ? (
          <div className="gx-row" data-wait={!landed || undefined}>
            <div>
              <b translate="no">№1042</b>
              <small>Just now</small>
            </div>
            <p translate="no">
              {sale.what} <small>{sale.extra}</small>
            </p>
            <b className="gx-row__sum" translate="no">
              {TOTAL[language]}
            </b>
            <p className="gx-row__who" translate="no">
              {sale.who}
              <small>{sale.where}</small>
            </p>
            {done ? (
              <span className="gx-pill" data-tone="us">
                On the way
              </span>
            ) : (
              <button
                className="gx-solid"
                disabled={!landed}
                onClick={() => setDone(true)}
                type="button"
              >
                Mark as sent
              </button>
            )}
          </div>
        ) : (
          <div
            className="gx-row gx-row--slot"
            data-new={!done || undefined}
            data-wait={!landed || undefined}
          >
            <div>
              <b translate="no">16:00</b>
              <small>40 min</small>
            </div>
            <p translate="no">
              {sale.what}
              <small>{sale.who}</small>
            </p>
            {done ? (
              <span className="gx-pill" data-tone="us">
                Booked
              </span>
            ) : (
              <button
                className="gx-ink-btn"
                disabled={!landed}
                onClick={() => setDone(true)}
                type="button"
              >
                Got it
              </button>
            )}
          </div>
        )}
        <div
          className={`gx-row gx-row--old ${id === "booking" ? "gx-row--slot" : ""}`}
        >
          <div>
            <b translate="no">{id === "order" ? "№1041" : "17:30"}</b>
            {id === "order" ? null : <small>30 min</small>}
          </div>
          <p translate="no">
            {sale.earlier.what}
            <small>{sale.earlier.who}</small>
          </p>
          {sale.earlier.sum ? (
            <>
              <b className="gx-row__sum" translate="no">
                {sale.earlier.sum}
              </b>
              <span className="gx-pill" data-tone="us">
                On the way
              </span>
            </>
          ) : null}
        </div>
        <p className="gx-desk__note" data-wait={!landed || undefined}>
          {id === "order"
            ? "Mark it as sent and the customer is told, in the same chat."
            : "A reminder goes out before the visit, on its own."}
        </p>
      </div>
    </div>
  )
}
