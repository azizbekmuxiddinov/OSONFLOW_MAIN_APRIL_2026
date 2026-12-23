"use client"

import { useState } from "react"
import { ArrowUpIcon, CheckIcon, SparklesIcon } from "lucide-react"
import { ConversationStatusIcon } from "@workspace/ui/components/conversation-status-icon"
import { DicebearAvatar } from "@workspace/ui/components/dicebear-avatar"

import { NIGHT } from "./content"
import "./product.css"

/**
 * The dashboard inbox the morning after, in the row anatomy of
 * modules/dashboard/ui/components/conversations-panel.tsx and with the
 * product's own avatar and status icon. The waiting chat can be worked.
 */
const REPLY = "Hi Jasur, sorry about that. A courier brings a new jacket today."

export function InboxMock() {
  const [stage, setStage] = useState<"waiting" | "claimed" | "sent">("waiting")
  const [open, setOpen] = useState(-1)
  const other = NIGHT[open]
  const done = stage === "sent"

  return (
    <div className="pm-inbox">
      <div className="pm-inbox__list">
        <p className="pm-label">{done ? "Answered by you" : "Waiting for you"}</p>
        <button
          aria-pressed={open === -1}
          className="pm-row"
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
        <p className="pm-label">Answered by the assistant</p>
        {NIGHT.map((row, i) => (
          <button
            aria-pressed={open === i}
            className="pm-row"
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

      <div className="pm-thread" key={other?.name ?? "jasur"}>
        <header>
          <b translate="no">{other?.name ?? "Jasur T."}</b>
          <span className="pm-tag" data-tone={other || done ? "done" : "wait"}>
            {other || done ? (
              <>
                <CheckIcon aria-hidden="true" /> Solved
              </>
            ) : stage === "claimed" ? (
              "Yours now"
            ) : (
              "Needs a person"
            )}
          </span>
        </header>
        <div className="pm-thread__log">
          <p className="pm-msg">
            {other?.ask ?? "My jacket arrived torn. What now?"}
          </p>
          <p className="pm-msg" data-from="us">
            {other?.answer ??
              "I've passed this to the team. They'll reply here in the morning."}
          </p>
          {other ? null : (
            <div className="pm-note">
              <SparklesIcon aria-hidden="true" />
              <p>
                <small>Only your team sees this</small>
                Ordered on Monday, still inside the 14 day return window. Wants
                the same size again.
              </p>
            </div>
          )}
          {!other && done ? (
            <p className="pm-msg" data-from="us">
              {REPLY}
            </p>
          ) : null}
        </div>
        <div className="pm-thread__foot">
          {other ? (
            <p>Nobody from your team was needed.</p>
          ) : stage === "waiting" ? (
            <button
              className="pm-claim"
              onClick={() => setStage("claimed")}
              type="button"
            >
              Claim this chat
            </button>
          ) : (
            <>
              <p className="pm-draft">{done ? "Reply sent to Jasur" : REPLY}</p>
              <button
                aria-label="Send reply"
                className="pm-send"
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
    </div>
  )
}
