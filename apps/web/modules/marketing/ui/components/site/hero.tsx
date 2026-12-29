"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"

import { appPath } from "@/lib/urls"
import { GlyphField, type Shape } from "./glyph-field"
import { Btn, Say } from "./parts"

const TONES = ["#3a04ff", "#ff8fc6", "#3a04ff"] as const

/** The same product said twice: to who runs the business, and who builds on it. */
const VIEWS: {
  pick: string
  shape: Shape
  title: string
  text: string
  actions: ReactNode
}[] = [
  {
    pick: "Help customers",
    shape: "mark",
    title: "Every customer gets *an answer*",
    text: "Osonflow replies by chat and voice from your own website, prices and policies. When it can't, your team gets the chat.",
    actions: (
      <>
        <Btn href={appPath("/sign-up")} tone="solid">
          Start free
        </Btn>
        <Btn href="#experience">Try it on your website</Btn>
        <Link className="gx-aside" href="/see-your-shop?from=homepage">
          Sell in a Telegram channel? See it as a shop
        </Link>
      </>
    ),
  },
  {
    pick: "Build with it",
    shape: "code",
    title: "Support that ships as *one script tag*",
    text: "Add the widget to any site, call your own endpoints from a workflow, and run conversations over the REST API.",
    actions: (
      <>
        <Btn href="/docs/api" tone="solid">
          Read the API docs
        </Btn>
        <Btn href="#developers">See the code</Btn>
      </>
    ),
  },
]

export function Hero() {
  const [on, setOn] = useState(0)
  const view = VIEWS[on]!
  return (
    <section className="gx-sec">
      <div className="gx-rail gx-hero">
        <GlyphField
          centre={0.785}
          shape={view.shape}
          size={0.39}
          tones={TONES}
        />
        <div className="gx-who">
          <span className="gx-label">I want to</span>
          <div aria-label="Choose your view" role="group">
            {VIEWS.map(({ pick }, i) => (
              <button
                aria-pressed={on === i}
                key={pick}
                onClick={() => setOn(i)}
                type="button"
              >
                {pick}
              </button>
            ))}
          </div>
        </div>
        <div className="gx-hero__copy" key={on}>
          <h1>
            <Say text={view.title} />
          </h1>
          <p>{view.text}</p>
          <div className="gx-actions">{view.actions}</div>
        </div>
      </div>
    </section>
  )
}
