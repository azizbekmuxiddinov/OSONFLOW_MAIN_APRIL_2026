"use client"

import { useEffect } from "react"

import {
  startLandingSmoothScroll,
  wantsSmoothScroll,
} from "./landing-smooth-scroll"
import { Builder } from "./site/builder"
import { Samples } from "./site/developers"
import { Ending } from "./site/ending"
import { Hero } from "./site/hero"
import { LiveDemo } from "./site/live-demo"
import { MorningInbox } from "./site/morning-inbox"
import { Orders } from "./site/orders"
import { Btn, Head, InkIn, Rise } from "./site/parts"
import { Plans } from "./site/plans"
import { Questions } from "./site/questions"
import { Rules } from "./site/rules"
import { SiteFooter } from "./site/site-footer"
import { SiteFrame } from "./site/site-frame"
import { SiteHeader } from "./site/site-header"
import { Steps } from "./site/steps"
import { Tools } from "./site/tools"
import { Voice } from "./site/voice"
import "../styles/home.css"

const CHANNELS = ["Website chat", "Voice", "Telegram", "Instagram", "WhatsApp"]

/**
 * The homepage is a ruled sheet: two rails, hairlines, square corners, and one
 * blue. Pictures are drawn with a single grain, half of the mark. Colour says
 * who is speaking: pink is the customer, ultramarine is Osonflow, yellow is a
 * person on the team.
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

        <section aria-label="Channels" className="gx-sec" id="channels">
          <ul className="gx-rail gx-channels">
            {CHANNELS.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </section>

        <section className="gx-sec" id="experience">
          <div className="gx-rail">
            <LiveDemo />
          </div>
        </section>

        <section className="gx-sec" id="how">
          <div className="gx-rail">
            <Head label="How it behaves" title="Three rules it never breaks" />
            <Rules />
          </div>
        </section>

        <section className="gx-sec" id="orders">
          <div className="gx-rail">
            <Orders />
          </div>
        </section>

        <section className="gx-sec" id="inbox">
          <div className="gx-rail">
            <Head label="Shared inbox" title="Open in the morning to one chat">
              What it solved is closed. What it couldn&apos;t is at the top,
              with a note. Claim it and reply.
            </Head>
            <Rise className="gx-window">
              <MorningInbox />
            </Rise>
          </div>
        </section>

        <section className="gx-sec gx-sec--blue">
          <div className="gx-rail gx-say">
            <InkIn text="Your customers stop waiting. Your team stops repeating itself. Nobody has to guess." />
          </div>
        </section>

        <section className="gx-sec">
          <div className="gx-rail gx-two">
            <div>
              <p className="gx-label">Voice</p>
              <h2>Or they just say it</h2>
              <p>
                Customers speak, and Osonflow answers out loud from the same
                content.
              </p>
            </div>
            <Voice />
          </div>
        </section>

        <section className="gx-sec" id="builder">
          <div className="gx-rail">
            <Head
              label="Workflow builder"
              title="Draw the steps once. It follows them every time."
            />
            <Builder />
          </div>
        </section>

        <section className="gx-sec">
          <div className="gx-rail">
            <Head
              action={<Btn href="/docs">Read the setup guide</Btn>}
              label="Setup"
              title="Three steps to the first answer"
            />
            <Steps />
          </div>
        </section>

        <section className="gx-sec" id="developers">
          <div className="gx-rail gx-two">
            <div>
              <p className="gx-label">Developers</p>
              <h2>One tag to add it, one API to run it</h2>
              <p>
                Start chats from your own app, reply as your team and sync
                contacts.
              </p>
              <Btn href="/docs/api">API reference</Btn>
            </div>
            <Samples />
          </div>
        </section>

        <section className="gx-sec" id="integrations">
          <div className="gx-rail">
            <Head
              label="Integrations"
              title="It works with the tools you already have"
            />
            <Tools />
          </div>
        </section>

        <section className="gx-sec" id="pricing">
          <div className="gx-rail">
            <Head
              label="Pricing"
              title="Pay for seats, not for conversations"
            />
            <Plans />
          </div>
        </section>

        <section className="gx-sec" id="faq">
          <div className="gx-rail gx-two gx-two--faq">
            <div>
              <p className="gx-label">FAQ</p>
              <h2>Before you let it talk to customers</h2>
              <Btn href="mailto:support@osonflow.uz">Ask us directly</Btn>
            </div>
            <Questions />
          </div>
        </section>

        <Ending />
      </main>
      <SiteFooter />
    </SiteFrame>
  )
}
