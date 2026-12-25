"use client"

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react"
import { ArrowUpIcon } from "lucide-react"

import { useLanguage } from "@/lib/i18n/language-provider"
import {
  findAnswer,
  looksLikeAddress,
  rank,
  readSite,
  samplePassages,
  termsOf,
  type Outcome,
  type Passage,
  type SiteError,
} from "../../../lib/demo-engine"
import {
  ASKED_SENTENCE,
  DEMO_SAMPLES,
  type SampleKey,
} from "../../../lib/demo-samples"
import { keepPrices, Marked, sentencesOf } from "./marked"
import { Head } from "./parts"

type Message = {
  id: number
  from: "customer" | "assistant" | "team"
  text: string
  /** Page text and typed words are never run through the page translator. */
  verbatim?: boolean
}

type Business = {
  id: string
  name: string
  isSite: boolean
  passages: Passage[]
  pageCount: number
  asks: string[]
}

const SAMPLES: { key: SampleKey; label: string }[] = [
  { key: "shop", label: "Clothing shop" },
  { key: "dental", label: "Dental clinic" },
  { key: "food", label: "Restaurant" },
]

const STATUS: Record<SiteError | "reading", string> = {
  reading: "Reading your site. This takes about 15 seconds.",
  invalid_url:
    "That doesn't look like a website address. Try something like yourshop.uz.",
  unreachable:
    "We couldn't open that site. Check the address, or try a sample.",
  no_text:
    "That site has almost no readable text. Try another page, or a sample.",
  rate_limited:
    "You've read several sites in a row. Wait a few minutes, or try a sample.",
}

const GREETING = "Hi! Ask me anything about this business."
const PERSON_REQUEST = "I'd like to talk to a person."

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))

/** A site shows this many of its page titles; the one that answers always. */
const SHOWN_TITLES = 8
/** Suggestions on screen at once. A used one makes room for the next. */
const SHOWN_ASKS = 2

/** The sentence of a passage that answers; null when no single one does. */
const answeringSentence = (clue: string, sentences: string[]) => {
  const [best, next] = rank(
    clue,
    sentences.map((sentence, i) => ({
      title: String(i),
      text: sentence,
      url: "",
      terms: termsOf(sentence),
    })),
    false
  )
  // One sentence only when it is clearly the one.
  return best && best.score - (next?.score ?? 0) >= 0.25
    ? Number(best.passage.title)
    : null
}

/** Brings an element under the header, unless it is all on screen already. */
const bringIntoView = (top: Element | null, bottom: Element | null = top) => {
  if (!top || !bottom) return
  const fits =
    top.getBoundingClientRect().top >= 68 &&
    bottom.getBoundingClientRect().bottom <= window.innerHeight
  if (fits) return
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  top.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" })
}

/**
 * Ask a business anything, and see its own page beside the chat: the sentence
 * each answer came from is marked where it stands. Paste an address and the
 * page is yours.
 */
