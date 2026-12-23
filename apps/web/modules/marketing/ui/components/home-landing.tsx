"use client"

import { useEffect } from "react"

import {
  startLandingSmoothScroll,
  wantsSmoothScroll,
} from "./landing-smooth-scroll"
import { Builder } from "./site/builder"
import { Channels } from "./site/channels"
import { CutOut } from "./site/cut-out"
import { Ending } from "./site/ending"
import { Hero } from "./site/hero"
import { LiveDemo } from "./site/live-demo"
import { MorningInbox } from "./site/morning-inbox"
import { Person } from "./site/person"
import { Plans } from "./site/plans"
import { Questions } from "./site/questions"
import { SiteFooter } from "./site/site-footer"
import { SiteFrame } from "./site/site-frame"
import { SiteHeader } from "./site/site-header"
import { Tools } from "./site/tools"

/**
 * One idea: the logo is two pieces that fit, so the page is made of a question
 * and the answer that fits it (see site/lock.tsx). Colour says who is speaking:
 * pink is the customer, ultramarine is Osonflow, yellow is a person on the team.
 */
export const HomeLandingPage = () => {
  useEffect(() => {
    if (!wantsSmoothScroll()) return
    let stop: (() => void) | null = null
    let cancelled = false
    startLandingSmoothScroll()
      .then((end) => {
        if (cancelled) end()
        else stop = end
      })
      .catch(() => {
        // Without it the page simply scrolls natively.
      })
    return () => {
      cancelled = true
      stop?.()
    }
  }, [])

  return (
    <SiteFrame>
      <SiteHeader />
      <main id="main">
        <Hero />
        <CutOut />

        <section className="try-band" id="experience">
          <LiveDemo />
        </section>

        <section className="unsure" id="inbox">
          <div className="wrap unsure__in">
            <h2 className="heading-1">
              When it doesn&apos;t know, a person does.
            </h2>
            <Person />
          </div>
          <div className="unsure__inbox">
            <div className="wrap">
              <MorningInbox />
            </div>
          </div>
        </section>

        <section className="places" id="channels">
          <Channels />
        </section>

        <section className="canvas" id="builder">
          <h2 className="canvas__words heading-1">
            <span>Draw the steps once. It follows them every time.</span>
          </h2>
          <Builder />
        </section>

        <section className="acts" id="integrations">
          <h2 className="sr-only">Integrations</h2>
          <Tools />
        </section>

        <section className="prices wrap" id="pricing">
          <h2 className="sr-only">Pricing</h2>
          <Plans />
        </section>

        <section className="wrap" id="faq">
          <h2 className="sr-only">Questions</h2>
          <Questions />
        </section>

        <Ending />
      </main>
      <SiteFooter />
    </SiteFrame>
  )
}
