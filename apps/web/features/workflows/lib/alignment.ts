export type Rect = { x: number; y: number; width: number; height: number }

/** A line drawn while dragging. `x` guides are vertical, `y` horizontal. */
export type Guide = {
  axis: "x" | "y"
  at: number
  from: number
  to: number
}

/** A vertical move that would leave one of the card's wires perfectly level. */
export type WireLevel = { dy: number; y: number; from: number; to: number }

type Anchor = "start" | "middle" | "end"

const ANCHORS: Anchor[] = ["start", "middle", "end"]

const anchorOf = (rect: Rect, axis: "x" | "y", anchor: Anchor) => {
  const origin = axis === "x" ? rect.x : rect.y
  const size = axis === "x" ? rect.width : rect.height

  if (anchor === "start") return origin
  return anchor === "middle" ? origin + size / 2 : origin + size
}

/** The smallest nudge that lines the moving card up with another, if close. */
const nearestDelta = (
  moving: Rect,
  others: Rect[],
  axis: "x" | "y",
  threshold: number
) => {
  let best: number | null = null

  for (const other of others) {
    for (const anchor of ANCHORS) {
      const delta =
        anchorOf(other, axis, anchor) - anchorOf(moving, axis, anchor)

      if (
        Math.abs(delta) <= threshold &&
        (best === null || Math.abs(delta) < Math.abs(best))
      ) {
        best = delta
      }
    }
  }

  return best
}

const guidesFor = (moved: Rect, others: Rect[], axis: "x" | "y"): Guide[] => {
  const cross = axis === "x" ? "y" : "x"
  const lines = new Map<number, Guide>()

  for (const other of others) {
    for (const anchor of ANCHORS) {
      const at = anchorOf(other, axis, anchor)

      if (Math.abs(at - anchorOf(moved, axis, anchor)) > 0.5) {
        continue
      }

      const key = Math.round(at)
      const current = lines.get(key)
      const from = Math.min(
        anchorOf(moved, cross, "start"),
        anchorOf(other, cross, "start"),
        current?.from ?? Infinity
      )
      const to = Math.max(
        anchorOf(moved, cross, "end"),
        anchorOf(other, cross, "end"),
        current?.to ?? -Infinity
      )

      lines.set(key, { axis, at, from, to })
    }
  }

  return Array.from(lines.values())
}

/**
 * Eases a dragged card into line with its neighbours.
 *
 * A level wire outranks a shared edge: two cards whose connection runs dead
 * straight look placed on purpose, while two cards whose tops agree but whose
 * wire still has a kink in it do not.
 */
export const alignRect = (
  moving: Rect,
  others: Rect[],
  threshold: number,
  wires: WireLevel[] = []
): { x: number; y: number; guides: Guide[] } => {
  const dx = nearestDelta(moving, others, "x", threshold) ?? 0
  const wire = wires
    .filter((level) => Math.abs(level.dy) <= threshold)
    .sort((a, b) => Math.abs(a.dy) - Math.abs(b.dy))[0]
  const dy = wire?.dy ?? nearestDelta(moving, others, "y", threshold) ?? 0
  const moved = { ...moving, x: moving.x + dx, y: moving.y + dy }

  return {
    x: moved.x,
    y: moved.y,
    guides: [
      ...guidesFor(moved, others, "x"),
      ...(wire
        ? [{ axis: "y" as const, at: wire.y, from: wire.from, to: wire.to }]
        : guidesFor(moved, others, "y")),
    ],
  }
}
