"use client"

import { useRef, useState, type FormEvent, type ReactNode } from "react"
import Image from "next/image"
import Link from "next/link"

import {
  CHANNELS,
  FAQ,
  FOOTER,
  PLANS,
  SALES,
  SIGN_IN,
  SIGN_UP,
  TOOLS,
} from "../shared/content"
import { FlowMock } from "../shared/flow-mock"
import { InboxMock } from "../shared/inbox-mock"
import { Mark } from "../shared/mark"
import { InkIn, useRise } from "../shared/motion"
import { SHOP, SHOP_PAGES, useShopChat } from "../shared/use-shop-chat"
import { GlyphField } from "./glyph-field"
import "./grid.css"

const NAV = [
  { href: "#demo", label: "Demo" },
  { href: "#inbox", label: "Inbox" },
  { href: "#workflows", label: "Workflows" },
  { href: "#developers", label: "Developers" },
  { href: "#pricing", label: "Pricing" },
  { href: "/docs", label: "Docs" },
]

/** A square button whose corner ticks close in on hover. */
const Btn = ({
  href,
  children,
  tone = "line",
}: {
  href: string
  children: ReactNode
  tone?: "solid" | "line" | "white"
}) => (
  <Link className="gx-btn" data-tone={tone} href={href}>
    <span>{children}</span>
    <i />
    <i />
    <i />
    <i />
  </Link>
)

const Head = ({
  label,
  title,
  children,
  action,
}: {
  label: string
  title: string
  children: ReactNode
  action?: ReactNode
}) => (
  <div className="gx-head">
    <div>
      <p className="gx-label">{label}</p>
      <h2>{title}</h2>
      <p>{children}</p>
    </div>
    {action}
  </div>
)

const AUDIENCE = {
  owner: {
    label: "AI customer support",
    title: (
      <>
        Every customer gets <em>an answer</em>
      </>
    ),
    text: "Osonflow replies by chat and voice from your own prices, documents and policies. When a question needs a person, your team gets the whole conversation.",
    actions: (
      <>
        <Btn href={SIGN_UP} tone="solid">
          Start free
        </Btn>
        <Btn href="#demo">Try the demo</Btn>
      </>
    ),
  },
  developer: {
    label: "Widget, API and workflows",
    title: (
      <>
        Support that ships as <em>one script tag</em>
      </>
    ),
    text: "Add the widget to any site, call your own endpoints from a workflow, and read or write every conversation over the REST API.",
    actions: (
      <>
        <Btn href="/docs/api" tone="solid">
          Read the API docs
        </Btn>
        <Btn href="#developers">See the code</Btn>
      </>
    ),
  },
}

const RULES = [
  {
    tag: "from your content",
    title: "It answers from what you gave it, and shows where it looked.",
    text: "Upload documents, paste policies or point it at your website. Every answer comes from one of those pages.",
    art: (
      <div className="gx-art gx-art--page">
        <i />
        <i />
        <mark>Delivery in Tashkent is 25 000 soms</mark>
        <i />
      </div>
    ),
  },
  {
    tag: "in their language",
    title: "It replies in the language the customer wrote in.",
    text: "One set of documents is enough. A question in Uzbek gets an answer in Uzbek, even if the price list is in Russian.",
    art: (
      <div className="gx-art gx-art--lang" translate="no">
        <span>Yetkazib berasizmi?</span>
        <span>Доставляете?</span>
        <span>Do you deliver?</span>
      </div>
    ),
  },
  {
    tag: "or it hands over",
    title: "When it isn't sure, it stops and calls a person.",
    text: "You set how sure it has to be. Below your line, the chat goes to your team with the full history and a short note.",
    art: (
      <div className="gx-art gx-art--line">
        {[92, 78, 84, 31].map((h) => (
          <i data-low={h < 50 || undefined} key={h} style={{ height: `${h}%` }} />
        ))}
        <b>your line</b>
      </div>
    ),
  },
]

const STEPS = [
  {
    name: "Teach",
    title: "Give it your content",
    text: "Add your website address, files and policies. It reads them and is ready to be asked.",
  },
  {
    name: "Test",
    title: "Ask it the hard ones",
    text: "Write to it as a customer would. Correct an answer once and it keeps the correction.",
  },
  {
    name: "Switch on",
    title: "Put it where they write",
    text: "Paste one script tag on your site, then connect the channels your customers already use.",
  },
]

const CODE = {
  "Add the widget": `<script
  src="https://widget.osonflow.uz/widget.js"
  data-organization-id="org_..."
  data-agent-id="agent_..."
  data-position="bottom-right"
  defer
></script>`,
  "Read conversations": `const response = await fetch(
  \`\${process.env.OSONFLOW_API_URL}/v1/conversations?status=escalated\`,
  {
    headers: {
      Authorization: \`Bearer \${process.env.OSONFLOW_API_KEY}\`,
    },
  }
)
const { data } = await response.json()`,
  "Add knowledge": `curl -X POST "$OSONFLOW_API_URL/v1/knowledge" \\
  -H "Authorization: Bearer $OSONFLOW_API_KEY" \\
  -F "file=@price-list.pdf" \\
  -F "category=pricing"`,
}

