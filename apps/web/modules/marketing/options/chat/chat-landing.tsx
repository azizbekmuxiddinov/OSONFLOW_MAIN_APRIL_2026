"use client"

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowUpIcon, CheckCheckIcon, PauseIcon, PlayIcon } from "lucide-react"

import {
  CHANNELS,
  FAQ,
  PLANS,
  SALES,
  SIGN_IN,
  SIGN_UP,
  TOOLS,
} from "../shared/content"
import { FlowMock } from "../shared/flow-mock"
import { InboxMock } from "../shared/inbox-mock"
import { Mark } from "../shared/mark"
import { InkIn, prefersStill, useRise } from "../shared/motion"
import { SHOP, useShopChat } from "../shared/use-shop-chat"
import "./chat.css"

/** The reader's side of the conversation: a doubt, and the section's heading. */
const Doubt = ({ id, children }: { id?: string; children: ReactNode }) => (
  <h2 className="cx-doubt" data-rise id={id}>
    <span>{children}</span>
    <CheckCheckIcon aria-hidden="true" />
  </h2>
)

const Reply = ({ children }: { children: ReactNode }) => (
  <p className="cx-reply" data-rise>
    {children}
  </p>
)

const Stamp = ({ children }: { children: ReactNode }) => (
  <p className="cx-stamp">
    <span>{children}</span>
  </p>
)

const Dots = () => (
  <p aria-label="Osonflow is typing" className="cx-dots">
    <i />
    <i />
    <i />
  </p>
)

