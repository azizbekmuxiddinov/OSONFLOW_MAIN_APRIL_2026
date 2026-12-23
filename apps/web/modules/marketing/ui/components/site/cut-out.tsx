"use client"

import { useRef } from "react"

import { useLanguage } from "@/lib/i18n/language-provider"
import { DEMO_SAMPLES } from "../../../lib/demo-samples"
import { Half, Lock } from "./lock"
import { sentencesOf } from "./marked"
import { prefersStill, span, useScroll } from "./use-scroll"

/**
 * Where answers come from, without saying it: the sentence is cut out of a
 * shop's own page, leaves a hole in it, and fits the question.
 */
export function CutOut() {
  const { language } = useLanguage()
  const track = useRef<HTMLElement>(null)
  const slot = useRef<HTMLDivElement>(null)
  const piece = useRef<HTMLDivElement>(null)
  const dock = useRef<HTMLDivElement>(null)

  useScroll(track, (el, box) => {
    if (!slot.current || !dock.current || !piece.current) return
    const p = prefersStill() ? 1 : -box.top / (box.height - innerHeight)
    const from = slot.current.getBoundingClientRect()
    const to = dock.current.getBoundingClientRect()
    const flown = span(p, 0.3, 0.82)
    el.style.setProperty("--asked", span(p, -0.25, 0.12).toFixed(4))
    el.toggleAttribute("data-cut", p > 0.2)
    // It lifts out first, then travels.
    piece.current.style.transform = `translate(${((to.left - from.left) * flown).toFixed(1)}px, ${((to.top - from.top) * flown).toFixed(1)}px) rotate(${(Math.sin(flown * Math.PI) * -5).toFixed(2)}deg)`
  })

  const page = DEMO_SAMPLES.shop.pages[0]!
  const [prices, regions, answer] = sentencesOf(page.text[language])

  return (
    <section className="cut" id="how" ref={track}>
      <div className="cut__pin">
        <div className="wrap cut__in">
          <div className="cut__stage">
            <h2 className="heading-1">
              Every answer comes from your own page.
            </h2>
            <div className="cut__page" translate="no">
              <p className="cut__title">{page.title[language]}</p>
              <div className="cut__slot" ref={slot}>
                <p className="cut__line">{regions}</p>
                <Lock className="cut__hole">
                  <Half side="bottom" tone="soft" />
                </Lock>
                <div className="cut__piece" ref={piece}>
                  <Lock>
                    <Half side="bottom" tone="answer">
                      <p className="half__say">{answer}</p>
                    </Half>
                  </Lock>
                </div>
              </div>
              <p className="cut__line cut__line--last">{prices}</p>
            </div>
            <div className="cut__dock" ref={dock}>
              <Lock>
                <Half className="cut__ask" side="top" tone="ask">
                  <p className="half__say">Do you deliver on Sundays?</p>
                </Half>
              </Lock>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
