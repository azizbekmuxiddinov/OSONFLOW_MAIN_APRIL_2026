"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import Image from "next/image"
import Link from "next/link"

import {
  CHANNELS,
  FAQ,
  FOOTER,
  NIGHT,
  PLANS,
  SIGN_IN,
  SIGN_UP,
  TOOLS,
} from "../shared/content"
import { FlowMock } from "../shared/flow-mock"
import { InboxMock } from "../shared/inbox-mock"
import { Mark } from "../shared/mark"
import { InkIn, prefersStill, useRise } from "../shared/motion"
import { SHOP, useShopChat } from "../shared/use-shop-chat"
import "./sign.css"

const WORDS = [
  { closed: "Closed", open: "Open" },
  { closed: "Yopiq", open: "Ochiq" },
  { closed: "Закрыто", open: "Открыто" },
]

/** The door sign. It turns once by itself, then whenever it is pushed. */
function DoorSign() {
  const [turns, setTurns] = useState(0)
  const [pushed, setPushed] = useState(0)
  useEffect(() => {
    const timer = setTimeout(() => setTurns(1), prefersStill() ? 0 : 1500)
    return () => clearTimeout(timer)
  }, [])
  // The language changes on the side that is facing away.
  const closed = WORDS[Math.floor((turns + 1) / 2) % WORDS.length]!.closed
  const open = WORDS[Math.floor(turns / 2) % WORDS.length]!.open
  return (
    <div className="sx-door">
      <button
        aria-label={turns % 2 ? "The sign says open. Turn it" : "The sign says closed. Turn it"}
        className="sx-door__swing"
        key={pushed}
        onClick={() => {
          setTurns((value) => value + 1)
          setPushed((value) => value + 1)
        }}
        type="button"
      >
        <svg aria-hidden="true" viewBox="0 0 440 200">
          <path d="M220 8 50 204M220 8 390 204" />
          <circle cx="220" cy="8" r="8" />
        </svg>
        <span
          className="sx-door__board"
          style={{ transform: `rotateY(${turns * 180}deg)` }}
        >
          <span data-side="closed" translate="no">
            <b>{closed}</b>
            <small>Shop, 10:00 to 21:00</small>
          </span>
          <span data-side="open" translate="no">
            <b>{open}</b>
            <small>Osonflow, all 24 hours</small>
          </span>
        </span>
      </button>
    </div>
  )
}

const HOURS = [
  { at: 0.9, name: "Dilnoza K.", ask: "Can I pay by card at the door?", by: "Osonflow", how: "Yes, the courier takes cards and cash." },
  { at: 2.6, name: "Malika R.", ask: "Do you deliver on Sundays?", by: "Osonflow", how: "Yes. Couriers work on weekends too." },
  { at: 6.2, name: "Olga P.", ask: "Какие есть размеры?", by: "Osonflow", how: "От XS до 3XL. Если вы между двумя, берите больший." },
  { at: 9.1, name: "Sardor N.", ask: "Where is my order?", by: "Osonflow", how: "It's with the courier. You'll have it by 12:00." },
  { at: 12.4, name: "Jasur T.", ask: "My jacket arrived torn.", by: "Your team", how: "Sorry about that. A courier brings a new one today." },
  { at: 16.5, name: "Kamola S.", ask: "Can I swap it for a bigger size?", by: "Osonflow", how: "Yes, within 14 days if you keep the receipt." },
  { at: 19.8, name: "Bekzod A.", ask: "Can I speak to someone?", by: "Your team", how: "Hi Bekzod, this is Aziza. How can I help?" },
  { at: 22.3, name: "Timur A.", ask: "Ertaga yetkazasizmi?", by: "Osonflow", how: "Ha, bugun buyurtma bersangiz, ertaga yetkazamiz." },
]

