import {
  createId,
  createWorkflowEdge,
  stepsOf,
  withSteps,
  wrapStepInBlock,
  type WorkflowEdge,
  type WorkflowNode,
} from "./graph"
import {
  isTerminalStepType,
  stepPorts,
  type BlockNodeData,
  type BlockStep,
} from "./types"

export type Graph = { nodes: WorkflowNode[]; edges: WorkflowEdge[] }

/**
 * Edits to a workflow that move steps between cards and keep the wires true.
 *
 * Every one takes a graph and returns the next, or null when the edit is not
 * allowed, so the canvas can ask "would this work?" while a step is still in
 * the air and light up only the places it can actually land.
 */

/** A branching step ends its block: nothing below it could ever run. */
const isRunnable = (steps: BlockStep[]) =>
  steps.slice(0, -1).every((step) => !isTerminalStepType(step.type))

const branches = (step: BlockStep | undefined) =>
  Boolean(step && stepPorts(step).length > 0)

const spliceSteps = (steps: BlockStep[], added: BlockStep[], index: number) => [
  ...steps.slice(0, index),
  ...added,
  ...steps.slice(index),
]

const dedupeWires = (edges: WorkflowEdge[]) => {
  const seen = new Set<string>()

  return edges.filter((edge) => {
    const key = `${edge.source}|${edge.sourceHandle ?? ""}`

    if (edge.source === edge.target || seen.has(key)) {
      return false
    }

    seen.add(key)
    return true
  })
}

const replaceCard = (graph: Graph, card: WorkflowNode): Graph => ({
  ...graph,
  nodes: graph.nodes.map((node) => (node.id === card.id ? card : node)),
})

/** Drops wires that leave a card through an exit it no longer has. */
const dropDeadExits = (graph: Graph, nodeId: string): Graph => {
  const node = graph.nodes.find((entry) => entry.id === nodeId)

  if (!node || node.type !== "block") {
    return graph
  }

  const steps = stepsOf(node)
  const exits = new Set(
    steps.length > 0
      ? stepPorts(steps[steps.length - 1]!).map((port) => port.id)
      : []
  )

  return {
    ...graph,
    edges: graph.edges.filter(
      (edge) =>
        edge.source !== nodeId ||
        (exits.size > 0
          ? Boolean(edge.sourceHandle && exits.has(edge.sourceHandle))
          : !edge.sourceHandle)
    ),
  }
}

/** Whether these steps could sit at this place in the card's stack. */
export const canInsertSteps = (
  node: WorkflowNode | undefined,
  added: BlockStep[],
  index: number
) =>
  Boolean(
    node &&
    node.type !== "start" &&
    isRunnable(spliceSteps(stepsOf(node), added, index))
  )

/** The place nearest `index` where these steps fit, or null if none does. */
export const nearestSlot = (
  node: WorkflowNode | undefined,
  added: BlockStep[],
  index: number
): number | null => {
  if (!node || node.type === "start") {
    return null
  }

  const count = stepsOf(node).length

  for (let reach = 0; reach <= count; reach += 1) {
    for (const candidate of [index - reach, index + reach]) {
      if (
        candidate >= 0 &&
        candidate <= count &&
        canInsertSteps(node, added, candidate)
      ) {
        return candidate
      }
    }
  }

  return null
}

/** Puts new steps into a card. */
export const insertSteps = (
  graph: Graph,
  nodeId: string,
  added: BlockStep[],
  index: number
): Graph | null => {
  const node = graph.nodes.find((entry) => entry.id === nodeId)

  if (!node || !canInsertSteps(node, added, index)) {
    return null
  }

  const next = withSteps(node, spliceSteps(stepsOf(node), added, index))

  return dropDeadExits(
    {
      ...graph,
      nodes: graph.nodes.map((entry) => (entry.id === nodeId ? next : entry)),
    },
    nodeId
  )
}

/**
 * Stacks a whole card into another. Placed last, it brings its own exits with
 * it; placed above other steps, the stack still leaves the way it did before.
 */
