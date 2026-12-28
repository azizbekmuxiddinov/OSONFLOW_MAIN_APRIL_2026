"use client"

import { Fragment } from "react"
import { motion } from "framer-motion"

import { Hint } from "@workspace/ui/components/hint"

import {
  PALETTE_GROUPS,
  PALETTE_MODES,
  type PaletteMode,
  type StepOption,
} from "../../lib/step-catalog"
import { useStepDrag } from "../../lib/step-drag-context"
import type { BlockStep, NodeType } from "../../lib/types"
import Icon from "../../nodes/StepIcon"
import StepTile from "./step-tile"

/** The short list of steps down the side. Click one to add it, or drag it out. */
const StepLibrary = ({
  mode,
  onModeChange,
  onAdd,
  onSearch,
  makeStep,
}: {
  mode: PaletteMode
  onModeChange: (mode: PaletteMode) => void
  onAdd: (type: NodeType) => void
  onSearch: (button: HTMLElement) => void
  makeStep: (type: NodeType) => BlockStep
}) => {
  const startDrag = useStepDrag()

  const option = (step: StepOption) => (
    <Hint key={step.type} text={step.description} side="right">
      <button
        type="button"
        className="step-option"
        onPointerDown={(event) =>
          startDrag?.(event, () => ({ step: makeStep(step.type) }))
        }
        onClick={() => onAdd(step.type)}
      >
        <StepTile type={step.type} size="sm" />
        <span>{step.label}</span>
      </button>
    </Hint>
  )

  return (
    <aside className="step-library" aria-label="Step library">
      <button
        type="button"
        className="step-library-search"
        onClick={(event) => onSearch(event.currentTarget)}
      >
        <Icon name="search" size={15} />
        <span>Find a step</span>
        <kbd>/</kbd>
      </button>
      <div
        className="step-library-modes"
        role="radiogroup"
        aria-label="Kind of step"
      >
        {PALETTE_MODES.map((entry) => (
          <button
            key={entry.mode}
            type="button"
            role="radio"
            aria-checked={mode === entry.mode}
            onClick={() => onModeChange(entry.mode)}
          >
            {mode === entry.mode ? (
              <motion.span
                layoutId="step-library-mode"
                className="step-library-mode-pill"
                transition={{ type: "spring", bounce: 0.15, duration: 0.35 }}
              />
            ) : null}
            <span>{entry.label}</span>
          </button>
        ))}
      </div>
      {PALETTE_MODES.find((entry) => entry.mode === mode)?.steps.map(option)}
      {PALETTE_GROUPS.map((group) => (
        <Fragment key={group.id}>
          <p className="step-group-heading">{group.label}</p>
          {group.steps.map(option)}
        </Fragment>
      ))}
    </aside>
  )
}

export default StepLibrary
