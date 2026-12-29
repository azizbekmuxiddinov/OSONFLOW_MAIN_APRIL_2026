"use client"

import { useState } from "react"

import {
  orderCard,
  type CardMove,
  type CardOrder,
} from "@workspace/backend/lib/ownerBotCards"
import { useLanguage } from "@/lib/i18n/language-provider"

const EXAMPLE = {
  uz: {
    product: "Paxta ko'ylak",
    customer: "Dilnoza",
    address: "Chilonzor, 9-mavze, 12-uy",
    you: "Siz",
  },
  ru: {
    product: "Хлопковая рубашка",
    customer: "Дильноза",
    address: "Чиланзар, 9-й квартал, дом 12",
    you: "Вы",
  },
  en: {
    product: "Cotton shirt",
    customer: "Dilnoza",
    address: "Chilanzar, block 9, house 12",
    you: "You",
  },
}

const timeNow = () => Date.now()

/** The bot writes only bold; the words themselves are ours. */
const Line = ({ html }: { html: string }) =>
  html
    .split(/<b>(.*?)<\/b>/)
    .map((part, index) =>
      index % 2 ? <strong key={index}>{part}</strong> : part
    )

/**
 * The bot's own order message, drawn by the code that writes the real one, so
 * the example cannot promise a button that isn't there.
 */
export const ShopExample = () => {
  const { language } = useLanguage()
  const words = EXAMPLE[language]
  const [status, setStatus] = useState<CardOrder["status"]>("new")
  const [move, setMove] = useState<CardMove>(null)
  const [isAsking, setIsAsking] = useState(false)
  const [now, setNow] = useState(0)

  const card = orderCard(
    {
      _id: "example",
      conversationId: "example",
      number: 128,
      status,
      items: [
        // The example never reaches anything that looks a product up.
        {
          productId: "example" as CardOrder["items"][number]["productId"],
          name: words.product,
          option: "M",
          price: 189_000,
          quantity: 1,
        },
      ],
      deliveryFee: 25_000,
      total: 214_000,
      customerName: words.customer,
      phone: "+998 90 000 00 00",
      address: words.address,
      channel: "instagram",
      cancelledBy: status === "cancelled" ? "team" : undefined,
    },
    {
      language,
      move: move && { ...move, userName: words.you },
      canManage: true,
      isNews: status === "new" && !isAsking && now === 0,
      isAskingToCancel: isAsking,
      now,
    }
  )

  const handleTap = (action: string) => {
    const at = timeNow()
    const to = ({ s: "sent", d: "delivered", x: "cancelled" } as const)[action]

    setNow(at)
    setIsAsking(action === "c")

    if (to) {
      setMove({ from: status, to, userName: "", at })
      setStatus(to)
    } else if (action === "u" && move) {
      setStatus(move.from)
      setMove(null)
    }
  }

  return (
    <div
      className="team-alert-preview flex flex-col gap-1.5 rounded-[12px] p-3"
      translate="no"
    >
      <div
        aria-live="polite"
        className="team-alert-bubble rounded-[14px] rounded-bl-[4px] px-3 py-2.5 text-[0.8rem] leading-snug whitespace-pre-line"
      >
        <Line html={card.html} />
      </div>
      {card.buttons.map((row) => (
        <div className="flex gap-1.5" key={row.map((b) => b.text).join()}>
          {row.map((button) =>
            "callback_data" in button ? (
              <button
                className="team-alert-button team-alert-button-live flex-1"
                key={button.text}
                onClick={() => handleTap(button.callback_data.split(":")[1]!)}
                type="button"
              >
                {button.text}
              </button>
            ) : (
              <span className="team-alert-button flex-1" key={button.text}>
                {button.text}
              </span>
            )
          )}
        </div>
      ))}
    </div>
  )
}