/** A whole day on a slider. Outside shop hours the room goes dark. */
function Day() {
  const [hour, setHour] = useState(2.6)
  const shop = hour >= 10 && hour < 21
  const chat = HOURS.reduce((best, item) =>
    Math.abs(item.at - hour) < Math.abs(best.at - hour) ? item : best
  )
  const label = `${String(Math.floor(hour) % 24).padStart(2, "0")}:${String(
    Math.floor((hour % 1) * 60)
  ).padStart(2, "0")}`
  return (
    <section className="sx-block sx-day" data-night={!shop || undefined}>
      <div className="sx-wrap">
        <div className="sx-day__top">
          <h2>Pick any hour of the day</h2>
          <p>
            {shop
              ? "The shop is open. Your team takes what needs a person."
              : "The shop is closed. Osonflow has the door."}
          </p>
        </div>
        <div className="sx-day__now">
          <output htmlFor="sx-hour">{label}</output>
          <div className="sx-day__chat" key={chat.at} translate="no">
            <p>
              <small>{chat.name}</small>
              {chat.ask}
            </p>
            <p data-us={chat.by === "Osonflow" ? "ai" : "team"}>
              <small>{chat.by}</small>
              {chat.how}
            </p>
          </div>
        </div>
        <div className="sx-day__track">
          <div aria-hidden="true">
            <i>Osonflow</i>
            <i>Shop and Osonflow</i>
            <i />
          </div>
          <input
            aria-label="Hour of the day"
            aria-valuetext={label}
            id="sx-hour"
            max={23.9}
            min={0}
            onChange={(event) => setHour(Number(event.target.value))}
            step={0.1}
            type="range"
            value={hour}
          />
          <p aria-hidden="true">
            <span>00:00</span>
            <span>10:00</span>
            <span>21:00</span>
          </p>
        </div>
      </div>
    </section>
  )
}

const RULES = [
  {
    title: "No guessing",
    text: "It answers from your prices, documents and policies. If the answer isn't there, it says so.",
    icon: (
      <>
        <path d="M44 46c0-10 7-16 16-16s16 6 16 15c0 12-16 12-16 24" />
        <circle className="is-dot" cx="60" cy="86" r="5" />
      </>
    ),
  },
  {
    title: "No waiting",
    text: "The first reply is as quick at three in the morning as it is at noon, in Uzbek, Russian or English.",
    icon: (
      <>
        <circle cx="60" cy="60" r="30" />
        <path d="M60 42v18l13 9" />
      </>
    ),
  },
  {
    title: "No repeating",
    text: "When a person takes over, they get the whole conversation and a note. The customer says it once.",
    icon: <path d="M34 42h44a10 10 0 0 1 10 10v4M86 78H42a10 10 0 0 1-10-10v-4M44 30 32 42l12 12M76 66l12 12-12 12" />,
  },
]

