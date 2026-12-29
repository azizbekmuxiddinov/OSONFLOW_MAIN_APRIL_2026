import { stepLabel } from "../nodes/nodeIcon"
import type { FlowDefinition } from "./flow-templates"
import { stepTone, type StepTone } from "./step-tone"
import { tidyLayout } from "./tidy-layout"
import { stepPorts, type BlockNodeData, type BlockStep } from "./types"
import { wirePath } from "./wire-path"

/**
 * What a flow measures before anybody has drawn it. The numbers follow
 * workflow-canvas.css closely enough for cards to line up when the flow is
 * opened, and the gallery draws its small pictures from the same ones.
 */
const CARD_WIDTH = 272
const START = { width: 128, height: 52 }
const PADDING = 4
const STEP_HEAD = 38
const LINE = 17
const PORT = 33
const PORTS_BELOW = 6
const CHARS_PER_LINE = 33
const MAX_LINES = 3
/** Where wires arrive, from the top of a card. */
const ENTRY_Y = 26

const textOf = (step: BlockStep) => {
  const data = step.data as Record<string, unknown>
  const pick = (key: string) => (typeof data[key] === "string" ? data[key] : "")

  switch (step.type) {
    case "message":
    case "products":
      return pick("text") || " "
    case "end":
      return pick("message") || " "
    case "callForward":
      return pick("description") || " "
    case "choice":
    case "buttons":
    case "split":
      return ""
    default:
      return " "
  }
}

const linesOf = (step: BlockStep) => {
  const written = Math.min(
    MAX_LINES,
    Math.ceil(textOf(step).length / CHARS_PER_LINE)
  )

  // These say what they will do on a line of its own, under the author's text.
  return step.type === "products"
    ? written + 1
    : step.type === "order"
      ? 3
      : written
}

export type DrawnStep = {
  id: string
  tone: StepTone
  label: string
  y: number
  height: number
  /** Lines of writing, each as a share of the full width. */
  lines: number[]
  exits: Array<{ id: string; y: number }>
}

const measure = (steps: BlockStep[]) => {
  let y = PADDING
  const drawn = steps.map((step, index): DrawnStep => {
    const lines = linesOf(step)
    const ports = index === steps.length - 1 ? stepPorts(step) : []
    const body = STEP_HEAD + lines * LINE
    const top = y
    const rest = textOf(step).length % CHARS_PER_LINE

    y += body + (ports.length > 0 ? ports.length * PORT + PORTS_BELOW : 0)

    return {
      id: step.id,
      tone: stepTone(step.type),
      label: stepLabel(step.type),
      y: top,
      height: y - top,
      lines: Array.from({ length: lines }, (_, line) =>
        line < lines - 1 ? 1 : Math.max(0.3, rest / CHARS_PER_LINE)
      ),
      exits:
        ports.length > 0
          ? ports.map((port, at) => ({
              id: port.id,
              y: top + body + at * PORT + PORT / 2,
            }))
          : [{ id: "", y: top + 26 }],
    }
  })

  return { drawn, height: y + PADDING }
}

const stepsIn = (node: FlowDefinition["nodes"][number]) =>
  node.type === "block" ? (node.data as BlockNodeData).steps : []

/** The same flow with every card in its place. */
export const arrangeFlow = (definition: FlowDefinition): FlowDefinition => {
  const measured = new Map(
    definition.nodes.map((node) => [node.id, measure(stepsIn(node))])
  )
  const places = tidyLayout(
    definition.nodes.map((node) => ({
      id: node.id,
      x: node.position.x,
      y: node.position.y,
      width: node.type === "start" ? START.width : CARD_WIDTH,
      height:
        node.type === "start" ? START.height : measured.get(node.id)!.height,
      entryY: ENTRY_Y,
    })),
    definition.edges.map((edge) => ({
      source: edge.source,
      target: edge.target,
      exitY:
        measured
          .get(edge.source)
          ?.drawn.at(-1)
          ?.exits.find((exit) => exit.id === (edge.sourceHandle ?? ""))?.y ??
        ENTRY_Y,
    })),
    "start"
  )

  return {
    ...definition,
    nodes: definition.nodes.map((node) => ({
      ...node,
      position: places.get(node.id) ?? node.position,
    })),
  }
}

/** Everything the small picture of a flow is made of, read from the flow. */
export const drawFlow = (definition: FlowDefinition) => {
  const cards = definition.nodes.map((node) => {
    const { drawn, height } = measure(stepsIn(node))
    const isStart = node.type === "start"

    return {
      id: node.id,
      isStart,
      ...node.position,
      width: isStart ? START.width : CARD_WIDTH,
      height: isStart ? START.height : height,
      steps: drawn,
    }
  })
  const byId = new Map(cards.map((card) => [card.id, card]))
  const wires = definition.edges.flatMap((edge) => {
    const source = byId.get(edge.source)
    const target = byId.get(edge.target)

    if (!source || !target) {
      return []
    }

    const siblings = definition.edges.filter(
      (entry) => entry.source === edge.source
    )
    const exitY =
      source.steps
        .at(-1)
        ?.exits.find((exit) => exit.id === (edge.sourceHandle ?? ""))?.y ??
      ENTRY_Y

    return [
      {
        id: edge.id,
        path: wirePath({
          sourceX: source.x + source.width,
          sourceY: source.y + exitY,
          targetX: target.x,
          targetY: target.y + ENTRY_Y,
          leavesRight: true,
          lane: { index: siblings.indexOf(edge), count: siblings.length },
        }).path,
      },
    ]
  })
  const left = Math.min(...cards.map((card) => card.x))
  const top = Math.min(...cards.map((card) => card.y))

  return {
    cards,
    wires,
    bounds: {
      left,
      top,
      width: Math.max(...cards.map((card) => card.x + card.width)) - left,
      height: Math.max(...cards.map((card) => card.y + card.height)) - top,
    },
  }
}