export function LiveDemo() {
  const { language } = useLanguage()
  const form = useRef<HTMLFormElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const [sample, setSample] = useState<SampleKey | null>("shop")
  const [site, setSite] = useState<Business | null>(null)
  const [url, setUrl] = useState("")
  const [status, setStatus] = useState<SiteError | "reading" | null>(null)
  // The page opens with one question already on its way. Only once.
  const [opened, setOpened] = useState(false)

  const business: Business =
    site ??
    (() => {
      const key = sample ?? "shop"
      const data = DEMO_SAMPLES[key]
      return {
        // A language switch restarts a sample: it answers in the page's language.
        id: `${key}:${language}`,
        name: data.name,
        isSite: false,
        passages: samplePassages(key, language),
        pageCount: data.pages.length,
        asks: data.asks,
      }
    })()

  const read = async (event: FormEvent) => {
    event.preventDefault()
    if (status === "reading") return
    const value = url.trim()
    if (!looksLikeAddress(value)) {
      setStatus("invalid_url")
      return
    }
    setStatus("reading")
    bringIntoView(sheet.current)
    const result = await readSite(value)
    if ("error" in result) {
      setStatus(result.error)
      // The reason is written by the address, so go back to it.
      bringIntoView(form.current)
      return
    }
    setStatus(null)
    setSample(null)
    setSite({
      id: `${result.host}:${Date.now()}`,
      name: result.host,
      isSite: true,
      ...result,
    })
  }

  const choose = (key: SampleKey) => {
    setStatus(null)
    setSite(null)
    setSample(key)
  }

  const reading = status === "reading"

  return (
    <div className="gx-try">
      <Head label="Live demo" title="Ask it, and watch where it looks">
        Paste your website and it becomes your assistant, here on this page.
      </Head>
      <div className="gx-try__bar">
        <form className="gx-url" noValidate onSubmit={read} ref={form}>
          <label className="sr-only" htmlFor="demo-url">
            Your website
          </label>
          <input
            aria-describedby="demo-status"
            aria-invalid={status !== null && !reading}
            autoComplete="url"
            id="demo-url"
            inputMode="url"
            onChange={(event) => {
              setUrl(event.target.value)
              if (!reading) setStatus(null)
            }}
            placeholder="yourshop.uz"
            readOnly={reading}
            spellCheck={false}
            value={url}
          />
          <button className="gx-solid" disabled={reading} type="submit">
            {reading ? "Reading…" : "Read my site"}
          </button>
        </form>
        <p
          aria-live="polite"
          className="gx-try__status"
          data-tone={status && !reading ? "error" : undefined}
          id="demo-status"
        >
          {status ? <span key={status}>{STATUS[status]}</span> : null}
        </p>
        <div aria-label="Sample businesses" className="gx-switch" role="group">
          {SAMPLES.map(({ key, label }) => (
            <button
              aria-pressed={!site && sample === key}
              disabled={reading}
              key={key}
              onClick={() => choose(key)}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div
        aria-busy={reading}
        className="gx-try__sheet"
        inert={reading}
        ref={sheet}
      >
        <Conversation
          business={business}
          key={business.id}
          onOpen={opened ? undefined : () => setOpened(true)}
        />
        {reading ? (
          <div aria-hidden="true" className="gx-try__blank">
            {Array.from({ length: 9 }, (_, i) => (
              <i key={i} />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}

function Conversation({
  business,
  onOpen,
}: {
  business: Business
  /** Set when this chat should ask its first question by itself. */
  onOpen?: () => void
}) {
  const { language, t } = useLanguage()
  const [messages, setMessages] = useState<Message[]>([
    { id: 0, from: "assistant", text: GREETING },
  ])
  const [asks, setAsks] = useState(business.asks)
  const [draft, setDraft] = useState("")
  const [reply, setReply] = useState("")
  const [replied, setReplied] = useState(false)
  const [pending, setPending] = useState(false)
  const [result, setResult] = useState<{
    outcome: Outcome
    sentence: number | null
  } | null>(null)
  // State lags a burst of clicks; the ref does not. One question at a time.
  const busy = useRef(false)
  const alive = useRef(true)
  const nextId = useRef(1)
  const log = useRef<HTMLDivElement>(null)
  const page = useRef<HTMLDivElement>(null)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" })
  }, [messages, pending])

  // Turn the page to the marked passage, inside its own pane only.
  useEffect(() => {
    const pane = page.current
    const found = pane?.querySelector<HTMLElement>("[data-found]")
    if (!pane || !found) return
    pane.scrollTo({ top: found.offsetTop - 24, behavior: "smooth" })
  }, [result])

  const say = (message: Omit<Message, "id">) =>
    setMessages((all) => [...all, { ...message, id: nextId.current++ }])

  const handedOff = result?.outcome.kind === "handoff" && !replied

  const ask = async (text: string, verbatim: boolean) => {
    const question = text.trim().slice(0, 300)
    if (!question || busy.current) return false
    busy.current = true
    setPending(true)
    setResult(null)
    setReplied(false)
    say({ from: "customer", text: question, verbatim })

    // Suggestions are written in English and translated on screen; match on
    // the words the visitor sees.
    const seen = verbatim || business.isSite ? question : t(question)
    const [outcome] = await Promise.all([
      findAnswer(seen, business.passages, language, business.isSite),
      wait(1100),
    ])
    if (!alive.current) return true

    let sentence: number | null = null
    if (outcome.kind === "answer") {
      const sentences = sentencesOf(outcome.passage.text)
      // A sample answers with its whole passage, so only the question can tell
      // which part was wanted. A site's answer is already in its own words.
      sentence = business.isSite
        ? answeringSentence(outcome.text, sentences)
        : ((verbatim ? undefined : ASKED_SENTENCE[question]) ??
          answeringSentence(seen, sentences))
      say({
        from: "assistant",
        text:
          business.isSite || sentence === null
            ? outcome.text
            : sentences[sentence]!,
        verbatim: true,
      })
    } else if (outcome.kind === "nudge") {
      say({
        from: "assistant",
        text: "Ask me about prices, delivery or opening hours.",
      })
    } else {
      say({
        from: "assistant",
        text:
          outcome.reason === "asked"
            ? "I've passed this chat to the team."
            : "I couldn't find that, so I've asked the team.",
      })
    }
    setResult({ outcome, sentence })
    setPending(false)
    busy.current = false
    return true
  }

  const open = useRef(() => {})
  useEffect(() => {
    open.current = () => {
      const [first] = business.asks
      if (!onOpen || !first || busy.current || messages.length > 1) return
      onOpen()
      setAsks((all) => all.filter((q) => q !== first))
      void ask(first, false)
    }
  })
  useEffect(() => {
    const el = log.current
    if (!el) return
    let timer: ReturnType<typeof setTimeout>
    const watch = new IntersectionObserver(
      ([entry]) => {
        clearTimeout(timer)
        if (entry?.isIntersecting) timer = setTimeout(() => open.current(), 900)
      },
      { threshold: 0.6 }
    )
    watch.observe(el)
    return () => {
      clearTimeout(timer)
      watch.disconnect()
    }
  }, [])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (busy.current || !draft.trim()) return
    void ask(draft, true)
    setDraft("")
  }

  const sendReply = (event: FormEvent) => {
    event.preventDefault()
    const text = reply.trim().slice(0, 300)
    if (!text) return
    say({ from: "team", text, verbatim: true })
    setReply("")
    setReplied(true)
  }

  const waiting = result?.outcome.kind === "handoff" && !pending
  const answer = result?.outcome.kind === "answer" ? result.outcome : null
  const titles = new Map(business.passages.map((p) => [p.title, p]))
  const shown = [...titles.values()].slice(0, SHOWN_TITLES)
  if (answer && !shown.some(({ title }) => title === answer.passage.title)) {
    shown.push(answer.passage)
  }

  return (
    <>
      <section aria-label="What your customer sees" className="gx-chat">
        <header>
          <b translate="no">{business.name}</b>
          <small>Online</small>
        </header>
        <div aria-live="polite" className="gx-chat__log" ref={log}>
          {messages.map((message) => (
            <p
              data-from={message.from}
              key={message.id}
              translate={message.verbatim ? "no" : undefined}
            >
              {keepPrices(message.text)}
            </p>
          ))}
          {pending ? (
            <span aria-label="Typing" className="gx-dots" role="img">
              <i />
              <i />
              <i />
            </span>
          ) : null}
        </div>
        <div className="gx-chat__asks">
          {asks.slice(0, SHOWN_ASKS).map((question) => (
            <button
              disabled={pending}
              key={question}
              onClick={() => {
                if (busy.current) return
                setAsks((all) => all.filter((q) => q !== question))
                void ask(question, business.isSite)
              }}
              translate={business.isSite ? "no" : undefined}
              type="button"
            >
              {question}
            </button>
          ))}
          {handedOff ? null : (
            <button
              disabled={pending}
              onClick={() => void ask(PERSON_REQUEST, false)}
              type="button"
            >
              Ask for a person
            </button>
          )}
        </div>
        <form className="gx-chat__compose" onSubmit={submit}>
          <label className="sr-only" htmlFor="demo-ask">
            Your question
          </label>
          <input
            autoComplete="off"
            id="demo-ask"
            maxLength={300}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Ask what your customers ask…"
            value={draft}
          />
          <button
            aria-label="Send"
            disabled={pending || !draft.trim()}
            type="submit"
          >
            <ArrowUpIcon aria-hidden="true" />
          </button>
        </form>
      </section>

      <section aria-label="What Osonflow read" className="gx-pages">
        <div
          className="gx-pages__list"
          data-looking={pending || undefined}
          data-used={result !== null || undefined}
          ref={page}
          tabIndex={0}
        >
          {shown.map(({ title }, i) => {
            const found = answer?.passage.title === title
            return (
              <article
                data-found={found || undefined}
                key={title}
                style={{ "--i": i } as CSSProperties}
              >
                <h3>
                  <span translate="no">{title}</span>
                  <small>{found ? "answer found" : "page"}</small>
                </h3>
                {found ? (
                  <p translate="no">
                    <Marked
                      on={(n) =>
                        result!.sentence === null || result!.sentence === n
                      }
                      text={answer.passage.text}
                    />
                  </p>
                ) : null}
              </article>
            )
          })}
        </div>
        <div className="gx-pages__team" data-on={waiting || undefined}>
          <h3>
            <span>Your team</span>
            <small>
              {replied ? "replied" : waiting ? "chat passed on" : "standing by"}
            </small>
          </h3>
          {waiting && !replied ? (
            <form className="gx-reply" onSubmit={sendReply}>
              <label className="sr-only" htmlFor="demo-reply">
                Reply as your team
              </label>
              <input
                autoComplete="off"
                id="demo-reply"
                maxLength={300}
                onChange={(event) => setReply(event.target.value)}
                placeholder="Reply as your team…"
                value={reply}
              />
              <button
                className="gx-ink-btn"
                disabled={!reply.trim()}
                type="submit"
              >
                Send
              </button>
            </form>
          ) : null}
        </div>
      </section>
    </>
  )
}
