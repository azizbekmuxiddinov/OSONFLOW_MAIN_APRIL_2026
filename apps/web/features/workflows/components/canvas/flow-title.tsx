"use client"

import { useState } from "react"

import { Hint } from "@workspace/ui/components/hint"

export type SaveState = "saving" | "saved" | "failed" | "draft"

const SAVE_COPY: Record<SaveState, string> = {
  saving: "Saving…",
  saved: "Saved",
  failed: "Not saved. Trying again…",
  draft: "Saves with your first step",
}

/**
 * Which workflow this is, and whether customers are getting it.
 *
 * The builder used to say neither: the name lived in a drawer and a failed
 * save said nothing at all. The name is edited where it is read.
 */
const FlowTitle = ({
  name,
  onRename,
  saveState,
  isLive,
  hasUnpublishedChanges,
}: {
  name: string
  onRename: (name: string) => void
  saveState: SaveState
  isLive: boolean
  hasUnpublishedChanges: boolean
}) => {
  const [draft, setDraft] = useState<string | null>(null)

  const commit = () => {
    if (draft !== null) {
      onRename(draft.trim() || name)
    }
    setDraft(null)
  }

  return (
    <header className="flow-title">
      {/* The field grows with its text by sharing a grid cell with a copy. */}
      <span className="flow-title-name" data-value={draft ?? name}>
        <input
          value={draft ?? name}
          aria-label="Workflow name"
          size={1}
          spellCheck={false}
          onFocus={(event) => {
            setDraft(name)
            event.currentTarget.select()
          }}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.currentTarget.blur()
            } else if (event.key === "Escape") {
              event.stopPropagation()
              setDraft(name)
              // Blur commits, so the name has to be back before it does.
              requestAnimationFrame(() =>
                (document.activeElement as HTMLElement | null)?.blur()
              )
            }
          }}
        />
      </span>
      <span className="flow-title-status" data-state={saveState} role="status">
        {SAVE_COPY[saveState]}
      </span>
      {isLive ? (
        <Hint
          side="bottom"
          text={
            hasUnpublishedChanges
              ? "Customers still get the last version you published"
              : "Customers are getting this version"
          }
        >
          <span
            className={`flow-title-live ${hasUnpublishedChanges ? "is-behind" : ""}`}
            tabIndex={0}
          >
            <i aria-hidden />
            <span>{hasUnpublishedChanges ? "Live, with changes" : "Live"}</span>
          </span>
        </Hint>
      ) : null}
    </header>
  )
}

export default FlowTitle