export const mergeCards = (
  graph: Graph,
  targetId: string,
  draggedId: string,
  index?: number
): Graph | null => {
  const target = graph.nodes.find((entry) => entry.id === targetId)
  const dragged = graph.nodes.find((entry) => entry.id === draggedId)

  if (!target || !dragged || target === dragged || dragged.type === "start") {
    return null
  }

  const targetSteps = stepsOf(target)
  const added = stepsOf(dragged)
  const at = index ?? targetSteps.length

  if (!canInsertSteps(target, added, at)) {
    return null
  }

  const goesLast = at === targetSteps.length
  const draggedLeads = graph.edges.some(
    (edge) => edge.source === draggedId && edge.target !== targetId
  )
  const next = withSteps(target, spliceSteps(targetSteps, added, at))
  const edges = graph.edges
    .filter((edge) => {
      const joinsThem =
        (edge.source === targetId && edge.target === draggedId) ||
        (edge.source === draggedId && edge.target === targetId)

      if (joinsThem) return false
      if (goesLast) return edge.source !== targetId || !draggedLeads
      return edge.source !== draggedId
    })
    .map((edge) => ({
      ...edge,
      source: edge.source === draggedId ? targetId : edge.source,
      target: edge.target === draggedId ? targetId : edge.target,
    }))

  return dropDeadExits(
    {
      nodes: graph.nodes
        .filter((entry) => entry.id !== draggedId)
        .map((entry) => (entry.id === targetId ? next : entry)),
      edges: dedupeWires(edges),
    },
    targetId
  )
}

/** Moves one step to another place in its own card or in a different one. */
export const moveStep = (
  graph: Graph,
  from: { nodeId: string; stepId: string },
  to: { nodeId: string; index: number }
): Graph | null => {
  const source = graph.nodes.find((entry) => entry.id === from.nodeId)
  const step = source && stepsOf(source).find((s) => s.id === from.stepId)

  if (!source || !step) {
    return null
  }

  const steps = stepsOf(source)
  const position = steps.indexOf(step)
  const remaining = steps.filter((entry) => entry !== step)

  if (from.nodeId === to.nodeId) {
    const index = to.index > position ? to.index - 1 : to.index
    const next = spliceSteps(remaining, [step], index)

    if (!isRunnable(next)) {
      return null
    }

    return dropDeadExits(
      {
        ...graph,
        nodes: graph.nodes.map((entry) =>
          entry.id === source.id ? withSteps(source, next) : entry
        ),
      },
      source.id
    )
  }

  const target = graph.nodes.find((entry) => entry.id === to.nodeId)

  if (!target || !canInsertSteps(target, [step], to.index)) {
    return null
  }

  const goesLast = to.index === stepsOf(target).length
  // A branching step owns the wires leaving its branches; they follow it.
  const bringsExits = branches(step) && position === steps.length - 1
  const edges = graph.edges
    .filter((edge) => !(goesLast && bringsExits && edge.source === target.id))
    .map((edge) =>
      goesLast && bringsExits && edge.source === source.id
        ? { ...edge, source: target.id }
        : edge
    )
  const nodes = graph.nodes
    .filter((entry) => entry.id !== source.id || remaining.length > 0)
    .map((entry) => {
      if (entry.id === source.id) return withSteps(source, remaining)
      if (entry.id === target.id) {
        return withSteps(target, spliceSteps(stepsOf(target), [step], to.index))
      }
      return entry
    })
  const alive = new Set(nodes.map((entry) => entry.id))

  return dropDeadExits(
    dropDeadExits(
      {
        nodes,
        edges: dedupeWires(
          edges.filter(
            (edge) => alive.has(edge.source) && alive.has(edge.target)
          )
        ),
      },
      source.id
    ),
    target.id
  )
}

/**
 * Pulls a step out into a card of its own. The last step of a block owns the
 * block's exits, so they travel with it and the block now leads to it.
 */
export const extractStep = (
  graph: Graph,
  from: { nodeId: string; stepId: string },
  card: { id: string; position: { x: number; y: number } }
): Graph | null => {
  const source = graph.nodes.find((entry) => entry.id === from.nodeId)
  const steps = source ? stepsOf(source) : []
  const step = steps.find((entry) => entry.id === from.stepId)

  if (!source || !step || steps.length < 2) {
    return null
  }

  const wasLast = steps[steps.length - 1] === step

  return dropDeadExits(
    {
      nodes: [
        ...graph.nodes.map((entry) =>
          entry.id === source.id
            ? withSteps(
                source,
                steps.filter((entry) => entry !== step)
              )
            : entry
        ),
        wrapStepInBlock(step, card),
      ],
      edges: wasLast
        ? [
            ...graph.edges.map((edge) =>
              edge.source === source.id ? { ...edge, source: card.id } : edge
            ),
            createWorkflowEdge({ source: source.id, target: card.id }),
          ]
        : graph.edges,
    },
    source.id
  )
}

