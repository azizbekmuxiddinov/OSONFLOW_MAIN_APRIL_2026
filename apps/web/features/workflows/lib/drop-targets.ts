import type { BlockStep } from "./types"
import { stepsOf, type WorkflowNode } from "./graph"
import { moveStep, nearestSlot } from "./graph-edits"

export type Point = { x: number; y: number }

/** Panels and menus floating over the canvas. Nothing lands through them. */
const CHROME_SELECTOR = [
  ".step-library",
  ".top-bar",
  ".flow-title",
  ".bottom-tools",
  ".canvas-navigation-panel",
  ".node-action-menu",
  ".step-picker",
  ".inspector-sheet",
  ".side-drawer",
  ".run-dock",
  ".validation-panel",
  ".multi-select-bar",
].join(", ")

export const isOverChrome = (point: Point) =>
  Boolean(document.elementFromPoint(point.x, point.y)?.closest(CHROME_SELECTOR))

/** The topmost card under a point, looking through the ones being dragged. */
export const cardUnder = (
  point: Point,
  ignore: ReadonlySet<string> = new Set()
): { id: string; element: HTMLElement } | null => {
  for (const element of document.elementsFromPoint(point.x, point.y)) {
    const card = element.closest<HTMLElement>(".react-flow__node")
    const id = card?.dataset.id

    if (card && id && !ignore.has(id)) {
      return { id, element: card }
    }
  }

  return null
}

/** The wire under a point, if any. */
export const wireUnder = (point: Point): string | null => {
  for (const element of document.elementsFromPoint(point.x, point.y)) {
    const wire = element.closest<SVGElement>(".react-flow__edge")
    const id = wire?.dataset.testid?.replace(/^rf__edge-/, "")

    if (id) {
      return id
    }
  }

  return null
}

/**
 * Where in a card's stack a step held at this height would go. Steps are
 * measured where they would be with no gap open: the gap pushes them down, so
 * counting it would leave the stack stuck at the first place it opened, or
 * flickering between two.
 */
const slotIndexAt = (card: HTMLElement, y: number) => {
  let opened = 0
  let index = 0

  for (const part of card.querySelectorAll<HTMLElement>(
    ".block-slot, .block-step"
  )) {
    const box = part.getBoundingClientRect()

    if (part.classList.contains("block-slot")) {
      opened += box.height
    } else if (box.top - opened + box.height / 2 < y) {
      index += 1
    }
  }

  return index
}

/**
 * What a held step would do at this point: go into a card's stack, fall back
 * where it came from, or nothing because the card under it cannot take it.
 */
export type SlotHit =
  | { kind: "slot"; nodeId: string; index: number }
  | { kind: "home" }
  | { kind: "blocked" }

export const slotUnder = (
  point: Point,
  nodes: WorkflowNode[],
  steps: BlockStep[],
  {
    ignore,
    lifted,
  }: {
    ignore?: ReadonlySet<string>
    /** The step in the hand, when it came out of one of these cards. */
    lifted?: { nodeId: string; stepId: string }
  } = {}
): SlotHit | null => {
  const card = cardUnder(point, ignore)
  const node = card && nodes.find((entry) => entry.id === card.id)

  if (!card || !node) {
    return null
  }

  const at = slotIndexAt(card.element, point.y)

  if (lifted?.nodeId === node.id) {
    const position = stepsOf(node).findIndex(
      (step) => step.id === lifted.stepId
    )
    const moved = moveStep({ nodes: [node], edges: [] }, lifted, {
      nodeId: node.id,
      index: at,
    })

    // Either side of where it already sits is where it already sits.
    return moved && at !== position && at !== position + 1
      ? { kind: "slot", nodeId: node.id, index: at }
      : { kind: "home" }
  }

  const index = nearestSlot(node, steps, at)

  return index === null
    ? { kind: "blocked" }
    : { kind: "slot", nodeId: node.id, index }
}
