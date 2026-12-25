"use client"

import { useRef, useState } from "react"

import { GlyphField, type Shape } from "./glyph-field"
import { useScroll } from "./use-scroll"

const TONES = ["#3a04ff", "#ff8fc6", "#3a04ff"] as const

const STEPS: { name: string; shape: Shape; title: string; text: string }[] = [
  {
    name: "01 Teach",
    shape: "page",
    title: "Give it your website",
    text: "It reads your pages, price lists and policies.",
  },
  {
    name: "02 Test",
    shape: "check",
    title: "Ask it the hard ones",
    text: "Correct an answer once and it keeps the correction.",
  },
  {
    name: "03 Switch on",
    shape: "switch",
    title: "Put it where they write",
    text: "One script tag on your site, then Telegram, Instagram and WhatsApp.",
  },
]
const SHAPES = STEPS.map((step) => step.shape)

/** The steps scroll past one drawing, which turns into each in its turn. */
export function Steps() {
  const ref = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  useScroll(ref, (el) => {
    // On a phone the drawing is a band above the steps, 284px down.
    const line = innerWidth < 900 ? 460 : innerHeight * 0.5
    const reached = [...el.querySelectorAll("li")].filter(
      (li) => li.getBoundingClientRect().top < line
    ).length
    setAt(Math.max(0, reached - 1))
  })
  return (
    <div className="gx-steps" ref={ref}>
      <div className="gx-steps__art">
        <div>
          <GlyphField shape={STEPS[at]!.shape} shapes={SHAPES} tones={TONES} />
        </div>
      </div>
      <ol>
        {STEPS.map(({ name, title, text }, i) => (
          <li data-on={i === at || undefined} key={name}>
            <p className="gx-label">{name}</p>
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ol>
    </div>
  )
}
