import { getSmoothStepPath, Position } from "reactflow"

/* Wires are drawn as right angles with a small fillet rather than as curves:
   at canvas density a bundle of orthogonal lines stays readable where a bundle
   of beziers turns into a knot. */
const CORNER_RADIUS = 14
/** Distance between two wires that turn side by side. */
const LANE_GAP = 14
/** Straight run a wire always keeps where it leaves and where it arrives. */
const MIN_RUN = 22
/** Below this drop a right angle is only a kink, so the wire bends softly. */
const SOFT_BEND = 30

export type WireLane = { index: number; count: number }

/**
 * Wires leaving one card used to turn at the same x and run on top of each
 * other. Each exit gets its own lane instead, ordered so they never cross: of
 * the wires going up, the top one turns first; of those going down, the last.
 */
const laneOffset = (lane: WireLane | undefined, drop: number, room: number) => {
  if (!lane || lane.count < 2) {
    return 0
  }

  const gap = Math.min(LANE_GAP, room / (lane.count - 1))
  const centred = (lane.index - (lane.count - 1) / 2) * gap

  return drop < 0 ? centred : -centred
}

export const wirePath = ({
  sourceX,
  sourceY,
  targetX,
  targetY,
  leavesRight,
  lane,
}: {
  sourceX: number
  sourceY: number
  targetX: number
  targetY: number
  leavesRight: boolean
  lane?: WireLane
}): { path: string; labelX: number; labelY: number } => {
  const reach = leavesRight ? targetX - sourceX : sourceX - targetX
  const drop = targetY - sourceY
  const middle = (sourceX + targetX) / 2

  if (reach > 0 && Math.abs(drop) < 1) {
    return {
      path: `M ${sourceX},${sourceY} L ${targetX},${targetY}`,
      labelX: middle,
      labelY: targetY,
    }
  }

  if (reach > MIN_RUN && Math.abs(drop) <= SOFT_BEND) {
    return {
      path: `M ${sourceX},${sourceY} C ${middle},${sourceY} ${middle},${targetY} ${targetX},${targetY}`,
      labelX: middle,
      labelY: (sourceY + targetY) / 2,
    }
  }

  const room = Math.max(0, reach - MIN_RUN * 2)
  const turn = middle + laneOffset(lane, drop, room) * (leavesRight ? 1 : -1)
  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition: leavesRight ? Position.Right : Position.Left,
    targetX,
    targetY,
    targetPosition: leavesRight ? Position.Left : Position.Right,
    borderRadius: CORNER_RADIUS,
    ...(room > 0 ? { centerX: turn } : null),
  })

  return { path, labelX, labelY }
}
