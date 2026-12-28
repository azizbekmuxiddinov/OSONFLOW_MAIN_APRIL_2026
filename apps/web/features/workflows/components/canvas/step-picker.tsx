"use client"

import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react"

import { useLanguage } from "@/lib/i18n/language-provider"

import {
  STEP_GROUPS,
  STEP_WORDS,
  type StepOption,
} from "../../lib/step-catalog"
import type { NodeType } from "../../lib/types"
import Icon from "../../nodes/StepIcon"
import StepTile from "./step-tile"
import { Pop } from "./surfaces"

const STEPS = STEP_GROUPS.flatMap((group) => group.steps)

const fold = (text: string) => text.toLowerCase().replace(/[‘’ʻʼ`']/g, "'")

/**
 * How well a step answers what was typed, or null if it does not. A name that
 * starts with it beats a name that contains it, then come the other words
 * people use for the step, then its description.
 */
const rank = (
  query: string,
  names: string[],
  words: string,
  descriptions: string[]
) => {
  if (names.some((name) => name.startsWith(query))) return 0
  if (names.some((name) => name.includes(query))) return 1
  if (` ${words}`.includes(` ${query}`)) return 2
  if (descriptions.some((text) => text.includes(query))) return 3
  return null
}

/**
 * Every step, one search away.
 *
 * Opened wherever a step is about to be added: at the end of a wire, on the
 * middle of one, on open canvas. It starts with the cursor in the search field
 * and the first step chosen, so adding a step is two or three letters and
 * Enter; the list is laid out to be browsed when the word does not come.
 */
const StepPicker = ({
  position,
  onPick,
  onClose,
}: {
  position: { x: number; y: number; from: string }
  onPick: (type: NodeType) => void
  onClose: () => void
}) => {
  const { t } = useLanguage()
  const listId = useId()
  const [query, setQuery] = useState("")
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)

  // Not autoFocus: the field is inside something still opening, and focusing
  // must never scroll the canvas underneath it.
  useLayoutEffect(() => {
    inputRef.current?.focus({ preventScroll: true })
  }, [])

  const matches = useMemo<StepOption[] | null>(() => {
    const wanted = fold(query.trim())

    if (!wanted) {
      return null
    }

    return STEPS.map((step) => ({
      step,
      score: rank(
        wanted,
        [step.label, t(step.label)].map(fold),
        fold(STEP_WORDS[step.type] ?? ""),
        [step.description, t(step.description)].map(fold)
      ),
    }))
      .filter((entry) => entry.score !== null)
      .sort((a, b) => a.score! - b.score!)
      .map((entry) => entry.step)
  }, [query, t])

  const shown = matches ?? STEPS
  const current = shown[Math.min(active, shown.length - 1)]

  useEffect(() => {
    listRef.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest" })
  }, [active, query])

  const handleKeyDown = (event: KeyboardEvent) => {
    const step =
      event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0

    if (step !== 0 && shown.length > 0) {
      event.preventDefault()
      setActive((now) => (now + step + shown.length) % shown.length)
    } else if (event.key === "Enter" && current) {
      event.preventDefault()
      onPick(current.type)
    } else if (event.key === "Escape") {
      event.preventDefault()
      event.stopPropagation()
      onClose()
    }
  }

  const row = (step: StepOption) => (
    <button
      key={step.type}
      id={`${listId}-${step.type}`}
      type="button"
      role="option"
      tabIndex={-1}
      className="step-picker-row"
      aria-selected={step === current}
      onPointerMove={() => setActive(shown.indexOf(step))}
      onClick={() => onPick(step.type)}
    >
      <StepTile type={step.type} />
      <span className="step-picker-copy">
        <strong>{step.label}</strong>
        <span>{step.description}</span>
      </span>
    </button>
  )

  return (
    <Pop
      className="step-picker"
      from={position.from}
      style={{ left: position.x, top: position.y }}
      aria-label="Add a step"
      onKeyDown={handleKeyDown}
      onClick={(event) => event.stopPropagation()}
    >
      <label className="step-picker-search">
        <Icon name="search" size={16} />
        <input
          ref={inputRef}
          value={query}
          placeholder="Find a step"
          aria-label="Find a step"
          role="combobox"
          aria-expanded
          aria-controls={listId}
          aria-activedescendant={
            current ? `${listId}-${current.type}` : undefined
          }
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => {
            setQuery(event.target.value)
            setActive(0)
          }}
        />
      </label>
      <div
        className="step-picker-list nowheel"
        id={listId}
        role="listbox"
        aria-label="Steps"
        ref={listRef}
      >
        {matches
          ? matches.map(row)
          : STEP_GROUPS.map((group) => (
              <div
                key={group.id}
                className="step-picker-group"
                role="group"
                aria-label={group.label}
              >
                <p>{group.label}</p>
                {group.steps.map(row)}
              </div>
            ))}
        {matches?.length === 0 ? (
          <p className="step-picker-empty">
            No step by that name. Try “reply”, “choice” or “team”.
          </p>
        ) : null}
      </div>
    </Pop>
  )
}

export default StepPicker