/** The exit an unwired card would carry on through, or null if it has none. */
const throughExit = (node: WorkflowNode) => {
  const steps = stepsOf(node)
  const last = steps[steps.length - 1]

  if (last?.type === "end" || last?.type === "callForward") {
    return null
  }

  return { handle: last ? (stepPorts(last)[0]?.id ?? null) : null }
}

/**
 * Puts a card in the middle of a wire: what led to the next card now leads to
 * this one, and this one leads on. A step that ends the conversation has
 * nowhere to lead on to, so the wire simply stops there.
 */
export const insertIntoWire = (
  graph: Graph,
  edgeId: string,
  nodeId: string
): Graph | null => {
  const wire = graph.edges.find((edge) => edge.id === edgeId)
  const node = graph.nodes.find((entry) => entry.id === nodeId)

  if (
    !wire ||
    !node ||
    node.type === "start" ||
    wire.source === nodeId ||
    wire.target === nodeId
  ) {
    return null
  }

  const exit = throughExit(node)

  return {
    ...graph,
    edges: graph.edges.flatMap((edge) =>
      edge.id === edgeId
        ? [
            { ...edge, target: nodeId, targetHandle: null },
            ...(exit
              ? [
                  createWorkflowEdge(
                    {
                      source: nodeId,
                      sourceHandle: exit.handle,
                      target: wire.target,
                    },
                    { color: wire.data?.color }
                  ),
                ]
              : []),
          ]
        : [edge]
    ),
  }
}

/** Connects two cards. An exit leads to one place, so it replaces the old wire. */
export const connectCards = (
  graph: Graph,
  wire: { source: string; sourceHandle?: string | null; target: string }
): Graph | null => {
  const target = graph.nodes.find((entry) => entry.id === wire.target)

  if (!target || target.type === "start" || wire.source === wire.target) {
    return null
  }

  const handle = wire.sourceHandle ?? null
  const existing = graph.edges.find(
    (edge) =>
      edge.source === wire.source && (edge.sourceHandle ?? null) === handle
  )

  if (existing?.target === wire.target) {
    return null
  }

  return {
    ...graph,
    edges: [
      ...graph.edges.filter((edge) => edge !== existing),
      createWorkflowEdge(
        { source: wire.source, sourceHandle: handle, target: wire.target },
        existing?.data
      ),
    ],
  }
}

/**
 * Removes cards. When exactly one card goes and it led to exactly one place,
 * whatever led to it now leads there, so taking a step out of the middle of a
 * flow does not leave it in two halves.
 */
export const removeCards = (graph: Graph, ids: string[]): Graph => {
  const gone = new Set(ids)
  const exits = graph.edges.filter((edge) => gone.has(edge.source))
  const next =
    ids.length === 1 && exits.length === 1 && !gone.has(exits[0]!.target)
      ? exits[0]!.target
      : null

  return {
    nodes: graph.nodes.filter((node) => !gone.has(node.id)),
    edges: dedupeWires(
      graph.edges.flatMap((edge) => {
        if (gone.has(edge.source)) return []
        if (!gone.has(edge.target)) return [edge]
        return next && next !== edge.source
          ? [{ ...edge, target: next, targetHandle: null }]
          : []
      })
    ),
  }
}

/** Every card the flow reaches from this one, not counting loops back to it. */
export const downstreamOf = (graph: Graph, nodeId: string) => {
  const reached = new Set<string>()
  const queue = [nodeId]

  while (queue.length > 0) {
    const id = queue.pop()!

    for (const edge of graph.edges) {
      if (edge.source === id && !reached.has(edge.target)) {
        reached.add(edge.target)
        queue.push(edge.target)
      }
    }
  }

  reached.delete(nodeId)
  return reached
}

/** Takes one step out of a card. The card goes too when it was the only one. */
export const removeStep = (
  graph: Graph,
  from: { nodeId: string; stepId: string }
): Graph | null => {
  const node = graph.nodes.find((entry) => entry.id === from.nodeId)
  const steps = node ? stepsOf(node) : []
  const kept = steps.filter((step) => step.id !== from.stepId)

  if (!node || kept.length === steps.length) {
    return null
  }

  return kept.length === 0
    ? removeCards(graph, [node.id])
    : dropDeadExits(replaceCard(graph, withSteps(node, kept)), node.id)
}

