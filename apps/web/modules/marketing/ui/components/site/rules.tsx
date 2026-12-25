"use client"

import { useState, type ReactNode } from "react"

const RULES: { tag: string; title: string; text: string; art: ReactNode }[] = [
  {
    tag: "{from your pages}",
    title: "It answers from what you gave it, and nothing else.",
    text: "Prices, delivery, returns: every answer comes from one of your own pages.",
    art: (
      <div className="gx-art gx-art--page">
        <i />
        <i />
        <mark>Couriers work on weekends too.</mark>
        <i />
      </div>
    ),
  },
  {
    tag: "{in their language}",
    title: "It replies in the language they wrote in.",
    text: "A question in Uzbek gets an answer in Uzbek, even if the price list is in Russian.",
    art: (
      <div className="gx-art gx-art--lang" translate="no">
        <span>Yetkazib berasizmi?</span>
        <span>Есть доставка?</span>
        <span>Do you deliver?</span>
      </div>
    ),
  },
  {
    tag: "{or a person}",
    title: "When the answer isn't there, it calls your team.",
    text: "They open the chat with everything already in it. The customer never repeats a word.",
    art: (
      <div className="gx-art gx-art--person">
        <span>My jacket arrived torn. What now?</span>
        <b>Needs a person</b>
      </div>
    ),
  },
]

export function Rules() {
  const [on, setOn] = useState(0)
  return (
    <div className="gx-rules">
      {RULES.map((rule, i) => (
        <button
          aria-pressed={on === i}
          key={rule.tag}
          onClick={() => setOn(i)}
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse") setOn(i)
          }}
          type="button"
        >
          <span className="gx-rules__copy">
            <code>{rule.tag}</code>
            <b>{rule.title}</b>
            <small>{rule.text}</small>
          </span>
          <span aria-hidden="true" className="gx-rules__art">
            {rule.art}
          </span>
        </button>
      ))}
    </div>
  )
}
