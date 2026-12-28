"use client"

import {
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react"
import ReactFlow, {
  Background,
  BackgroundVariant,
  EdgeLabelRenderer,
  SelectionMode,
  useNodesInitialized,
  useStoreApi,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
  type NodeTypes,
  type OnConnect,
  type OnConnectEnd,
  type OnConnectStart,
  type OnSelectionChangeFunc,
  type ReactFlowInstance,
  type Viewport,
} from "reactflow"

import { alignRect, type Rect, type WireLevel } from "../../lib/alignment"
import { CanvasSignalsContext, useCanvasSignal } from "../../lib/canvas-signals"
import { slotUnder, wireUnder, type Point } from "../../lib/drop-targets"
import {
  resolveEdgeColor,
  stepsOf,
  type WorkflowEdge,
  type WorkflowNode,
} from "../../lib/graph"
import { nearestSlot } from "../../lib/graph-edits"
import { portY } from "../../lib/ports"
import { stepPorts } from "../../lib/types"
import type { WireLane } from "../../lib/wire-path"
import {
  EdgeArrowDefs,
  FlowConnectionLine,
  flowEdgeTypes,
  WireContext,
} from "./flow-edge"

const CARD_FOCUS = ".react-flow__node, .block-step-main, .block-step-grip"

export type CanvasNavigationMode = "trackpad" | "mouse"

export type FlowCanvasHandle = {
  /** Moves cards smoothly from where they were to where they are now. */
  glide: (from: Map<string, Point>) => void
}

export type CardDrop = {
  ids: string[]
  positions: Map<string, Point>
  slot: { nodeId: string; index: number } | null
  wireId: string | null
}

const DOT_GAP = 20
/** How close, in screen pixels, a card has to be before it falls into line. */
const SNAP_PX = 7
/** A card held this far under another is being stacked, not just placed. */
const STACK_REACH = 40

const MIN_ZOOM = 0.2
const MAX_ZOOM = 2

/** Critically damped: arrives without overshooting, about 0.45s end to end. */
const settle = (elapsed: number) => {
  const t = (elapsed / 1000) * 15
  return 1 - (1 + t) * Math.exp(-t)
}
const SETTLE_MS = 520

const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches

const rectOf = (node: Node, position: Point = node.position): Rect => ({
  x: position.x,
  y: position.y,
  width: node.width ?? 272,
  height: node.height ?? 80,
})

const unionOf = (rects: Rect[]): Rect => {
  const x = Math.min(...rects.map((rect) => rect.x))
  const y = Math.min(...rects.map((rect) => rect.y))

  return {
    x,
    y,
    width: Math.max(...rects.map((rect) => rect.x + rect.width)) - x,
    height: Math.max(...rects.map((rect) => rect.y + rect.height)) - y,
  }
}

/** Which way each exit's wire turns, so wires from one card never overlap. */
const assignLanes = (nodes: WorkflowNode[], edges: WorkflowEdge[]) => {
  const bySource = new Map<string, WorkflowEdge[]>()

  for (const edge of edges) {
    bySource.set(edge.source, [...(bySource.get(edge.source) ?? []), edge])
  }

  const lanes = new Map<string, WireLane>()

  for (const node of nodes) {
    const wires = bySource.get(node.id)

    if (!wires || wires.length < 2 || node.type === "start") continue

    const steps = stepsOf(node)
    const last = steps[steps.length - 1]
    const order = last ? stepPorts(last).map((port) => port.id) : []

    wires
      .slice()
      .sort(
        (a, b) =>
          order.indexOf(a.sourceHandle ?? "") -
          order.indexOf(b.sourceHandle ?? "")
      )
      .forEach((edge, index) =>
        lanes.set(edge.id, { index, count: wires.length })
      )
  }

  return lanes
}

const GuideLines = () => {
  const guides = useCanvasSignal((hints) => hints.guides)

  if (guides.length === 0) {
    return null
  }

  return (
    <EdgeLabelRenderer>
      {guides.map((guide) => (
        <span
          key={`${guide.axis}${Math.round(guide.at)}`}
          className={`canvas-guide canvas-guide-${guide.axis}`}
          style={
            guide.axis === "x"
              ? {
                  transform: `translate(${guide.at}px, ${guide.from - 24}px)`,
                  height: guide.to - guide.from + 48,
                }
              : {
                  transform: `translate(${guide.from - 24}px, ${guide.at}px)`,
                  width: guide.to - guide.from + 48,
                }
          }
        />
      ))}
    </EdgeLabelRenderer>
  )
}

/**
 * Tells a trackpad from a mouse wheel by how it scrolls. A trackpad reports
 * exactly three wheel units per pixel; a wheel moves in notches.
 */
const looksLikeTrackpad = (event: WheelEvent) => {
  const wheelDeltaY = (event as WheelEvent & { wheelDeltaY?: number })
    .wheelDeltaY

  if (event.deltaX !== 0) return true
  if (wheelDeltaY) return wheelDeltaY === event.deltaY * -3
  return event.deltaMode === 0
}

type FlowCanvasProps = {
  nodes: WorkflowNode[]
  edges: WorkflowEdge[]
  nodeTypes: NodeTypes
  navigationMode: CanvasNavigationMode
  /** Changes when a different workflow is opened, which re-frames the view. */
  viewKey: string
  isLoading: boolean
  isReady: boolean
  onReady: () => void
  onDetectNavigation: (mode: CanvasNavigationMode) => void
  onInit: (instance: ReactFlowInstance) => void
  onNodesChange: (changes: NodeChange[]) => void
  onEdgesChange: (changes: EdgeChange[]) => void
  onCardDragStart: (ids: string[]) => void
  onCardDrop: (drop: CardDrop) => void
  onPanStart: () => void
  onConnect: OnConnect
  onConnectStart: OnConnectStart
  onConnectEnd: OnConnectEnd
  onSelectionChange: OnSelectionChangeFunc
  onNodeClick: (event: ReactMouseEvent, node: Node) => void
  onNodeContextMenu: (event: ReactMouseEvent, node: Node) => void
  onEdgeClick: (event: ReactMouseEvent, edge: Edge) => void
  onInsertIntoWire: (edgeId: string, point: Point) => void
  onPaneClick: () => void
  onPaneDoubleClick: (event: ReactMouseEvent) => void
  onPaneContextMenu: (event: ReactMouseEvent) => void
  children?: ReactNode
}

/**
 * The canvas itself.
 *
 * Whatever is moving lives here and nowhere else. While a card is dragged its
 * position is held in this component and handed to the builder once, when it
 * lands, so a drag redraws the canvas and not the panels around it, and counts
 * as one step to undo.
 */
export const FlowCanvas = forwardRef<FlowCanvasHandle, FlowCanvasProps>(
  function FlowCanvas(
    {
      nodes,
      edges,
      nodeTypes,
      navigationMode,
      viewKey,
      isLoading,
      isReady,
      onReady,
      onDetectNavigation,
      onInit,
      onNodesChange,
      onEdgesChange,
      onCardDragStart,
      onCardDrop,
      onPanStart,
      onConnect,
      onConnectStart,
      onConnectEnd,
      onSelectionChange,
      onNodeClick,
      onNodeContextMenu,
      onEdgeClick,
      onInsertIntoWire,
      onPaneClick,
      onPaneDoubleClick,
      onPaneContextMenu,
      children,
    },
    ref
  ) {
    const signals = useContext(CanvasSignalsContext)
    const store = useStoreApi()
    const rootRef = useRef<HTMLDivElement | null>(null)
    const pointerRef = useRef<Point & { free: boolean }>({
      x: 0,
      y: 0,
      free: false,
    })

    /* --- moving cards -------------------------------------------------- */

    const [live, setLive] = useState<Map<string, Point> | null>(null)
    const liveRef = useRef<Map<string, Point> | null>(null)
    const glideRef = useRef<number | null>(null)
    const dragRef = useRef<{
      ids: Set<string>
      /** Card heights before any of them opened a gap. */
      heights: Map<string, number>
      stackHeight: number
      wired: boolean
    } | null>(null)

    const moveTo = useCallback((positions: Map<string, Point> | null) => {
      liveRef.current = positions
      setLive(positions)
    }, [])

    const stopGlide = useCallback(() => {
      if (glideRef.current !== null) {
        cancelAnimationFrame(glideRef.current)
        glideRef.current = null
      }
    }, [])

    useEffect(() => stopGlide, [stopGlide])

    const nodesRef = useRef(nodes)
    useEffect(() => {
      nodesRef.current = nodes
    }, [nodes])

    useImperativeHandle(
      ref,
      () => ({
        glide: (from) => {
          stopGlide()

          if (from.size === 0 || prefersReducedMotion()) {
            moveTo(null)
            return
          }

          const startedAt = performance.now()
          moveTo(from)

          const frame = (now: number) => {
            const elapsed = now - startedAt

            if (elapsed >= SETTLE_MS) {
              glideRef.current = null
              moveTo(null)
              return
            }

            const progress = settle(elapsed)
            const next = new Map<string, Point>()

            for (const node of nodesRef.current) {
              const start = from.get(node.id)

              if (start) {
                next.set(node.id, {
                  x: start.x + (node.position.x - start.x) * progress,
                  y: start.y + (node.position.y - start.y) * progress,
                })
              }
            }

            moveTo(next)
            glideRef.current = requestAnimationFrame(frame)
          }

          glideRef.current = requestAnimationFrame(frame)
        },
      }),
      [moveTo, stopGlide]
    )

    const shownNodes = useMemo(
      () =>
        live
          ? nodes.map((node) => {
              const position = live.get(node.id)
              return position ? { ...node, position } : node
            })
          : nodes,
      [live, nodes]
    )

    /** Heights at which one of the dragged card's wires would run level. */
    const wireLevels = (id: string, at: Point): WireLevel[] => {
      const internals = store.getState().nodeInternals
      const self = internals.get(id)

      return edges.flatMap((edge) => {
        if (edge.source !== id && edge.target !== id) return []

        const isSource = edge.source === id
        const other = internals.get(isSource ? edge.target : edge.source)
        const own = portY(
          self,
          isSource ? "source" : "target",
          isSource ? edge.sourceHandle : null
        )
        const theirs = portY(
          other,
          isSource ? "target" : "source",
          isSource ? null : edge.sourceHandle
        )

        if (!other || own === null || theirs === null) return []

        const y = other.position.y + theirs
        const left = isSource ? rectOf(self ?? other, at) : rectOf(other)
        const right = isSource ? rectOf(other) : rectOf(self ?? other, at)

        // Only a wire running left to right can be level.
        if (left.x + left.width > right.x) return []

        return [
          { dy: y - (at.y + own), y, from: left.x + left.width, to: right.x },
        ]
      })
    }

    const dragCards = (positions: Map<string, Point>) => {
      const internals = store.getState().nodeInternals
      const zoom = store.getState().transform[2]
      const drag = dragRef.current
      const pointer = pointerRef.current
      const [onlyId] = positions.size === 1 ? Array.from(positions.keys()) : []
      const card = onlyId
        ? nodesRef.current.find((node) => node.id === onlyId)
        : undefined

      if (card && drag && card.type !== "start") {
        const steps = stepsOf(card)
        const at = positions.get(card.id)!
        const hit = slotUnder(pointer, nodesRef.current, steps, {
          ignore: drag.ids,
        })
        let slot =
          hit?.kind === "slot" ? { nodeId: hit.nodeId, index: hit.index } : null

        // Held just underneath another card, left edges roughly in line: that
        // is stacking too, even though the pointer never enters the card.
        if (!hit) {
          for (const other of nodesRef.current) {
            if (drag.ids.has(other.id) || other.type === "start") continue

            const height = drag.heights.get(other.id) ?? 0
            const gap = at.y - (other.position.y + height)
            const count = stepsOf(other).length

            if (
              Math.abs(at.x - other.position.x) < 90 &&
              gap > -24 &&
              gap < STACK_REACH &&
              nearestSlot(other, steps, count) === count
            ) {
              slot = { nodeId: other.id, index: count }
              break
            }
          }
        }

        const wireId = slot || drag.wired ? null : wireUnder(pointer)

        if (slot || wireId) {
          signals.set({
            slot: slot ? { ...slot, height: drag.stackHeight } : null,
            wireId,
            guides: [],
          })
          moveTo(positions)
          return
        }
      }

      if (pointer.free) {
        signals.set({ slot: null, wireId: null, guides: [] })
        moveTo(positions)
        return
      }

      const moving = unionOf(
        Array.from(positions, ([id, position]) =>
          rectOf(internals.get(id) ?? ({ position } as Node), position)
        )
      )
      const { width, height, transform } = store.getState()
      const others = Array.from(internals.values()).filter(
        (node) =>
          !positions.has(node.id) &&
          // Lining up with something off screen reads as the card sticking.
          (node.position.x + (node.width ?? 0)) * zoom + transform[0] > 0 &&
          node.position.x * zoom + transform[0] < width &&
          (node.position.y + (node.height ?? 0)) * zoom + transform[1] > 0 &&
          node.position.y * zoom + transform[1] < height
      )
      const aligned = alignRect(
        moving,
        others.map((node) => rectOf(node)),
        SNAP_PX / zoom,
        onlyId ? wireLevels(onlyId, positions.get(onlyId)!) : []
      )
      const dx = aligned.x - moving.x
      const dy = aligned.y - moving.y

      signals.set({ slot: null, wireId: null, guides: aligned.guides })
      moveTo(
        new Map(
          Array.from(positions, ([id, position]) => [
            id,
            { x: position.x + dx, y: position.y + dy },
          ])
        )
      )
    }

    const handleNodesChange = (changes: NodeChange[]) => {
      const positions = new Map<string, Point>()
      const rest: NodeChange[] = []

      for (const change of changes) {
        if (
          change.type === "position" &&
          (change.dragging || !change.position)
        ) {
          if (change.position) positions.set(change.id, change.position)
        } else {
          rest.push(change)
        }
      }

      if (positions.size > 0) dragCards(positions)
      if (rest.length > 0) onNodesChange(rest)
    }

    const startCardDrag = (dragged: Node[]) => {
      stopGlide()
      moveTo(null)

      const ids = new Set(dragged.map((node) => node.id))
      const first = dragged[0]
      const body = first
        ? rootRef.current?.querySelector<HTMLElement>(
            `.react-flow__node[data-id="${CSS.escape(first.id)}"] .block-body`
          )
        : null

      dragRef.current = {
        ids,
        heights: new Map(
          Array.from(store.getState().nodeInternals.values(), (node) => [
            node.id,
            node.height ?? 0,
          ])
        ),
        stackHeight: body?.offsetHeight ?? 60,
        wired: edges.some(
          (edge) => ids.has(edge.source) || ids.has(edge.target)
        ),
      }
      document.body.classList.add("canvas-dragging")
      onCardDragStart(Array.from(ids))
    }

    const endCardDrag = () => {
      const { slot, wireId } = signals.get()
      const positions = liveRef.current ?? new Map<string, Point>()
      const ids = Array.from(dragRef.current?.ids ?? [])

      dragRef.current = null
      document.body.classList.remove("canvas-dragging")
      signals.clearDrag()
      moveTo(null)
      onCardDrop({
        ids,
        positions,
        slot: slot && { nodeId: slot.nodeId, index: slot.index },
        wireId,
      })
    }

    /* --- moving the canvas --------------------------------------------- */

    const panRef = useRef<{
      samples: Array<Point & { at: number }>
      frame: number | null
    }>({ samples: [], frame: null })

    const stopCoasting = useCallback(() => {
      if (panRef.current.frame !== null) {
        cancelAnimationFrame(panRef.current.frame)
        panRef.current.frame = null
      }
    }, [])

    useEffect(() => stopCoasting, [stopCoasting])

    const trackPan = (
      event: MouseEvent | TouchEvent | null,
      viewport: Viewport
    ) => {
      if (!event || event.type === "wheel") return

      const { samples } = panRef.current
      samples.push({ x: viewport.x, y: viewport.y, at: performance.now() })
      if (samples.length > 6) samples.shift()
    }

    /**
     * Let go of the canvas mid-throw and it carries on, slowing to a stop.
     * This listens for the release itself: when scrolling pans, React Flow
     * holds its own end-of-move event back too long to pick up a throw.
     */
    const coast = useCallback(() => {
      const { samples } = panRef.current
      const now = performance.now()
      const recent = samples.filter((sample) => now - sample.at < 90)
      panRef.current.samples = []

      const first = recent[0]
      const last = recent[recent.length - 1]

      if (
        !first ||
        !last ||
        last.at - first.at < 12 ||
        now - last.at > 40 ||
        prefersReducedMotion()
      ) {
        return
      }

      let vx = (last.x - first.x) / (last.at - first.at)
      let vy = (last.y - first.y) / (last.at - first.at)

      if (Math.hypot(vx, vy) < 0.35) return

      let [x, y] = store.getState().transform
      let before = now

      const frame = (time: number) => {
        const passed = Math.min(32, time - before)
        before = time
        x += vx * passed
        y += vy * passed

        const { d3Zoom, d3Selection, transform } = store.getState()

        if (d3Zoom && d3Selection) {
          store.getState().panBy({ x: x - transform[0], y: y - transform[1] })
        }

        const decay = Math.exp(-passed / 210)
        vx *= decay
        vy *= decay

        panRef.current.frame =
          Math.hypot(vx, vy) > 0.02 ? requestAnimationFrame(frame) : null
      }

      stopCoasting()
      panRef.current.frame = requestAnimationFrame(frame)
    }, [stopCoasting, store])

    useEffect(() => {
      window.addEventListener("pointerup", coast)
      return () => window.removeEventListener("pointerup", coast)
    }, [coast])

    useEffect(() => {
      const root = rootRef.current
      if (!root) return

      const handleWheel = (event: WheelEvent) => {
        stopCoasting()
        // A pinch arrives as a ctrl+wheel from either device.
        if (!event.ctrlKey && !event.metaKey) {
          onDetectNavigation(looksLikeTrackpad(event) ? "trackpad" : "mouse")
        }
      }

      root.addEventListener("wheel", handleWheel, {
        capture: true,
        passive: true,
      })
      return () =>
        root.removeEventListener("wheel", handleWheel, { capture: true })
    }, [onDetectNavigation, stopCoasting])

    /* --- first look ----------------------------------------------------- */

    const [shownKey, setShownKey] = useState<string | null>(null)
    const measured = useNodesInitialized()

    useEffect(() => {
      if (isLoading || !isReady || !measured || shownKey === viewKey) return

      const known = store.getState().getNodes()

      // The store still holds the previous graph for one render after a load.
      if (
        known.length !== nodes.length ||
        known.some((node) => !node.width || !node.height)
      ) {
        return
      }

      onReady()
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the graph may only be shown once it has been measured and framed
      setShownKey(viewKey)
    }, [isLoading, isReady, measured, nodes, onReady, shownKey, store, viewKey])

    /* --- wires ---------------------------------------------------------- */

    const lanes = useMemo(() => assignLanes(nodes, edges), [edges, nodes])
    const wires = useMemo(
      () => ({ lanes, onInsert: onInsertIntoWire }),
      [lanes, onInsertIntoWire]
    )
    const usedColors = useMemo(
      () => edges.map((edge) => resolveEdgeColor(edge.data?.color)),
      [edges]
    )
    const drawnEdges = useMemo(
      () => edges.map((edge) => ({ ...edge, updatable: "target" as const })),
      [edges]
    )
    const isTrackpad = navigationMode === "trackpad"

    return (
      <div
        ref={rootRef}
        className={`flow-surface ${shownKey === viewKey ? "is-shown" : ""}`}
        onPointerDownCapture={(event: ReactPointerEvent) => {
          stopCoasting()
          pointerRef.current = {
            x: event.clientX,
            y: event.clientY,
            free: event.metaKey || event.ctrlKey,
          }
        }}
        onPointerUpCapture={() => {
          // A step you pressed keeps the keyboard focus, and the next canvas
          // shortcut would then draw a focus ring round it.
          const focused = document.activeElement
          if (focused instanceof HTMLElement && focused.matches(CARD_FOCUS)) {
            focused.blur()
          }
        }}
        onClickCapture={(event) => {
          // Pressing a port asks what comes next. It does not open its card.
          if ((event.target as Element).closest(".react-flow__handle")) {
            event.stopPropagation()
          }
        }}
        onPointerMoveCapture={(event: ReactPointerEvent) => {
          pointerRef.current = {
            x: event.clientX,
            y: event.clientY,
            free: event.metaKey || event.ctrlKey,
          }
        }}
        onDoubleClick={(event) => {
          if (
            (event.target as Element).classList.contains("react-flow__pane")
          ) {
            onPaneDoubleClick(event)
          }
        }}
      >
        <WireContext.Provider value={wires}>
          <ReactFlow
            nodes={shownNodes}
            edges={drawnEdges}
            nodeTypes={nodeTypes}
            edgeTypes={flowEdgeTypes}
            onInit={onInit}
            onNodesChange={handleNodesChange}
            onEdgesChange={onEdgesChange}
            onNodeDragStart={(_, __, dragged) => startCardDrag(dragged)}
            onNodeDragStop={endCardDrag}
            onSelectionDragStart={(_, dragged) => startCardDrag(dragged)}
            onSelectionDragStop={endCardDrag}
            onConnect={onConnect}
            onConnectStart={onConnectStart}
            onConnectEnd={onConnectEnd}
            // Pulling on a wire's arrow is drawing that exit's wire again, so
            // it goes through the same handlers as a new one.
            onEdgeUpdate={(_, connection) => onConnect(connection)}
            reconnectRadius={14}
            onSelectionChange={onSelectionChange}
            onNodeClick={onNodeClick}
            onNodeContextMenu={onNodeContextMenu}
            onEdgeClick={onEdgeClick}
            onPaneClick={onPaneClick}
            onPaneContextMenu={onPaneContextMenu}
            onMoveStart={(event) => {
              if (event) {
                panRef.current.samples = []
                onPanStart()
              }
            }}
            onMove={trackPan}
            connectionLineComponent={FlowConnectionLine}
            connectOnClick={false}
            connectionRadius={26}
            deleteKeyCode={null}
            nodeDragThreshold={3}
            // Moving a card is not opening it: only a click selects.
            selectNodesOnDrag={false}
            selectionKeyCode="Shift"
            selectionMode={SelectionMode.Partial}
            multiSelectionKeyCode={["Meta", "Shift"]}
            panOnDrag
            panOnScroll={isTrackpad}
            panOnScrollSpeed={1}
            zoomOnScroll={!isTrackpad}
            zoomOnDoubleClick={false}
            zoomOnPinch
            minZoom={MIN_ZOOM}
            maxZoom={MAX_ZOOM}
          >
            <EdgeArrowDefs usedColors={usedColors} />
            <Background
              variant={BackgroundVariant.Dots}
              gap={DOT_GAP}
              size={1.5}
              color="var(--canvas-dot)"
            />
            <GuideLines />
            {children}
          </ReactFlow>
        </WireContext.Provider>
      </div>
    )
  }
)
