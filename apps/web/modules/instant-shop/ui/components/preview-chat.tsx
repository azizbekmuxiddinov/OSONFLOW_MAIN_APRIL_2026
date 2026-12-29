"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import { ArrowUpIcon } from "lucide-react"

import { useLanguage } from "@/lib/i18n/language-provider"
import { keepPrices } from "@/modules/marketing/ui/components/site/marked"

import { askServer, type AskResult, type Preview } from "../../lib/api"
import { CHAT_WORDS, firstQuestions } from "../../lib/chat-words"

type Message = { id: number; from: "customer" | "assistant"; text: string }

/** A few real questions about the goods in the preview, then the way on. */
export const PreviewChat = ({
  preview,
  token,
  asked,
  children,
}: {
  preview: Preview
  token: string
  /** "Ask a question" was pressed inside the shop. */
  asked: { text: string; at: number } | null
  /** The way on, once the questions are used up. */
  children: React.ReactNode
}) => {
  const { language } = useLanguage()
  const words = CHAT_WORDS[language]
  const [messages, setMessages] = useState<Message[]>([])
  const [used, setUsed] = useState<number[]>([])
  const [draft, setDraft] = useState("")
  const [left, setLeft] = useState(preview.questionsLeft)
  const [isWaiting, setIsWaiting] = useState(false)
  // A quick double tap comes before React has drawn anything.
  const isBusy = useRef(false)
  const nextId = useRef(1)
  const log = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLElement>(null)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight })
  }, [messages, isWaiting])

  const [taken, setTaken] = useState(asked?.at)
  if (asked && asked.at !== taken) {
    setTaken(asked.at)
    if (asked.text) setDraft(asked.text)
  }
  useEffect(() => {
    if (!asked) return
    box.current?.scrollIntoView({ block: "nearest" })
    input.current?.focus({ preventScroll: true })
  }, [asked])

  const say = (from: Message["from"], text: string) =>
    setMessages((all) => [...all, { id: nextId.current++, from, text }])

  const ask = async (text: string) => {
    const question = text.trim().slice(0, 200)
    if (!question || isBusy.current) return

    isBusy.current = true
    setIsWaiting(true)
    say("customer", question)

    try {
      const result = await askServer<AskResult>({
        action: "ask",
        token,
        question,
      })
      if (result) say("assistant", result.answer)
      setLeft(result?.questionsLeft ?? 0)
    } catch {
      say("assistant", words.failed)
    } finally {
      isBusy.current = false
      setIsWaiting(false)
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (isBusy.current || !draft.trim()) return
    void ask(draft)
    setDraft("")
  }

  return (
    <section aria-label="Ask the shop" className="gx-chat sys-chat" ref={box}>
      <header>
        <b>Ask it what your customers ask</b>
      </header>
      <div aria-live="polite" className="gx-chat__log" ref={log} translate="no">
        <p data-from="assistant">{words.greeting}</p>
        {messages.map((message) => (
          <p data-from={message.from} key={message.id}>
            {keepPrices(message.text)}
          </p>
        ))}
        {isWaiting ? (
          <span className="gx-dots">
            <i />
            <i />
            <i />
          </span>
        ) : null}
      </div>
      {left > 0 ? (
        <>
          <div className="gx-chat__asks" translate="no">
            {firstQuestions(preview.products, language).map(
              (question, index) =>
                used.includes(index) ? null : (
                  <button
                    disabled={isWaiting}
                    key={index}
                    onClick={() => {
                      if (isBusy.current) return
                      setUsed((all) => [...all, index])
                      void ask(question)
                    }}
                    type="button"
                  >
                    {question}
                  </button>
                )
            )}
          </div>
          <form className="gx-chat__compose" onSubmit={submit}>
            <label className="sr-only" htmlFor="see-ask">
              Your question
            </label>
            <input
              autoComplete="off"
              id="see-ask"
              maxLength={200}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={words.placeholder}
              ref={input}
              translate="no"
              value={draft}
            />
            <button
              aria-label="Send"
              disabled={isWaiting || !draft.trim()}
              type="submit"
            >
              <ArrowUpIcon aria-hidden="true" />
            </button>
          </form>
        </>
      ) : (
        <div className="sys-chat__end" role="status">
          <p>
            Those were the questions for a preview. Sign up, and it answers all
            your customers.
          </p>
          {children}
        </div>
      )}
    </section>
  )
}
