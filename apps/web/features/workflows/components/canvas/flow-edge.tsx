"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react"
import {
  EdgeLabelRenderer,
  Position,
  useStore,
  type ConnectionLineComponentProps,
  type EdgeProps,
  type Node,
} from "reactflow"

import { isArriving, useCanvasSignal } from "../../lib/canvas-signals"
import {
  DEFAULT_EDGE_COLOR,
  EDGE_ACTIVE_COLOR,
  edgeColorOptions,
  resolveEdgeColor,
} from "../../lib/graph"
import type { WorkflowEdgeData } from "../../lib/types"
import { wirePath, type WireLane } from "../../lib/wire-path"
import Icon from "../../nodes/StepIcon"

/** Room for the arrowhead between the end of a wire and the card. */
const ARROW_GAP = 3
/** Matches --entry-y: where a wire meets a card, measured from its top. */
export const ENTRY_Y = 26

/** What a wire needs from the builder. Kept out of edge data, which is saved. */
export const WireContext = createContext<{
  lanes: Map<string, WireLane>
  onInsert: (edgeId: string, point: { x: number; y: number }) => void
}>({ lanes: new Map(), onInsert: () => {} })

const boundsOf = (node: Node | undefined) => {
  if (!node) {
    return null
  }

  const position = node.positionAbsolute ?? node.position
  const width = node.width ?? 272

  return {
    x: position.x,
    y: position.y,
    width,
    centerX: position.x + width / 2,
  }
}

/* An SVG marker cannot inherit the stroke of the path it terminates, so every
   colour a wire can take needs its own registered arrowhead. */
const arrowMarkerId = (hex: string) =>
  `wf-arrow-${hex.replace("#", "").toLowerCase()}`

const ARROW_HEAD_PATH =
  "M7.07138888,5.50174526 L2.43017246,7.82235347 C1.60067988,8.23709976 " +
  "0.592024983,7.90088146 0.177278692,7.07138888 C0.0606951226,6.83822174 " +
  "0,6.58111307 0,6.32042429 L0,1.67920787 C0,0.751806973 0.751806973,0 " +
  "1.67920787,0 C1.93989666,0 2.19700532,0.0606951226 2.43017246,0.177278692 " +
  "L7,3 C7.82949258,3.41474629 8.23709976,3.92128809 7.82235347,4.75078067 " +
  "C7.6598671,5.07575341 7.39636161,5.33925889 7.07138888,5.50174526 Z"

/** Registers one arrowhead per palette colour for the wires to point at. */
export const EdgeArrowDefs = ({ usedColors }: { usedColors: string[] }) => {
  // The line-colour slider can produce any hue, and a wire whose colour has
  // no marker simply loses its arrowhead, so the colours in use are included.
  const colors = Array.from(
    new Set([
      DEFAULT_EDGE_COLOR,
      EDGE_ACTIVE_COLOR,
      ...edgeColorOptions.map((option) => option.hex),
      ...usedColors,
    ])
  )

  return (
    <svg className="edge-arrow-defs" aria-hidden focusable="false">
      <defs>
        {colors.map((hex) => (
          <marker
            key={hex}
            id={arrowMarkerId(hex)}
            viewBox="0 0 20 20"
            refX="7"
            refY="4"
            markerUnits="userSpaceOnUse"
            markerWidth="22"
            markerHeight="22"
            orient="auto"
          >
            <path d={ARROW_HEAD_PATH} fill={hex} />
          </marker>
        ))}
      </defs>
    </svg>
  )
}

/** Keeps the wire's button up while the pointer crosses from wire to button. */
const HOVER_GRACE_MS = 160

const useStickyHover = () => {
  const [hovered, setHovered] = useState(false)
  const timer = useRef<number | null>(null)

  const cancel = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
  }

  useEffect(() => cancel, [])

  return {
    hovered,
    hover: {
      onPointerEnter: () => {
        cancel()
        setHovered(true)
      },
      onPointerLeave: () => {
        cancel()
        timer.current = window.setTimeout(
          () => setHovered(false),
          HOVER_GRACE_MS
        )
      },
    },
  }
}

