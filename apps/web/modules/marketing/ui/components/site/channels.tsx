"use client"

import { useRef, type CSSProperties } from "react"

import { Half, Lock } from "./lock"
import { prefersStill, span, useScroll } from "./use-scroll"

/** Top to bottom. Each is a customer's piece in that app's own colour. */
const CHANNELS = [
  { id: "phone", label: "Phone" },
  { id: "instagram", label: "Instagram" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "telegram", label: "Telegram" },
  { id: "web", label: "Website" },
] as const

/** Five kinds of question resting on one answer. */
export function Channels() {
  const ref = useRef<HTMLDivElement>(null)

  useScroll(ref, (el, box) => {
    const p = prefersStill() ? 1 : (innerHeight - box.top) / box.height
    CHANNELS.forEach(({ id }, i) => {
      // The one nearest the answer lands first.
      const late = (CHANNELS.length - 1 - i) * 0.09
      el.style.setProperty(
        `--${id}`,
        (1 - span(p, 0.12 + late, 0.62 + late)).toFixed(4)
      )
    })
  })

  return (
    <div className="stack" ref={ref}>
      <ul>
        {CHANNELS.map(({ id, label }, i) => (
          <li
            data-channel={id}
            key={id}
            style={
              {
                "--row": CHANNELS.length - 1 - i,
                "--away": `var(--${id}, 0)`,
              } as CSSProperties
            }
          >
            <span>{label}</span>
          </li>
        ))}
      </ul>
      <Lock className="stack__base" wide={34}>
        <Half side="bottom" tone="answer" wide={34}>
          <h2 className="half__say">The same answer, wherever they write.</h2>
        </Half>
      </Lock>
    </div>
  )
}
