"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"

import { useLanguage } from "@/lib/i18n/language-provider"
import { appPath } from "@/lib/urls"
import { Half, Lock } from "./lock"
import { clamp, prefersStill, useScroll } from "./use-scroll"

/** Asked and answered in the customer's language, whichever the page is in. */
const TALKS = {
  en: {
    q: "Do you deliver on Sundays?",
    a: "Yes. Couriers work weekends too.",
  },
  uz: {
    q: "Buyurtmam qachon yetib keladi?",
    a: "Bugun, 17:10 bilan 17:40 orasida.",
  },
  ru: {
    q: "Можно вернуть куртку через\u00a0неделю?",
    a: "Да, у\u00a0вас 14\u00a0дней, если есть чек.",
  },
} as const

type Lang = keyof typeof TALKS
type Phase = "in" | "asked" | "out"

const LANGS: Lang[] = ["uz", "ru", "en"]
/** Once through the three languages and back; then it holds still. */
const TURNS = 3

export function Hero() {
  const { language } = useLanguage()
  const section = useRef<HTMLElement>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const [turn, setTurn] = useState(0)
  const [phase, setPhase] = useState<Phase>("in")

  const order = [language, ...LANGS.filter((l) => l !== language)] as Lang[]
  const lang = order[turn % order.length]!

  const next = () => {
    timers.current.forEach(clearTimeout)
    if (prefersStill()) {
      setTurn((n) => n + 1)
      return
    }
    setPhase("out")
    timers.current = [
      setTimeout(() => {
        setTurn((n) => n + 1)
        setPhase("asked")
      }, 480),
      setTimeout(() => setPhase("in"), 1300),
    ]
  }

  useEffect(() => {
    if (turn >= TURNS || prefersStill()) return
    const id = setTimeout(() => {
      if (scrollY < innerHeight / 3 && !document.hidden) next()
    }, 4200)
    return () => clearTimeout(id)
  }, [turn])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  // Leaving the first screen, the two pieces come apart.
  useScroll(section, (el, box) => {
    if (prefersStill()) return
    el.style.setProperty(
      "--apart",
      clamp((-box.top / box.height - 0.12) * 1.3).toFixed(4)
    )
  })

  const { q, a } = TALKS[lang]
  return (
    <section className="hero" ref={section}>
      <div className="wrap hero__in">
        <div className="hero__top">
          <h1 className="display-1">Every question gets its answer.</h1>
          <div className="hero__side">
            <p className="title-1">By chat and voice, from your own website.</p>
            <Link
              className="btn2 btn2--lg btn2--ultra"
              href={appPath("/sign-up")}
            >
              Start free
            </Link>
          </div>
        </div>
        <Lock className="hero__lock" data-phase={phase}>
          <Half side="top" tone="ask">
            <button
              aria-label="Another question"
              className="hero__next"
              disabled={phase !== "in"}
              onClick={() => {
                setTurn((n) => (n < TURNS ? n + TURNS : n))
                next()
              }}
              type="button"
            />
            <p className="half__say" lang={lang} translate="no">
              {q}
            </p>
          </Half>
          <Half side="bottom" tone="answer">
            <p className="half__say" lang={lang} translate="no">
              {a}
            </p>
          </Half>
        </Lock>
      </div>
    </section>
  )
}
