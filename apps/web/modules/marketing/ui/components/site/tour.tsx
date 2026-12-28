"use client"

import { useRef, useState } from "react"

import { Clip } from "./clip"
import { GlyphField, type Shape } from "./glyph-field"
import { clamp, prefersStill, useScroll } from "./use-scroll"

const TONES = ["#6640ff", "#ffabd3", "#ffffff"] as const

type Chapter = {
  id: string
  clip: string
  shape: Shape
  name: string
  title: string
  text: string
}

const CHAPTERS: Chapter[] = [
  {
    id: "chat",
    clip: "answers",
    shape: "chat",
    name: "Chat widget",
    title: "It answers",
    text: "A customer asks on your website. Osonflow replies from your own pages, day or night.",
  },
  {
    id: "inbox",
    clip: "inbox",
    shape: "inbox",
    name: "Shared inbox",
    title: "It calls you in",
    text: "When it can't help, the chat is marked for you. Open it, reply, and close it.",
  },
  {
    id: "orders",
    clip: "orders",
    shape: "bag",
    name: "Orders",
    title: "It takes orders",
    text: "What customers order in the chat lands here, with the address and the total. You send it.",
  },
  {
    id: "bookings",
    clip: "bookings",
    shape: "calendar",
    name: "Bookings",
    title: "It books visits",
    text: "Customers pick a free time in the chat, and the visit appears in your day.",
  },
  {
    id: "builder",
    clip: "workflow",
    shape: "flow",
    name: "Workflow builder",
    title: "It follows your steps",
    text: "Draw what should happen, step by step. Press Run and talk to it before your customers do.",
  },
  {
    id: "design",
    clip: "widget",
    shape: "look",
    name: "Widget design",
    title: "It looks like you",
    text: "Pick your colours and the chat changes as you click. Publish when it looks right.",
  },
  {
    id: "reports",
    clip: "reports",
    shape: "bars",
    name: "Reports",
    title: "It shows the results",
    text: "See how many chats it solved, what customers asked for, and how they felt about it.",
  },
]

/** Slow at both ends: a line lifts off the card and settles in the margin. */
const glide = (t: number) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2)

/**
 * The product, one function at a time. It opens on a framed contents card;
 * on scroll the card's lines fly one after another to the margin, where they
 * stay as the index. Behind each chapter the drawing turns into its subject.
 */
export function Tour() {
  const ref = useRef<HTMLElement>(null)
  const [at, setAt] = useState(-1)

  useScroll(ref, (section, box) => {
    const card = section.querySelector<HTMLElement>(".gx-card")!
    const index = section.querySelector<HTMLElement>(".gx-index")!
    const art = section.querySelector<HTMLElement>(".gx-tour__art > div")!
    const chapters = [...section.querySelectorAll<HTMLElement>(".gx-chapter")]
    const tops = chapters.map((el) => el.getBoundingClientRect())

    const now = tops.filter((top) => top.top < innerHeight * 0.66).length - 1
    setAt(now)
    // Set back before it is seen, then drawn once as it comes in.
    if (box.top > innerHeight && !section.dataset.card)
      section.dataset.card = "wait"
    else if (box.top < innerHeight * 0.7) section.dataset.card = "in"

    // The drawing steps back before the chapter's words reach it.
    const over = now < 0 ? 0 : 0.56 - tops[now]!.top / innerHeight
    art.style.opacity = String(1 - 0.88 * clamp(over / 0.14))

    const first = tops[0]!
    const travelled = innerHeight * 0.66 - first.top
    const whole = tops.at(-1)!.bottom - first.top
    index.style.setProperty("--done", String(clamp(travelled / whole)))

    if (!index.offsetParent && !index.getClientRects().length) return
    const run = card.parentElement!.parentElement!.offsetHeight - innerHeight
    const p = clamp((64 - box.top) / run)
    const still = prefersStill()
    const home = index.firstElementChild!.getBoundingClientRect()
    const slots = [...card.querySelectorAll<HTMLElement>("li > a")]
    const lines = [...index.querySelectorAll<HTMLElement>("li > a")]
    const from = slots.map((slot) => slot.getBoundingClientRect())
    const grow =
      parseFloat(getComputedStyle(slots[0]!).fontSize) /
      parseFloat(getComputedStyle(lines[0]!).fontSize)
    const moves = lines.map((line, i) => {
      const t = still
        ? Number(p > 0.5)
        : glide(clamp((p - 0.06 - (lines.length - 1 - i) * 0.055) / 0.5))
      if (t === 1) return ""
      const x = (from[i]!.left - home.left - line.offsetLeft) * (1 - t)
      const y = (from[i]!.top - home.top - line.offsetTop) * (1 - t)
      return `translate(${x}px, ${y}px) scale(${1 + (grow - 1) * (1 - t)})`
    })
    lines.forEach((line, i) => (line.style.transform = moves[i]!))
    card.style.setProperty("--gone", String(clamp(p / 0.3)))
    index.style.setProperty("--settled", String(clamp((p - 0.7) / 0.3)))
  })

  return (
    <section
      aria-label="Product tour"
      className="gx-sec gx-sec--blue gx-tour"
      id="tour"
      ref={ref}
    >
      <div className="gx-tour__art">
        <div>
          {" "}
          <GlyphField
            centre={0.66}
            level={0.3}
            shape={at < 0 ? "mark" : CHAPTERS[at]!.shape}
            shapes={SHAPES}
            size={0.46}
            tones={TONES}
          />
        </div>{" "}
      </div>
      <div className="gx-rail gx-tour__rail">
        <nav aria-label="Product tour" className="gx-index">
          <ol>
            {CHAPTERS.map(({ id, name }, i) => (
              <li key={id} style={{ transitionDelay: `${i * 70}ms` }}>
                <a aria-current={i === at ? "true" : undefined} href={`#${id}`}>
                  {name}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="gx-cover">
          <div>
            <div className="gx-card">
              <i />
              <i />
              <i />
              <i />
              <h2>Watch it work</h2>
              <ol>
                {CHAPTERS.map(({ id, name }, i) => (
                  <li key={id} style={{ transitionDelay: `${i * 70}ms` }}>
                    <a href={`#${id}`}>{name}</a>
                  </li>
                ))}
              </ol>
              <p>Filmed in the real product, with a sample shop.</p>
            </div>
          </div>
        </div>

        <div className="gx-chapters">
          {CHAPTERS.map(({ id, clip, name, title, text }) => (
            <article className="gx-chapter" id={id} key={id}>
              <p className="gx-label">{name}</p>
              <h2>{title}</h2>
              <p>{text}</p>
              <Clip about={name} name={clip} />
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

const SHAPES: readonly Shape[] = ["mark", ...CHAPTERS.map((one) => one.shape)]