function Counter() {
  const { messages, pending, closed, ask, reset, starters } = useShopChat()
  const [text, setText] = useState("")
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (ask(text)) setText("")
  }
  return (
    <div className="sx-counter">
      <header>
        <b translate="no">{SHOP}</b>
        <span>{closed ? "A person is coming" : "Open now"}</span>
      </header>
      <div aria-live="polite" className="sx-counter__log" translate="no">
        {messages.length ? null : (
          <p data-from="assistant">Hello! What would you like to know?</p>
        )}
        {messages.map((message) => (
          <p data-from={message.from} key={message.id}>
            {message.text}
            {message.source ? <small>From: {message.source}</small> : null}
          </p>
        ))}
        {pending ? (
          <p aria-label="Osonflow is typing" className="sx-counter__wait">
            <i />
            <i />
            <i />
          </p>
        ) : null}
      </div>
      {closed ? (
        <button className="sx-counter__reset" onClick={reset} type="button">
          Start over
        </button>
      ) : (
        <div className="sx-counter__asks" translate="no">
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
      <form onSubmit={submit}>
        <input
          aria-label="Your question"
          disabled={closed}
          maxLength={160}
          onChange={(event) => setText(event.target.value)}
          placeholder={closed ? "A person replies from here" : "Type a question"}
          value={text}
        />
        <button disabled={pending || closed || !text.trim()} type="submit">
          Ask
        </button>
      </form>
    </div>
  )
}

export function SignLanding() {
  const root = useRef<HTMLDivElement>(null)
  useRise(root)
  return (
    <div className="sx" ref={root}>
      <header className="sx-top sx-wrap">
        <Link aria-label="Osonflow home" href="#main">
          <Mark />
          <span translate="no">Osonflow</span>
        </Link>
        <nav aria-label="Primary">
          <a href="#demo">Demo</a>
          <a href="#inbox">Inbox</a>
          <a href="#pricing">Pricing</a>
          <Link href="/docs">Docs</Link>
        </nav>
        <div>
          <Link href={SIGN_IN}>Sign in</Link>
          <Link className="sx-btn sx-btn--sm" href={SIGN_UP}>
            Start free
          </Link>
        </div>
      </header>

      <main id="main">
        <section className="sx-hero sx-wrap">
          <div className="sx-hero__copy">
            <h1>
              <span>You close.</span> <span>Osonflow</span>{" "}
              <span>stays open.</span>
            </h1>
            <p>
              It answers your customers by chat and voice, from your own prices,
              documents and policies. When it takes a person, your team gets the
              whole conversation.
            </p>
            <Link className="sx-btn" href={SIGN_UP}>
              Start free
            </Link>
          </div>
          <DoorSign />
        </section>

        <section aria-label="Channels" className="sx-strip">
          <ul className="sx-wrap">
            {CHANNELS.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </section>

        <Day />

        <section className="sx-block sx-rules">
          <div className="sx-wrap">
            <h2>House rules</h2>
            <div className="sx-rules__row">
              {RULES.map(({ title, text, icon }) => (
                <article data-rise key={title}>
                  <svg aria-hidden="true" viewBox="0 0 120 120">
                    <g>{icon}</g>
                    <circle className="is-ban" cx="60" cy="60" r="52" />
                    <path className="is-ban" d="M23 23l74 74" />
                  </svg>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="sx-block" id="demo">
          <div className="sx-wrap sx-two">
            <div>
              <h2>Ask at the counter</h2>
              <p>
                This is a clothing store with five pages of information. Ask in
                any of three languages. Then ask for something it doesn&apos;t
                sell.
              </p>
            </div>
            <Counter />
          </div>
        </section>

        <section className="sx-block sx-morning" id="inbox">
          <div className="sx-wrap">
            <div className="sx-morning__top">
              <div>
                <h2>You come back to a receipt, not a queue</h2>
                <p>
                  Everything solved overnight is closed and readable. The one
                  chat that needs a person is on top.
                </p>
              </div>
              <div className="sx-receipt" data-rise>
                <p>
                  <b>Night report</b>
                  <span>21:00 to 10:00</span>
                </p>
                <ul>
                  {[...NIGHT].reverse().map((row) => (
                    <li key={row.name}>
                      <span>{row.time}</span>
                      <span>{row.ask}</span>
                      <span>done</span>
                    </li>
                  ))}
                  <li>
                    <span>03:41</span>
                    <span>My jacket arrived torn.</span>
                    <b>you</b>
                  </li>
                </ul>
                <p>
                  <b>Left for you</b>
                  <b>1</b>
                </p>
              </div>
            </div>
            <div className="sx-frame" data-rise>
              <InboxMock />
            </div>
          </div>
        </section>

        <section className="sx-block sx-say">
          <div className="sx-wrap">
            <InkIn text="Lights off. Shutters down. Every question still gets an answer." />
          </div>
        </section>

        <section className="sx-block sx-errand" id="workflows">
          <div className="sx-wrap">
            <div className="sx-day__top">
              <h2>It runs errands too</h2>
              <p>
                Look up the order, check the return window, open the return.
                Draw the steps once and it follows them every time.
              </p>
            </div>
            <div className="sx-frame">
              <FlowMock />
            </div>
            <ul className="sx-tools">
              {TOOLS.map(({ name, file }) => (
                <li key={name}>
                  <Image
                    alt=""
                    height={28}
                    src={`/landing/assets/integrations/${file}`}
                    unoptimized
                    width={28}
                  />
                  <span translate="no">{name}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="sx-block sx-prices" id="pricing">
          <div className="sx-wrap">
            <h2>Priced per seat, not per question</h2>
            <div className="sx-tags">
              {PLANS.map((plan) => (
                <article data-main={plan.main || undefined} key={plan.name}>
                  <h3 translate="no">{plan.name}</h3>
                  <p className="sx-tags__price">
                    <b>{plan.price}</b>
                    <small>{plan.unit ?? "talk to us"}</small>
                  </p>
                  <p>{plan.for}</p>
                  <ul>
                    {plan.has.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  <Link className="sx-btn" href={plan.href}>
                    {plan.cta}
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="sx-block sx-faq" id="faq">
          <div className="sx-wrap sx-two">
            <h2>Before you hand over the keys</h2>
            <div>
              {FAQ.map(({ q, a }, i) => (
                <details key={q} name="sx-faq" open={i === 0}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="sx-end">
          <div className="sx-wrap">
            <h2>Turn the sign around tonight</h2>
            <Link className="sx-btn" href={SIGN_UP}>
              Start free
            </Link>
          </div>
          <p aria-hidden="true" translate="no">
            Open
          </p>
        </section>
      </main>

      <footer className="sx-foot">
        <div className="sx-wrap">
          <Mark />
          {FOOTER.map(({ title, links }) => (
            <nav aria-label={title} key={title}>
              <h2>{title}</h2>
              {links.map(({ href, label }) => (
                <Link href={href} key={label}>
                  {label}
                </Link>
              ))}
            </nav>
          ))}
          <p translate="no">© 2026 Osonflow</p>
        </div>
      </footer>
    </div>
  )
}
