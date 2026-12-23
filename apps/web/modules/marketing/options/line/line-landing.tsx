"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import Image from "next/image"
import Link from "next/link"
import { DicebearAvatar } from "@workspace/ui/components/dicebear-avatar"

import {
  CHANNELS,
  FAQ,
  FOOTER,
  PLANS,
  SIGN_IN,
  SIGN_UP,
  TOOLS,
} from "../shared/content"
import { FlowMock } from "../shared/flow-mock"
import { Mark } from "../shared/mark"
import { InkIn, prefersStill, useRise } from "../shared/motion"
import { SHOP, useShopChat } from "../shared/use-shop-chat"
import { TheLine } from "./the-line"
import "./line.css"

const CALLS = [
  {
    ask: "Buyurtmam qachon yetib keladi?",
    answer: "Bugun, 17:10 bilan 17:40 orasida.",
  },
  {
    ask: "Можно оплатить картой курьеру?",
    answer: "Да, курьер принимает карты и наличные.",
  },
  {
    ask: "Do you deliver on Sundays?",
    answer: "Yes, couriers work on weekends too.",
  },
]

/** Where the four sample questions sit, and how sure Osonflow is of each. */
const SURE = [
  { q: "Do you deliver on Sundays?", sure: 94, x: 6 },
  { q: "Can I swap for a bigger size?", sure: 80, x: 44 },
  { q: "Is the blue shirt warm enough for March?", sure: 54, x: 14 },
  { q: "The jacket arrived torn.", sure: 24, x: 56 },
]

