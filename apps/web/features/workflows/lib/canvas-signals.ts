import { createContext, useContext, useSyncExternalStore } from "react"

import type { Guide } from "./alignment"

/**
 * What the canvas is hinting at right now: where a dragged step would land,
 * which card a wire is about to reach, which guide lines are showing.
 *
 * All of it changes many times a second while something is being dragged and
 * none of it is part of the workflow, so it lives outside React state. A card
 * or a wire subscribes to the one hint about itself; the builder, which is a
 * very large component, never re-renders for any of it.
 */
export type CanvasHints = {
  /** The gap held open inside a block for the step being dragged. */
  slot: { nodeId: string; index: number; height: number } | null
  /** The wire a dragged step would be inserted into. */
  wireId: string | null
  /** The card a wire being drawn would connect to. */
  connectNodeId: string | null
  /** The step lifted out of its block by the current drag. */
  liftedStepId: string | null
  /** A card asked, from a menu, to open its own rename field. */
  renameNodeId: string | null
  /** The card a menu is open for. */
  menuNodeId: string | null
  guides: Guide[]
  /** Light travelling down wires: each wire's delay in milliseconds. */
  pulse: { key: number; delays: Map<string, number> } | null
}

const EMPTY_HINTS: CanvasHints = {
  slot: null,
  wireId: null,
  connectNodeId: null,
  liftedStepId: null,
  renameNodeId: null,
  menuNodeId: null,
  guides: [],
  pulse: null,
}

const sameHint = (a: unknown, b: unknown) =>
  Object.is(a, b) || JSON.stringify(a) === JSON.stringify(b)

export class CanvasSignals {
  private hints = EMPTY_HINTS
  private listeners = new Set<() => void>()

  get = () => this.hints

  set = (patch: Partial<CanvasHints>) => {
    const changed = (Object.keys(patch) as Array<keyof CanvasHints>).some(
      (key) =>
        key === "pulse"
          ? patch.pulse !== this.hints.pulse
          : !sameHint(patch[key], this.hints[key])
    )

    if (!changed) {
      return
    }

    this.hints = { ...this.hints, ...patch }
    this.listeners.forEach((listener) => listener())
  }

  /** Ends whatever drag was in progress. */
  clearDrag = () =>
    this.set({
      slot: null,
      wireId: null,
      connectNodeId: null,
      liftedStepId: null,
      guides: [],
    })

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
}

export const CanvasSignalsContext = createContext<CanvasSignals>(
  new CanvasSignals()
)

/** Reads one hint. The selector must return a stored value, not a new one. */
export const useCanvasSignal = <T>(selector: (hints: CanvasHints) => T): T => {
  const signals = useContext(CanvasSignalsContext)
  const read = () => selector(signals.get())

  return useSyncExternalStore(signals.subscribe, read, read)
}

/* --- arrivals ----------------------------------------------------------
   A card or a wire animates in only when somebody just made it, never when a
   workflow opens. Whoever creates one stamps its id here, and it checks the
   stamp as it mounts. */

/**
 * How something arrived. A card added from a menu appears; one put down by
 * hand is already at full size, so it only settles.
 */
export type Arrival = "appear" | "land"

const ARRIVAL_WINDOW_MS = 700
const arrivals = new Map<string, Arrival>()

export const markArrival = (id: string, how: Arrival = "appear") => {
  arrivals.set(id, how)
  window.setTimeout(() => arrivals.delete(id), ARRIVAL_WINDOW_MS)
}

export const arrivalOf = (id: string) => arrivals.get(id)

export const isArriving = (id: string) => arrivals.has(id)
