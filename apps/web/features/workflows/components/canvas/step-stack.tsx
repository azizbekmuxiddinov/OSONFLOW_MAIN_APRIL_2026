"use client"

import { Reorder, useDragControls } from "framer-motion"

import { Hint } from "@workspace/ui/components/hint"

import type { BlockStep } from "../../lib/types"
import { stepLabel } from "../../nodes/nodeIcon"
import Icon from "../../nodes/StepIcon"
import StepTile from "./step-tile"

type StepStackProps = {
  steps: BlockStep[]
  activeId: string | undefined
  onSelect: (stepId: string) => void
  onReorder: (order: string[]) => void
  onPullOut: (stepId: string) => void
  onRemove: (stepId: string) => void
}

const StackRow = ({
  step,
  index,
  isActive,
  steps,
  onSelect,
  onReorder,
  onPullOut,
  onRemove,
}: Omit<StepStackProps, "activeId"> & {
  step: BlockStep
  index: number
  isActive: boolean
}) => {
  const controls = useDragControls()
  const name = step.data.customName?.trim() || stepLabel(step.type)

  const moveBy = (distance: number) => {
    const order = steps.map((entry) => entry.id)
    const to = index + distance

    if (to >= 0 && to < order.length) {
      order.splice(to, 0, ...order.splice(index, 1))
      onReorder(order)
    }
  }

  return (
    <Reorder.Item
      as="div"
      value={step.id}
      dragListener={false}
      dragControls={controls}
      className={`step-stack-row ${isActive ? "active" : ""}`}
      transition={{ type: "spring", bounce: 0.1, duration: 0.32 }}
      whileDrag={{ scale: 1.02, zIndex: 2 }}
    >
      <button
        type="button"
        className="step-stack-grip"
        aria-label="Drag to reorder, or use the arrow keys"
        onPointerDown={(event) => controls.start(event)}
        onKeyDown={(event) => {
          if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault()
            moveBy(event.key === "ArrowUp" ? -1 : 1)
          }
        }}
      >
        <Icon name="grip" size={14} />
      </button>
      <button
        type="button"
        className="step-stack-name"
        aria-current={isActive || undefined}
        onClick={() => onSelect(step.id)}
      >
        <StepTile type={step.type} size="sm" />
        <span>{name}</span>
      </button>
      <Hint text="Move out of block">
        <button
          type="button"
          className="step-stack-action"
          aria-label="Move out of block"
          onClick={() => onPullOut(step.id)}
        >
          <Icon name="pullOut" size={15} />
        </button>
      </Hint>
      <Hint text="Delete this step">
        <button
          type="button"
          className="step-stack-action"
          aria-label="Delete this step"
          onClick={() => onRemove(step.id)}
        >
          <Icon name="trash" size={15} />
        </button>
      </Hint>
    </Reorder.Item>
  )
}

/** The steps of a block, at the top of its panel: pick one, or rearrange them. */
const StepStack = ({
  steps,
  activeId,
  onReorder,
  ...actions
}: StepStackProps) => (
  <Reorder.Group
    as="section"
    axis="y"
    values={steps.map((step) => step.id)}
    onReorder={onReorder}
    className="step-stack"
    aria-label="Steps in this block"
  >
    {steps.map((step, index) => (
      <StackRow
        key={step.id}
        step={step}
        index={index}
        isActive={step.id === activeId}
        steps={steps}
        onReorder={onReorder}
        {...actions}
      />
    ))}
  </Reorder.Group>
)

export default StepStack