function Talk() {
  const { messages, pending, closed, ask, reset, starters } = useShopChat()
  const [text, setText] = useState("")
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (ask(text)) setText("")
  }
  return (
    <div className="lx-talk">
      <div aria-live="polite" className="lx-talk__log" translate="no">
        {messages.map((message) => (
          <p data-from={message.from} key={message.id}>
            {message.text}
            {message.from === "assistant" ? (
              <small>
                {message.handedOver
                  ? "Passed to a person"
                  : `Read on: ${message.source}`}
              </small>
            ) : null}
          </p>
        ))}
        {pending ? (
          <p aria-label="Osonflow is looking" className="lx-talk__wait">
            {Array.from({ length: 9 }, (_, i) => (
              <i key={i} style={{ animationDelay: `${i * -0.11}s` }} />
            ))}
          </p>
        ) : null}
      </div>
      <form onSubmit={submit}>
        <input
          aria-label={`Ask ${SHOP}`}
          disabled={closed}
          maxLength={160}
          onChange={(event) => setText(event.target.value)}
          placeholder={
            closed ? "A person replies from here" : `Ask ${SHOP} something`
          }
          value={text}
        />
        {closed ? (
          <button onClick={reset} type="button">
            Start over
          </button>
        ) : (
          <button disabled={pending || !text.trim()} type="submit">
            Ask
          </button>
        )}
      </form>
      {closed ? null : (
        <div className="lx-talk__asks" translate="no">
          {starters.map((item) => (
            <button
              disabled={pending}
              key={item}
              onClick={() => ask(item)}
              type="button"
            >
              {item}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function LineLanding() {
  const root = useRef<HTMLDivElement>(null)
  const [turn, setTurn] = useState(0)
  const [bar, setBar] = useState(68)
  const call = CALLS[Math.floor(turn / 2) % CALLS.length]!
  const speaker = turn % 2 ? "osonflow" : "caller"
  useRise(root)

  useEffect(() => {
    if (prefersStill()) return
    const timer = setInterval(() => {
      if (scrollY < innerHeight) setTurn((value) => value + 1)
    }, 2800)
    return () => clearInterval(timer)
  }, [])

  return (
    <div className="lx" ref={root}>
      <TheLine redraw={bar} root={root} speaker={speaker} />

      <header className="lx-top">
        <Link aria-label="Osonflow home" href="#main">
          <Mark />
          <span translate="no">Osonflow</span>
        </Link>
        <nav aria-label="Primary">
          <a href="#demo">Demo</a>
          <a href="#workflows">Workflows</a>
          <a href="#pricing">Pricing</a>
          <Link href="/docs">Docs</Link>
        </nav>
        <div>
          <Link href={SIGN_IN}>Sign in</Link>
          <Link className="lx-btn lx-btn--sm" href={SIGN_UP}>
            Start free
          </Link>
        </div>
      </header>

      <main id="main">
        <section className="lx-hero">
          <h1>It picks up.</h1>
          <div className="lx-hero__voice" data-line="voice" />
          <div className="lx-hero__foot">
            <div className="lx-call" translate="no">
              <p data-now={speaker === "caller" || undefined}>
                <small>Customer</small>
                {call.ask}
              </p>
              <p data-now={speaker === "osonflow" || undefined}>
                <small>Osonflow</small>
                {call.answer}
              </p>
            </div>
            <div className="lx-hero__copy">
              <p>
                Osonflow answers your customers when they call or write, from
                your own prices, documents and policies. When it takes a person,
                your team gets the whole conversation.
              </p>
              <Link className="lx-btn" href={SIGN_UP}>
                Start free
              </Link>
            </div>
          </div>
        </section>

        <section className="lx-part lx-read">
          <h2>It reads before it speaks.</h2>
          <div className="lx-read__page">
            <small>Delivery page, {SHOP}</small>
            <p>We deliver across Tashkent the next day for 25 000 soms.</p>
            <p>
              <b data-line="source">Couriers also work on Sundays.</b>
            </p>
            <p>Delivery to the regions takes 2 to 4 days.</p>
          </div>
          <p className="lx-note">
            Give it documents, policies and your website. Every answer can be
            traced to a sentence in one of them.
          </p>
        </section>

        <section className="lx-part" id="demo">
          <h2>Ask it yourself.</h2>
          <Talk />
        </section>

        <section className="lx-part lx-sure">
          <div className="lx-sure__head">
            <h2>You draw the line.</h2>
            <p className="lx-note">
              Above it, Osonflow answers. Below it, Osonflow doesn&apos;t guess
              and the chat goes to a person.
            </p>
          </div>
          <div className="lx-sure__field">
            <div
              className="lx-sure__bar"
              data-line="bar"
              style={{ top: `${100 - bar}%` }}
            >
              <span>{bar}% sure</span>
            </div>
            {SURE.map(({ q, sure, x }) => (
              <p
                data-low={sure < bar || undefined}
                key={q}
                style={{ top: `${100 - sure}%`, left: `${x}%` }}
              >
                {q}
                <small>{sure < bar ? "goes to a person" : "answered"}</small>
              </p>
            ))}
          </div>
          <label className="lx-sure__set">
            <span>How sure it has to be</span>
            <input
              aria-valuetext={`${bar}%`}
              max={90}
              min={34}
              onChange={(event) => setBar(Number(event.target.value))}
              type="range"
              value={bar}
            />
          </label>
        </section>

        <section className="lx-part lx-hand">
          <h2>Then a person has it all.</h2>
          <div className="lx-hand__row">
            <div className="lx-hand__left" data-rise>
              <p>My jacket arrived torn. What now?</p>
              <p data-us>I&apos;ve passed this to the team. They&apos;ll reply here.</p>
            </div>
            <span className="lx-hand__who" data-line="person">
              <DicebearAvatar seed="Dilnoza K." size={96} />
            </span>
            <div className="lx-hand__right" data-rise>
              <small>Note for your team</small>
              <p>
                Ordered on Monday, still inside the 14 day return window. Wants
                the same size again.
              </p>
            </div>
          </div>
        </section>

        <section className="lx-part" id="workflows">
          <div className="lx-sure__head">
            <h2>It runs the errand too.</h2>
            <p className="lx-note">
              Look up the order, check the return window, open the return. Draw
              the steps once and it follows them every time.
            </p>
          </div>
          <div className="lx-flow">
            <FlowMock />
          </div>
          <ul className="lx-tools">
            {TOOLS.map(({ name, file }) => (
              <li key={name}>
                <Image
                  alt=""
                  height={24}
                  src={`/landing/assets/integrations/${file}`}
                  unoptimized
                  width={24}
                />
                <span translate="no">{name}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="lx-part lx-say">
          <InkIn text={`${CHANNELS.slice(0, 4).join(", ")} and the phone. One assistant on every line.`} />
        </section>

        <section className="lx-part" id="pricing">
          <h2>Pay for seats, never for calls.</h2>
          <div className="lx-plans">
            {PLANS.map((plan) => (
              <article
                data-line={plan.main ? "price" : undefined}
                key={plan.name}
              >
                <h3 translate="no">{plan.name}</h3>
                <p className="lx-plans__price">
                  <b>{plan.price}</b>
                  <small>{plan.unit ?? "talk to us"}</small>
                </p>
                <div>
                  <p>{plan.for}</p>
                  <ul>
                    {plan.has.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
                <Link
                  className={plan.main ? "lx-btn" : "lx-btn lx-btn--line"}
                  href={plan.href}
                >
                  {plan.cta}
                </Link>
              </article>
            ))}
          </div>
        </section>

        <section className="lx-part lx-faq" id="faq">
          <h2>Before you let it talk.</h2>
          <div>
            {FAQ.map(({ q, a }) => (
              <details key={q} name="lx-faq">
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="lx-end">
          <div className="lx-end__mark" data-line="mark" />
          <h2>Let it pick up.</h2>
          <Link className="lx-btn" href={SIGN_UP}>
            Start free
          </Link>
        </section>
      </main>

      <footer className="lx-foot">
        <span translate="no">© 2026 Osonflow</span>
        <nav aria-label="Footer">
          {FOOTER.slice(1)
            .flatMap(({ links }) => links)
            .map(({ href, label }) => (
              <Link href={href} key={label}>
                {label}
              </Link>
            ))}
        </nav>
      </footer>
    </div>
  )
}