function Demo() {
  const { messages, pending, closed, ask, reset, starters } = useShopChat()
  const [text, setText] = useState("")
  const last = messages.at(-1)
  const found = last?.from === "assistant" ? last.source : undefined
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (ask(text)) setText("")
  }

  return (
    <div className="gx-demo">
      <div className="gx-demo__pages">
        <p className="gx-label">What it was given</p>
        <ul>
          {SHOP_PAGES.map((page) => (
            <li
              data-state={
                pending ? "reading" : found === page.title ? "found" : undefined
              }
              key={page.title}
            >
              <span>{page.title}</span>
              <small>{found === page.title ? "answer found" : "page"}</small>
            </li>
          ))}
          <li data-state={last?.handedOver ? "found" : undefined}>
            <span>Your team</span>
            <small>{last?.handedOver ? "chat passed on" : "standing by"}</small>
          </li>
        </ul>
      </div>
      <div className="gx-demo__chat">
        <header>
          <b translate="no">{SHOP}</b>
          <button disabled={!messages.length} onClick={reset} type="button">
            Start over
          </button>
        </header>
        <div aria-live="polite" className="gx-demo__log" translate="no">
          {messages.length ? null : (
            <p className="gx-demo__empty">
              You are a customer of a clothing store. Ask anything, in any of
              the three languages.
            </p>
          )}
          {messages.map((message) => (
            <p data-from={message.from} key={message.id}>
              {message.text}
            </p>
          ))}
          {pending ? (
            <p aria-label="Osonflow is typing" data-from="typing">
              <i />
              <i />
              <i />
            </p>
          ) : null}
        </div>
        {closed ? null : (
          <div className="gx-demo__asks" translate="no">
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
            placeholder={
              closed ? "A person replies from here" : "Type a question"
            }
            value={text}
          />
          <button disabled={pending || closed || !text.trim()} type="submit">
            Send
          </button>
        </form>
      </div>
    </div>
  )
}

function Code() {
  const names = Object.keys(CODE) as (keyof typeof CODE)[]
  const [open, setOpen] = useState(names[0]!)
  const [copied, setCopied] = useState(false)
  return (
    <div className="gx-code">
      <div aria-label="Code sample" className="gx-code__tabs" role="group">
        {names.map((name) => (
          <button
            aria-pressed={open === name}
            key={name}
            onClick={() => {
              setOpen(name)
              setCopied(false)
            }}
            type="button"
          >
            {name}
          </button>
        ))}
        <button
          className="gx-code__copy"
          onClick={() =>
            navigator.clipboard
              .writeText(CODE[open])
              .then(() => setCopied(true))
              .catch(() => setCopied(false))
          }
          type="button"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre tabIndex={0} translate="no">
        <code>{CODE[open]}</code>
      </pre>
    </div>
  )
}

export function GridLanding() {
  const root = useRef<HTMLDivElement>(null)
  const [who, setWho] = useState<keyof typeof AUDIENCE>("owner")
  const [rule, setRule] = useState(0)
  const hero = AUDIENCE[who]
  useRise(root)

  return (
    <div className="gx" ref={root}>
      <header className="gx-bar">
        <div className="gx-rail">
          <Link aria-label="Osonflow home" className="gx-brand" href="#main">
            <Mark />
            <span translate="no">Osonflow</span>
          </Link>
          <nav aria-label="Primary">
            {NAV.map(({ href, label }) => (
              <Link href={href} key={href}>
                {label}
              </Link>
            ))}
          </nav>
          <div className="gx-bar__end">
            <Link href={SIGN_IN}>Sign in</Link>
            <Link className="gx-bar__cta" href={SIGN_UP}>
              Start free
            </Link>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="gx-sec">
          <div className="gx-rail gx-hero">
            <GlyphField className="gx-hero__field" color="#3a04ff" />
            <div className="gx-who">
              <span className="gx-label">I want to</span>
              <div aria-label="Choose your view" role="group">
                <button
                  aria-pressed={who === "owner"}
                  onClick={() => setWho("owner")}
                  type="button"
                >
                  Help customers
                </button>
                <button
                  aria-pressed={who === "developer"}
                  onClick={() => setWho("developer")}
                  type="button"
                >
                  Build with it
                </button>
              </div>
            </div>
            <div className="gx-hero__copy" key={who}>
              <p className="gx-label gx-label--blue">{hero.label}</p>
              <h1>{hero.title}</h1>
              <p>{hero.text}</p>
              <div className="gx-actions">{hero.actions}</div>
            </div>
          </div>
        </section>

        <section aria-label="Channels" className="gx-sec">
          <ul className="gx-rail gx-channels">
            {CHANNELS.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </section>

        <section className="gx-sec">
          <div className="gx-rail">
            <Head label="How it behaves" title="Three rules it never breaks">
              The difference between a chatbot people swear at and one they
              thank is knowing what it doesn&apos;t know.
            </Head>
            <div className="gx-rules">
              {RULES.map((item, i) => (
                <button
                  aria-expanded={rule === i}
                  key={item.tag}
                  onClick={() => setRule(i)}
                  onPointerEnter={(event) => {
                    if (event.pointerType === "mouse") setRule(i)
                  }}
                  type="button"
                >
                  <span className="gx-rules__copy">
                    <code>{`{${item.tag}}`}</code>
                    <b>{item.title}</b>
                    <small>{item.text}</small>
                  </span>
                  <span className="gx-rules__art">{item.art}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="gx-sec" id="demo">
          <div className="gx-rail">
            <Head label="Live demo" title="Ask it, and watch where it looks">
              A sample shop with five pages of content. Ask something the pages
              don&apos;t cover and see what happens.
            </Head>
            <Demo />
          </div>
        </section>

        <section className="gx-sec">
          <div className="gx-rail">
            <Head
              action={<Btn href="/docs">Read the setup guide</Btn>}
              label="Setup"
              title="From your website to first answer"
            >
              No training project and no scripts to write. The content you
              already have is the setup.
            </Head>
            <ol className="gx-steps">
              {STEPS.map((step, i) => (
                <li data-rise key={step.name}>
                  <p className="gx-label">{`0${i + 1} · ${step.name}`}</p>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                  <div aria-hidden="true" className={`gx-spark gx-spark--${i}`}>
                    {Array.from({ length: 12 }, (_, n) => (
                      <i key={n} />
                    ))}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="gx-sec" id="inbox">
          <div className="gx-rail">
            <Head label="Shared inbox" title="Open in the morning to one chat">
              What it solved is closed and readable. What it couldn&apos;t is at
              the top, with a note. Claim it and reply.
            </Head>
            <div className="gx-window" data-rise>
              <p translate="no">app.osonflow.uz</p>
              <InboxMock />
            </div>
          </div>
        </section>

        <section className="gx-sec gx-sec--blue">
          <div className="gx-rail gx-say">
            <InkIn text="Your customers stop waiting. Your team stops repeating itself. Nobody has to guess." />
          </div>
        </section>

        <section className="gx-sec" id="workflows">
          <div className="gx-rail">
            <Head
              label="Workflows"
              title="Draw the steps once. It follows them every time."
            >
              Some questions need more than an answer: look up the order, check
              the return window, open the return. Put the steps on a canvas.
            </Head>
            <FlowMock />
          </div>
        </section>

        <section className="gx-sec" id="developers">
          <div className="gx-rail gx-two">
            <div>
              <p className="gx-label">Developers</p>
              <h2>Your conversations and content, over REST</h2>
              <p>
                Read conversations, reply as your team, add knowledge and sync
                contacts with a scoped key.
              </p>
              <Btn href="/docs/api">API reference</Btn>
            </div>
            <Code />
          </div>
        </section>

        <section className="gx-sec">
          <div className="gx-rail">
            <Head
              label="Integrations"
              title="It uses the tools you already have"
            >
              Look up an order in Shopify, open a ticket in Zendesk, send an
              email from Gmail, or call your own API.
            </Head>
            <ul className="gx-tools">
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

        <section className="gx-sec" id="pricing">
          <div className="gx-rail">
            <Head label="Pricing" title="Pay for seats, not for conversations">
              Every plan includes the chat widget, the shared inbox, routing and
              the handover to your team.
            </Head>
            <div className="gx-plans">
              {PLANS.map((plan) => (
                <article data-main={plan.main || undefined} key={plan.name}>
                  <h3 translate="no">{plan.name}</h3>
                  <p>{plan.for}</p>
                  <p className="gx-price">
                    <b>{plan.price}</b> {plan.unit}
                  </p>
                  <Btn href={plan.href} tone={plan.main ? "solid" : "line"}>
                    {plan.cta}
                  </Btn>
                  <ul>
                    {plan.has.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="gx-sec" id="faq">
          <div className="gx-rail gx-two gx-two--faq">
            <div>
              <p className="gx-label">FAQ</p>
              <h2>Before you let it talk to customers</h2>
              <Btn href={SALES}>Ask us directly</Btn>
            </div>
            <div className="gx-faq">
              {FAQ.map(({ q, a }, i) => (
                <details key={q} name="gx-faq" open={i === 0}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="gx-sec gx-sec--blue">
          <div className="gx-rail gx-end">
            <GlyphField
              centre={0.76}
              className="gx-hero__field"
              color="#ffffff"
              size={0.34}
            />
            <div>
              <h2>Give it your price list tonight</h2>
              <p>
                It starts answering as soon as it has read it. The Starter plan
                is free, and you can stay on it.
              </p>
              <Btn href={SIGN_UP} tone="white">
                Start free
              </Btn>
            </div>
          </div>
        </section>
      </main>

      <footer className="gx-foot">
        <div className="gx-rail">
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
        </div>
        <p className="gx-rail" translate="no">
          © 2026 Osonflow
        </p>
      </footer>
    </div>
  )
}
