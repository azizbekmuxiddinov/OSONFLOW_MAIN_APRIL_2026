"use client"

import { useState } from "react"
import { ArrowUpIcon, CheckIcon, SparklesIcon } from "lucide-react"
import { DicebearAvatar } from "@workspace/ui/components/dicebear-avatar"
import { ConversationStatusIcon } from "@workspace/ui/components/conversation-status-icon"

import { useLanguage } from "@/lib/i18n/language-provider"

/**
 * The dashboard inbox the morning after: built from the product's own avatar
 * and status icon, in the row anatomy of conversations-panel.tsx. The thread
 * can be worked: claim it, then send the reply.
 */
const REPLY = "Hi Jasur, sorry about that. A courier brings a new jacket today."

const NIGHT = [
  {
    name: "Malika R.",
    time: "02:36",
    ask: "Do you deliver on Sundays?",
    answer: "Yes. Couriers work on weekends too.",
  },
  {
    name: "Timur A.",
    time: "01:14",
    ask: "Can I return a jacket after a week?",
    answer: "Yes. You have 14 days if you keep the receipt.",
  },
]

export function MorningInbox() {
  const { t } = useLanguage()
  const [stage, setStage] = useState<"waiting" | "claimed" | "sent">("waiting")
  const [open, setOpen] = useState(-1)
  const other = NIGHT[open]
  const done = stage === "sent"

  return (
    <div className="inbox" data-stage={stage}>
      <div className="inbox__list">
        <p className="inbox__title">
          {done ? "All conversations" : "Waiting for you"}
        </p>
        <button
          aria-pressed={open === -1}
          className="inbox__row"
          onClick={() => setOpen(-1)}
          type="button"
        >
          <DicebearAvatar seed="Jasur T." size={36} />
          <span>
            <b translate="no">Jasur T.</b>
            <small>My jacket arrived torn. What now?</small>
          </span>
          <time>03:41</time>
          <ConversationStatusIcon status={done ? "resolved" : "escalated"} />
        </button>
        <p className="inbox__title">Answered by the assistant</p>
        {NIGHT.map((row, i) => (
          <button
            aria-pressed={open === i}
            className="inbox__row"
            key={row.name}
            onClick={() => setOpen(i)}
            type="button"
          >
            <DicebearAvatar seed={row.name} size={36} />
            <span>
              <b translate="no">{row.name}</b>
              <small>{row.ask}</small>
            </span>
            <time>{row.time}</time>
            <ConversationStatusIcon status="resolved" />
          </button>
        ))}
      </div>

      {other ? (
        <div className="inbox__thread" key={other.name}>
          <header>
            <b translate="no">{other.name}</b>
            <span className="inbox__tag" data-tone="done">
              <CheckIcon aria-hidden="true" /> <span>Solved</span>
            </span>
          </header>
          <div className="inbox__log">
            <p className="inbox__msg">{other.ask}</p>
            <p className="inbox__msg" data-from="us">
              {other.answer}
            </p>
          </div>
          <p className="inbox__foot body-6">
            Nobody from your team was needed.
          </p>
        </div>
      ) : (
        <div className="inbox__thread" key="jasur">
          <header>
            <b translate="no">Jasur T.</b>
            <span className="inbox__tag" data-tone={done ? "done" : "wait"}>
              {done ? (
                <>
                  <CheckIcon aria-hidden="true" /> <span>Solved</span>
                </>
              ) : stage === "claimed" ? (
                "Yours now"
              ) : (
                "Needs a person"
              )}
            </span>
          </header>
          <div className="inbox__log">
            <p className="inbox__msg">My jacket arrived torn. What now?</p>
            <p className="inbox__msg" data-from="us">
              I&apos;ve passed this to the team.
            </p>
            <div className="inbox__note">
              <SparklesIcon aria-hidden="true" />
              <p>For your team: he wants the same size again.</p>
            </div>
            {done ? (
              <p className="inbox__msg inbox__msg--new" data-from="us">
                {REPLY}
              </p>
            ) : null}
          </div>
          <div className="inbox__compose">
            {stage === "waiting" ? (
              <button
                className="btn2 btn2--ultra"
                onClick={() => setStage("claimed")}
                type="button"
              >
                Claim this chat
              </button>
            ) : (
              <>
                <p aria-label={t("Your reply")}>{done ? "" : REPLY}</p>
                <button
                  aria-label="Send"
                  className="inbox__send"
                  disabled={done}
                  onClick={() => setStage("sent")}
                  type="button"
                >
                  <ArrowUpIcon aria-hidden="true" />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