/** Puts a card's steps in this order, unless that would strand one of them. */
export const reorderSteps = (
  graph: Graph,
  nodeId: string,
  order: string[]
): Graph | null => {
  const node = graph.nodes.find((entry) => entry.id === nodeId)
  const steps = node ? stepsOf(node) : []
  const next = order
    .map((id) => steps.find((step) => step.id === id))
    .filter((step) => step !== undefined)

  return node && next.length === steps.length && isRunnable(next)
    ? dropDeadExits(replaceCard(graph, withSteps(node, next)), node.id)
    : null
}

/**
 * Copies cards and the wires between them. Ports keep their ids, which only
 * have to be unique within a card, so the copied wires still fit.
 */
export const copyCards = (graph: Graph, ids: string[]): Graph => {
  const newIds = new Map(
    graph.nodes
      .filter((node) => ids.includes(node.id) && node.type !== "start")
      .map((node) => [node.id, createId(node.type ?? "node")])
  )

  return {
    nodes: graph.nodes.flatMap((node) => {
      const id = newIds.get(node.id)

      if (!id) return []

      const data = JSON.parse(JSON.stringify(node.data)) as BlockNodeData

      return [
        {
          id,
          type: node.type,
          position: { ...node.position },
          deletable: true,
          data: data.steps
            ? {
                ...data,
                steps: data.steps.map((step) => ({
                  ...step,
                  id: createId("step"),
                })),
              }
            : data,
        } as WorkflowNode,
      ]
    }),
    edges: graph.edges.flatMap((edge) => {
      const source = newIds.get(edge.source)
      const target = newIds.get(edge.target)

      return source && target
        ? [
            createWorkflowEdge(
              { source, target, sourceHandle: edge.sourceHandle },
              edge.data
            ),
          ]
        : []
    }),
  }
}

const COLUMN_GAP = 104
/** A card this close to level with the exit that leads to it becomes level. */
const LEVEL_WITHIN = 48

/**
 * Settles a card that has just been put into a wire. It keeps clear of the
 * exit that leads to it, falls level with that exit if it was nearly level
 * already, and what follows it moves right to give it space of its own.
 */
export const makeRoom = (
  graph: Graph,
  cardId: string,
  cardWidth: number,
  /** Where the wire into the card starts, and how far down the card it ends. */
  lead?: { x: number; y: number; entryY: number } | null
): Graph => {
  const dropped = graph.nodes.find((node) => node.id === cardId)

  if (!dropped) {
    return graph
  }

  const { x, y } = dropped.position
  // A wire that runs backwards is a loop, and a loop is left as it was drawn.
  const isAhead = lead && x + cardWidth / 2 > lead.x
  const at = isAhead
    ? {
        x: Math.round(Math.max(x, lead.x + COLUMN_GAP)),
        y:
          Math.abs(lead.y - (y + lead.entryY)) <= LEVEL_WITHIN
            ? Math.round(lead.y - lead.entryY)
            : y,
      }
    : { x, y }
  const following = downstreamOf(graph, cardId)
  const ahead = graph.nodes.filter(
    (node) => following.has(node.id) && node.position.x >= x - 1
  )
  const nearest = Math.min(...ahead.map((node) => node.position.x))
  const shift = Math.max(0, Math.round(at.x + cardWidth + COLUMN_GAP - nearest))

  if (at.x === x && at.y === y && (ahead.length === 0 || shift === 0)) {
    return graph
  }

  return {
    ...graph,
    nodes: graph.nodes.map((node) =>
      node === dropped
        ? { ...node, position: at }
        : ahead.includes(node)
          ? {
              ...node,
              position: { ...node.position, x: node.position.x + shift },
            }
          : node
    ),
  }
}

/** How many wires away from Start each wire is, in the order a run takes. */
export const wireDepths = (graph: Graph) => {
  const start = graph.nodes.find((node) => node.type === "start")
  const depths = new Map<string, number>()
  const seen = new Set<string>()
  let frontier = start ? [start.id] : []

  for (let depth = 0; frontier.length > 0; depth += 1) {
    const next: string[] = []

    for (const edge of graph.edges) {
      if (frontier.includes(edge.source) && !seen.has(edge.source)) {
        depths.set(edge.id, depth)
        next.push(edge.target)
      }
    }

    frontier.forEach((id) => seen.add(id))
    frontier = next.filter((id) => !seen.has(id))
  }

  return depths
}
