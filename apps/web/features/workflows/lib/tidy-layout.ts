import type { Rect } from "./alignment"

type TidyNode = Rect & {
  id: string
  /** Where an arriving wire meets the card, measured from its top. */
  entryY: number
}

type TidyEdge = {
  source: string
  target: string
  /** Where the wire leaves the source card, measured from its top. */
  exitY: number
}

const COLUMN_GAP = 128
const ROW_GAP = 44
const LOOSE_GAP = 96

/**
 * Places a column of cards as close as possible to where each wants to be
 * without letting any two touch. This is isotonic regression: neighbours that
 * would collide are pooled and share their average, so a crowd spreads evenly
 * around its centre instead of being pushed downwards from the first card.
 */
const settleColumn = (wanted: number[], heights: number[]) => {
  const offsets: number[] = []
  let running = 0

  for (const height of heights) {
    offsets.push(running)
    running += height + ROW_GAP
  }

  const pools: Array<{ sum: number; count: number }> = []

  wanted.forEach((y, index) => {
    pools.push({ sum: y - offsets[index]!, count: 1 })

    while (pools.length > 1) {
      const last = pools[pools.length - 1]!
      const before = pools[pools.length - 2]!

      if (before.sum / before.count <= last.sum / last.count) {
        break
      }

      pools.pop()
      before.sum += last.sum
      before.count += last.count
    }
  })

  return pools
    .flatMap((pool) =>
      Array.from({ length: pool.count }, () => pool.sum / pool.count)
    )
    .map((y, index) => y + offsets[index]!)
}

/**
 * Lays a workflow out left to right, in reading order.
 *
 * Each card goes one column past the furthest card that leads to it, and lines
 * up with the exit that leads there, so the main path runs in level lines.
 * Wires that loop back are ignored when choosing columns. Cards nothing is
 * connected to are set out in a row underneath, where they are easy to find.
 */
export const tidyLayout = (
  nodes: TidyNode[],
  edges: TidyEdge[],
  rootId?: string
): Map<string, { x: number; y: number }> => {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const wires = edges.filter(
    (edge) =>
      edge.source !== edge.target &&
      byId.has(edge.source) &&
      byId.has(edge.target)
  )
  const outgoing = new Map<string, TidyEdge[]>()
  const connected = new Set<string>()

  for (const wire of wires) {
    outgoing.set(wire.source, [...(outgoing.get(wire.source) ?? []), wire])
    connected.add(wire.source)
    connected.add(wire.target)
  }

  outgoing.forEach((list) => list.sort((a, b) => a.exitY - b.exitY))

  const hasIncoming = new Set(wires.map((wire) => wire.target))
  const roots = nodes
    .filter((node) => connected.has(node.id) && !hasIncoming.has(node.id))
    .sort((a, b) =>
      a.id === rootId ? -1 : b.id === rootId ? 1 : a.y - b.y || a.x - b.x
    )

  // Depth-first, so a wire back to a card still being visited is a loop.
  const forward: TidyEdge[] = []
  const state = new Map<string, "open" | "done">()
  const finished: string[] = []

  const visit = (id: string) => {
    state.set(id, "open")

    for (const wire of outgoing.get(id) ?? []) {
      const seen = state.get(wire.target)

      if (seen === "open") continue
      forward.push(wire)
      if (!seen) visit(wire.target)
    }

    state.set(id, "done")
    finished.push(id)
  }

  for (const node of [...roots, ...nodes]) {
    if (connected.has(node.id) && !state.has(node.id)) {
      visit(node.id)
    }
  }

  const column = new Map<string, number>()

  for (const id of finished.reverse()) {
    const here = column.get(id) ?? 0
    column.set(id, here)

    for (const wire of forward) {
      if (wire.source === id) {
        column.set(
          wire.target,
          Math.max(column.get(wire.target) ?? 0, here + 1)
        )
      }
    }
  }

  const columns: string[][] = []

  for (const id of finished) {
    const index = column.get(id) ?? 0
    columns[index] = [...(columns[index] ?? []), id]
  }

  const anchor = byId.get(rootId ?? "") ?? nodes[0]
  const placed = new Map<string, { x: number; y: number }>()
  let x = anchor?.x ?? 0

  for (const ids of columns) {
    if (!ids?.length) continue

    const wanted = ids
      .map((id) => {
        const node = byId.get(id)!
        const arrivals = forward.filter(
          (wire) => wire.target === id && placed.has(wire.source)
        )
        const y = arrivals.length
          ? arrivals.reduce(
              (sum, wire) =>
                sum + placed.get(wire.source)!.y + wire.exitY - node.entryY,
              0
            ) / arrivals.length
          : node.y

        return { node, y }
      })
      .sort((a, b) => a.y - b.y)

    const settled = settleColumn(
      wanted.map((entry) => entry.y),
      wanted.map((entry) => entry.node.height)
    )

    wanted.forEach(({ node }, index) =>
      placed.set(node.id, { x, y: settled[index]! })
    )
    x += Math.max(...wanted.map(({ node }) => node.width)) + COLUMN_GAP
  }

  // The start card is the one fixed point, so the flow never drifts away.
  const drift =
    anchor && placed.has(anchor.id) ? anchor.y - placed.get(anchor.id)!.y : 0

  placed.forEach((position, id) =>
    placed.set(id, {
      x: Math.round(position.x),
      y: Math.round(position.y + drift),
    })
  )

  const loose = nodes.filter((node) => !connected.has(node.id))
  const floor = Math.max(
    ...Array.from(
      placed,
      ([id, position]) => position.y + byId.get(id)!.height
    ),
    anchor && !connected.has(anchor.id) ? anchor.y - LOOSE_GAP : -Infinity
  )
  let looseX = anchor?.x ?? 0

  for (const node of loose.sort((a, b) => a.x - b.x)) {
    placed.set(node.id, {
      x: looseX,
      y: Number.isFinite(floor) ? Math.round(floor + LOOSE_GAP) : node.y,
    })
    looseX += node.width + ROW_GAP
  }

  return placed
}