function Hero() {
  const { messages, pending, closed, ask, reset, starters } = useShopChat()
  const [text, setText] = useState("")
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (ask(text)) setText("")
  }
  return (
    <>
      <section className="cx-hero">
        <p className="cx-ask">It&apos;s 23:40. Is anyone there?</p>
        <h1 className="cx-hello">
          <span>Yes. Osonflow answers</span> <span>your customers,</span>{" "}
          <span>day and night.</span>
        </h1>
        <div className="cx-hello__more">
          <p>
            By chat and by voice, from your own prices, documents and policies.
            When it takes a person, your team gets the whole conversation.
          </p>
          <Link className="cx-btn" href={SIGN_UP}>
            Start free
          </Link>
        </div>
      </section>

      <section aria-label="Live demo" className="cx-try" id="demo">
        <Stamp>Try it as a customer of {SHOP}</Stamp>
        <div aria-live="polite" className="cx-try__log" translate="no">
          {messages.map((message) =>
            message.from === "customer" ? (
              <p className="cx-ask" key={message.id}>
                {message.text}
              </p>
            ) : (
              <div className="cx-said" key={message.id}>
                <p>{message.text}</p>
                <small>
                  {message.handedOver
                    ? "Passed to a person"
                    : `From the page “${message.source}”`}
                </small>
              </div>
            )
          )}
          {pending ? <Dots /> : null}
        </div>
        {closed ? (
          <button className="cx-chip" onClick={reset} type="button">
            Start over
          </button>
        ) : (
          <div className="cx-chips" translate="no">
            {starters.map((item) => (
              <button
                className="cx-chip"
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
        <form className="cx-box" onSubmit={submit}>
          <input
            aria-label="Your question to the shop"
            disabled={closed}
            maxLength={160}
            onChange={(event) => setText(event.target.value)}
            placeholder={
              closed
                ? "A person replies from here"
                : "Ask about delivery, returns, sizes…"
            }
            value={text}
          />
          <button
            aria-label="Send"
            disabled={pending || closed || !text.trim()}
            type="submit"
          >
            <ArrowUpIcon aria-hidden="true" />
          </button>
        </form>
      </section>
    </>
  )
}

const VOICE = [
  { from: "Caller", text: "My order was due today and nothing has come." },
  {
    from: "Osonflow",
    text: "It's out for delivery. The courier reaches you between 17:10 and 17:40.",
  },
  { from: "Caller", text: "Can he leave it with the guard?" },
  { from: "Osonflow", text: "Yes, I've added that to the delivery note." },
]
const BARS = Array.from(
  { length: 56 },
  (_, i) =>
    18 + Math.round(Math.abs(Math.sin(i * 0.9) * Math.sin(i * 0.23 + 0.6)) * 82)
)

/** A voice message whose transcript follows the playhead. It has no sound. */
function VoiceNote() {
  const [at, setAt] = useState(0)
  const [on, setOn] = useState(false)
  useEffect(() => {
    if (!on) return
    const timer = setInterval(() => {
      setAt((value) => {
        if (value >= BARS.length) {
          setOn(false)
          return value
        }
        return value + 1
      })
    }, 130)
    return () => clearInterval(timer)
  }, [on])
  const line = Math.min(
    VOICE.length - 1,
    Math.floor((at / BARS.length) * VOICE.length)
  )
  const seconds = Math.round((at / BARS.length) * 24)
  return (
    <div className="cx-voice" data-rise>
      <div className="cx-voice__bar">
        <button
          aria-label={on ? "Pause the call" : "Play the call transcript"}
          onClick={() => {
            if (at >= BARS.length) setAt(0)
            setOn(!on)
          }}
          type="button"
        >
          {on ? <PauseIcon /> : <PlayIcon />}
        </button>
        <div aria-hidden="true" className="cx-voice__wave">
          {BARS.map((height, i) => (
            <i data-on={i < at || undefined} key={i} style={{ height: `${height}%` }} />
          ))}
        </div>
        <time>{`0:${String(seconds).padStart(2, "0")}`}</time>
      </div>
      <ol>
        {VOICE.map((item, i) => (
          <li data-now={i === line || undefined} key={item.text}>
            <small>{item.from}</small>
            {item.text}
          </li>
        ))}
      </ol>
    </div>
  )
}

/** The FAQ as quick replies: ask one and it joins the conversation. */
function More() {
  const [asked, setAsked] = useState<number[]>([])
  const [typing, setTyping] = useState(false)
  const busy = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const ask = (i: number) => {
    // A ref, because several clicks can land before the next render.
    if (busy.current) return
    busy.current = true
    setAsked((list) => [...list, i])
    setTyping(true)
    timer.current = setTimeout(
      () => {
        busy.current = false
        setTyping(false)
      },
      prefersStill() ? 0 : 900
    )
  }
  return (
    <div className="cx-more">
      <div aria-live="polite">
        {asked.map((i, n) => (
          <div className="cx-more__pair" key={i}>
            <p className="cx-ask">{FAQ[i]!.q}</p>
            {typing && n === asked.length - 1 ? (
              <Dots />
            ) : (
              <p className="cx-said">{FAQ[i]!.a}</p>
            )}
          </div>
        ))}
      </div>
      <div className="cx-chips">
        {FAQ.map(({ q }, i) =>
          asked.includes(i) ? null : (
            <button
              className="cx-chip"
              disabled={typing}
              key={q}
              onClick={() => ask(i)}
              type="button"
            >
              {q}
            </button>
          )
        )}
      </div>
    </div>
  )
}

export function ChatLanding() {
  const root = useRef<HTMLDivElement>(null)
  useRise(root)

  return (
    <div className="cx" ref={root}>
      <header className="cx-top">
        <Link aria-label="Osonflow home" className="cx-top__who" href="#main">
          <span>
            <Mark />
          </span>
          <b translate="no">Osonflow</b>
          <small>online now</small>
        </Link>
        <nav aria-label="Primary">
          <a href="#inbox">Inbox</a>
          <a href="#workflows">Workflows</a>
          <a href="#pricing">Pricing</a>
          <Link href="/docs">Docs</Link>
        </nav>
        <div className="cx-top__end">
          <Link href={SIGN_IN}>Sign in</Link>
          <Link className="cx-btn cx-btn--sm" href={SIGN_UP}>
            Start free
          </Link>
        </div>
      </header>

      <main id="main">
        <Hero />

        <section className="cx-part">
          <Stamp>Now you, the owner</Stamp>
          <Doubt>Will it make things up?</Doubt>
          <Reply>
            No. It answers from the pages you gave it. If the answer isn&apos;t
            there, it says so.
          </Reply>
          <figure className="cx-proof" data-rise>
            <div className="cx-proof__page">
              <small>Your price list, page 2</small>
              <p>
                Standard packaging is included.{" "}
                <mark>
                  Delivery in Tashkent is 25 000 soms and arrives the next day.
                </mark>{" "}
                Orders over 500 000 soms ship free. Delivery to the regions
                takes 2 to 4 days.
              </p>
            </div>
            <div className="cx-proof__chat">
              <p className="cx-ask">How much is delivery?</p>
              <p className="cx-said">
                Delivery in Tashkent is 25 000 soms and arrives the next day.
              </p>
            </div>
            <figcaption>
              The answer is the marked sentence on the page. Nothing is added.
            </figcaption>
          </figure>
        </section>

        <section className="cx-part" id="inbox">
          <Doubt>And when it doesn&apos;t know?</Doubt>
          <Reply>
            It keeps the chat for your team, with the history and a note. You
            open in the morning and one chat is waiting.
          </Reply>
          <div className="cx-attach" data-rise>
            <InboxMock />
          </div>
        </section>

        <section className="cx-part cx-part--say">
          <InkIn text="Nobody waits until morning. Nobody explains it twice." />
        </section>

        <section className="cx-part">
          <Doubt>My customers prefer to call.</Doubt>
          <Reply>
            It picks up. It listens, finds the answer and says it out loud. The
            call lands in the same inbox.
          </Reply>
          <VoiceNote />
        </section>

        <section className="cx-part" id="workflows">
          <Doubt>Can it do things, or only talk?</Doubt>
          <Reply>
            It can look up an order, check the return window and open the
            return. You draw the steps once.
          </Reply>
          <div className="cx-attach" data-rise>
            <FlowMock />
          </div>
          <ul className="cx-tools" data-rise>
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

        <section className="cx-part">
          <Doubt>Where will people find it?</Doubt>
          <Reply>Wherever they already write to you.</Reply>
          <ul className="cx-places" data-rise>
            {CHANNELS.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </section>

        <section className="cx-part" id="pricing">
          <Doubt>Fine. How much?</Doubt>
          <Reply>
            Nothing to start. You pay for seats on your team, never for
            conversations.
          </Reply>
          <div className="cx-plans">
            {PLANS.map((plan) => (
              <article data-main={plan.main || undefined} data-rise key={plan.name}>
                <h3 translate="no">{plan.name}</h3>
                <p className="cx-plans__price">
                  <b>{plan.price}</b> {plan.unit}
                </p>
                <p>{plan.for}</p>
                <ul>
                  {plan.has.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <Link href={plan.href}>{plan.cta}</Link>
              </article>
            ))}
          </div>
        </section>

        <section className="cx-part" id="faq">
          <Doubt>I have more questions.</Doubt>
          <Reply>Good. Pick one.</Reply>
          <More />
        </section>

        <section className="cx-part cx-part--end">
          <h2 className="cx-hello" data-rise>
            Shall we start?
          </h2>
          <div className="cx-end">
            <Link className="cx-btn" href={SIGN_UP}>
              Yes, start free
            </Link>
            <Link className="cx-chip" href={SALES}>
              I want to talk to sales
            </Link>
          </div>
        </section>
      </main>

      <footer className="cx-foot">
        <span translate="no">© 2026 Osonflow</span>
        <nav aria-label="Footer">
          <Link href="/docs">Docs</Link>
          <Link href="/docs/api">API reference</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms of service</Link>
          <Link href={SALES}>Contact us</Link>
        </nav>
      </footer>
    </div>
  )
}