const FlowEdge = ({
  id,
  source,
  target,
  sourceX,
  sourceY,
  targetX,
  targetY,
  interactionWidth = 24,
  data,
  selected,
}: EdgeProps<WorkflowEdgeData>) => {
  const { lanes, onInsert } = useContext(WireContext)
  const from = boundsOf(useStore((store) => store.nodeInternals.get(source)))
  const to = boundsOf(useStore((store) => store.nodeInternals.get(target)))
  /* Selecting a card lights up everything it is wired to, so the branch you
     are working on separates itself from the rest of the graph. */
  const touchesSelection = useStore(
    (store) =>
      (store.nodeInternals.get(source)?.selected ?? false) ||
      (store.nodeInternals.get(target)?.selected ?? false)
  )
  const isDropTarget = useCanvasSignal((hints) => hints.wireId === id)
  const pulse = useCanvasSignal((hints) => hints.pulse)
  const pulseDelay = pulse?.delays.get(id)
  const { hovered, hover } = useStickyHover()
  const [drawing, setDrawing] = useState(() => isArriving(id))

  const leavesRight = from && to ? from.centerX <= to.centerX : true
  const { path, labelX, labelY } = wirePath({
    sourceX: from ? (leavesRight ? from.x + from.width : from.x) : sourceX,
    sourceY,
    targetX: to
      ? leavesRight
        ? to.x - ARROW_GAP
        : to.x + to.width + ARROW_GAP
      : targetX,
    targetY,
    leavesRight,
    lane: lanes.get(id),
  })

  const color = resolveEdgeColor(data?.color)
  const active = selected || touchesSelection || isDropTarget
  const stroke = active || hovered ? EDGE_ACTIVE_COLOR : color

  return (
    <g
      className={`wire ${active ? "is-active" : ""} ${
        isDropTarget ? "is-drop-target" : ""
      } ${drawing ? "is-drawing" : ""}`}
      {...hover}
    >
      <path
        id={id}
        className="react-flow__edge-path"
        d={path}
        fill="none"
        pathLength={drawing ? 1 : undefined}
        style={{ stroke }}
        markerEnd={drawing ? undefined : `url(#${arrowMarkerId(stroke)})`}
        onAnimationEnd={() => setDrawing(false)}
      />
      {pulse && pulseDelay !== undefined ? (
        <path
          key={pulse.key}
          className="wire-light"
          d={path}
          fill="none"
          pathLength={100}
          style={{ animationDelay: `${pulseDelay}ms` }}
        />
      ) : null}
      <path
        className="react-flow__edge-interaction"
        d={path}
        fill="none"
        strokeOpacity={0}
        strokeWidth={interactionWidth}
      />
      {data?.label || hovered || isDropTarget ? (
        <EdgeLabelRenderer>
          <div
            className="wire-tools nodrag nopan"
            style={
              {
                "--edge-color": color,
                transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              } as CSSProperties
            }
          >
            {data?.label ? (
              <span className="edge-label">{data.label}</span>
            ) : null}
            {hovered || isDropTarget ? (
              <button
                type="button"
                className={`wire-insert ${isDropTarget ? "is-drop-target" : ""}`}
                title="Add a step here"
                aria-label="Add a step here"
                {...hover}
                onClick={(event) => {
                  event.stopPropagation()
                  onInsert(id, { x: event.clientX, y: event.clientY })
                }}
              >
                <Icon name="plus" size={14} />
              </button>
            ) : null}
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </g>
  )
}

export const flowEdgeTypes = { workflow: FlowEdge }

/**
 * The wire in your hand. Over a card it could join, its end leaves the pointer
 * and settles on the point where it would connect.
 */
export const FlowConnectionLine = ({
  fromX,
  fromY,
  fromPosition,
  toX,
  toY,
  fromNode,
}: ConnectionLineComponentProps) => {
  const reachedId = useCanvasSignal((hints) => hints.connectNodeId)
  const reached = boundsOf(
    useStore(
      useCallback(
        (store) => (reachedId ? store.nodeInternals.get(reachedId) : undefined),
        [reachedId]
      )
    )
  )
  const from = boundsOf(fromNode)
  const leavesRight = from
    ? (reached?.centerX ?? toX) >= from.centerX
    : fromPosition === Position.Right
  const endX = reached
    ? leavesRight
      ? reached.x - ARROW_GAP
      : reached.x + reached.width + ARROW_GAP
    : toX
  const endY = reached ? reached.y + ENTRY_Y : toY
  const { path } = wirePath({
    sourceX: from ? (leavesRight ? from.x + from.width : from.x) : fromX,
    sourceY: fromY,
    targetX: endX,
    targetY: endY,
    leavesRight,
  })

  return (
    <g className="wire-in-hand">
      <path
        className="react-flow__connection-path"
        d={path}
        fill="none"
        markerEnd={
          reached ? `url(#${arrowMarkerId(EDGE_ACTIVE_COLOR)})` : undefined
        }
      />
      {reached ? null : (
        <circle className="wire-end" cx={endX} cy={endY} r={5} />
      )}
    </g>
  )
}

/**
 * A wire that has been let go over empty canvas, held there while the step it
 * will lead to is being chosen. Drawn in flow coordinates, so it stays put if
 * the canvas moves underneath.
 */
export const PendingWire = ({
  from,
  to,
}: {
  from: { x: number; y: number }
  to: { x: number; y: number }
}) => {
  const { path } = wirePath({
    sourceX: from.x,
    sourceY: from.y,
    targetX: to.x,
    targetY: to.y,
    leavesRight: to.x >= from.x,
  })

  return (
    <EdgeLabelRenderer>
      <svg className="pending-wire" aria-hidden>
        <path className="react-flow__connection-path" d={path} fill="none" />
        <circle className="wire-end" cx={to.x} cy={to.y} r={5} />
      </svg>
    </EdgeLabelRenderer>
  )
}
