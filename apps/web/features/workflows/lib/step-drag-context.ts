import {
  createContext,
  useContext,
  type PointerEvent as ReactPointerEvent,
} from "react"

import type { Point } from "./drop-targets"
import type { BlockStep } from "./types"

/** What is in the hand: a new step from the library, or one from a block. */
export type HeldStep = {
  step: BlockStep
  /** Set when the step is being moved out of a block that already exists. */
  from?: { nodeId: string }
}

export type StepLanding =
  | { kind: "slot"; nodeId: string; index: number }
  | { kind: "wire"; edgeId: string; position: Point }
  | { kind: "canvas"; position: Point }

export type StartStepDrag = (
  event: ReactPointerEvent<HTMLElement>,
  held: () => HeldStep,
  options?: {
    /** Where on the card the pointer holds it. Defaults to its icon. */
    grab?: Point
    /** Where it goes back to if it is let go over nothing. */
    home?: DOMRect
  }
) => void

export const StepDragContext = createContext<StartStepDrag | null>(null)

/** Null where nothing can be dragged, such as a card in a run preview. */
export const useStepDrag = () => useContext(StepDragContext)
