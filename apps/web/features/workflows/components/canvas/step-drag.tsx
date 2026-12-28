"use client"

import {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { createPortal, flushSync } from "react-dom"
import { useStoreApi } from "reactflow"

import { alignRect } from "../../lib/alignment"
import { CanvasSignalsContext } from "../../lib/canvas-signals"
import {
  isOverChrome,
  slotUnder,
  wireUnder,
  type Point,
} from "../../lib/drop-targets"
import type { WorkflowNode } from "../../lib/graph"
import {
  StepDragContext,
  type HeldStep,
  type StartStepDrag,
  type StepLanding,
} from "../../lib/step-drag-context"
import { stepTone } from "../../lib/step-tone"
import StepRow from "../../nodes/StepRow"

const DRAG_THRESHOLD_PX = 4
const SNAP_PX = 7
const CARD_WIDTH = 272
/** The pointer holds a new card by its icon. */
const ICON_GRAB: Point = { x: 26, y: 28 }

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches

/**
 * Dragging a step.
 *
 * This replaces the browser's own drag and drop, which shows a faint picture
 * of a menu row and says nothing until you let go. Here the real card is in
 * your hand at the size it will be. A block opens a gap where it would go, a
 * wire lights up where it would be inserted, and on open canvas it falls into
 * line with its neighbours. Letting go over nothing, or pressing Escape, sends
 * it back where it came from.
 */
export const StepDragProvider = ({
  nodes,
  onLand,
  children,
}: {
  nodes: WorkflowNode[]
  onLand: (held: HeldStep, landing: StepLanding) => void
  children: ReactNode
}) => {
  const signals = useContext(CanvasSignalsContext)
  const store = useStoreApi()
  const [held, setHeld] = useState<HeldStep | null>(null)
  const ghostRef = useRef<HTMLDivElement | null>(null)
  const cardRef = useRef<HTMLDivElement | null>(null)
  const cleanupRef = useRef<(() => void) | null>(null)
  const latest = useRef({ nodes, onLand })

  useEffect(() => {
    latest.current = { nodes, onLand }
  }, [nodes, onLand])

  useEffect(() => () => cleanupRef.current?.(), [])

  const start = useCallback<StartStepDrag>(
    (event, getHeld, options) => {
      if (event.button !== 0 || cleanupRef.current) {
        return
      }

      const origin = { x: event.clientX, y: event.clientY }
      const home = options?.home ?? event.currentTarget.getBoundingClientRect()
      const grab = options?.grab ?? ICON_GRAB
      let current: HeldStep | null = null
      let landing: StepLanding | null = null
      let isRefused = false

      const zoom = () => store.getState().transform[2]

      const canvasPoint = (point: Point): Point => {
        const { transform, domNode } = store.getState()
        const box = domNode?.getBoundingClientRect()

        return {
          x: (point.x - (box?.left ?? 0) - transform[0]) / transform[2],
          y: (point.y - (box?.top ?? 0) - transform[1]) / transform[2],
        }
      }

      const screenPoint = (point: Point): Point => {
        const { transform, domNode } = store.getState()
        const box = domNode?.getBoundingClientRect()

        return {
          x: point.x * transform[2] + transform[0] + (box?.left ?? 0),
          y: point.y * transform[2] + transform[1] + (box?.top ?? 0),
        }
      }

      const place = (corner: Point, scale: number) => {
        const ghost = ghostRef.current
        if (!ghost) return

        ghost.style.transform = `translate3d(${corner.x}px, ${corner.y}px, 0)`
        ghost.style.setProperty("--ghost-scale", String(scale))
      }

      const resolve = (point: Point, free: boolean): StepLanding | null => {
        isRefused = false

        if (!current || isOverChrome(point)) {
          return null
        }

        const { step, from } = current
        const hit = slotUnder(point, latest.current.nodes, [step], {
          lifted: from && { nodeId: from.nodeId, stepId: step.id },
        })

        if (hit) {
          isRefused = hit.kind === "blocked"
          return hit.kind === "slot" ? hit : null
        }

        const at = canvasPoint(point)
        const card = cardRef.current
        const rect = {
          x: at.x - grab.x,
          y: at.y - grab.y,
          width: CARD_WIDTH,
          height: card?.offsetHeight ?? 64,
        }
        const edgeId = from ? null : wireUnder(point)

        if (edgeId) {
          return {
            kind: "wire",
            edgeId,
            position: { x: rect.x, y: rect.y },
          }
        }

        if (free) {
          signals.set({ guides: [] })
          return { kind: "canvas", position: { x: rect.x, y: rect.y } }
        }

        const { nodeInternals, width, height, transform } = store.getState()
        const visible = Array.from(nodeInternals.values())
          .map((node) => ({
            x: node.position.x,
            y: node.position.y,
            width: node.width ?? 0,
            height: node.height ?? 0,
          }))
          .filter((other) => {
            const left = other.x * transform[2] + transform[0]
            const top = other.y * transform[2] + transform[1]

            return (
              left < width &&
              top < height &&
              left + other.width * transform[2] > 0 &&
              top + other.height * transform[2] > 0
            )
          })
        const aligned = alignRect(rect, visible, SNAP_PX / zoom())
        signals.set({ guides: aligned.guides })

        return { kind: "canvas", position: { x: aligned.x, y: aligned.y } }
      }

      const follow = (point: Point, free: boolean) => {
        landing = resolve(point, free)

        const scale = zoom()
        const corner =
          landing?.kind === "canvas"
            ? screenPoint(landing.position)
            : { x: point.x - grab.x * scale, y: point.y - grab.y * scale }

        if (landing?.kind !== "canvas") {
          signals.set({ guides: [] })
        }

        signals.set({
          slot:
            landing?.kind === "slot"
              ? {
                  nodeId: landing.nodeId,
                  index: landing.index,
                  height: Math.max(
                    48,
                    (cardRef.current?.offsetHeight ?? 60) - 8
                  ),
                }
              : null,
          wireId: landing?.kind === "wire" ? landing.edgeId : null,
        })
        place(corner, scale)
        ghostRef.current?.setAttribute(
          "data-over",
          landing?.kind ?? (isRefused ? "refused" : "nothing")
        )
      }

      const release = () => {
        window.removeEventListener("pointermove", handleMove)
        window.removeEventListener("pointerup", handleUp)
        window.removeEventListener("pointercancel", handleCancel)
        window.removeEventListener("keydown", handleKey, true)
        document.body.classList.remove("step-dragging", "canvas-dragging")
        cleanupRef.current = null
      }

      const finish = () => {
        signals.clearDrag()
        setHeld(null)
      }

      /* The step has to be in the workflow before the ghost and the gap go, in
         the same frame, or the card blinks as it lands. */
      const land = (dropped: HeldStep, at: StepLanding) => {
        flushSync(() => latest.current.onLand(dropped, at))
        finish()
      }

      const flyTo = (to: Point, scale: number, opacity: number) => {
        const ghost = ghostRef.current
        const card = cardRef.current

        if (!ghost || !card || reducedMotion()) {
          return Promise.resolve()
        }

        const easing = "cubic-bezier(0.22, 1, 0.36, 1)"
        card.animate([{ transform: `scale(${scale})`, opacity }], {
          duration: 190,
          easing,
          fill: "forwards",
        })

        return ghost
          .animate([{ transform: `translate3d(${to.x}px, ${to.y}px, 0)` }], {
            duration: 190,
            easing,
            fill: "forwards",
          })
          .finished.then(
            () => undefined,
            () => undefined
          )
      }

      const goHome = () => {
        const scale = zoom()
        void flyTo(
          { x: home.left, y: home.top },
          Math.min(scale, home.width / CARD_WIDTH),
          0
        ).then(finish)
        signals.set({ slot: null, wireId: null, guides: [] })
      }

      const handleMove = (move: PointerEvent) => {
        const point = { x: move.clientX, y: move.clientY }

        if (!current) {
          if (
            Math.hypot(point.x - origin.x, point.y - origin.y) <
            DRAG_THRESHOLD_PX
          ) {
            return
          }

          current = getHeld()
          setHeld(current)
          signals.set({
            liftedStepId: current.from ? current.step.id : null,
          })
          document.body.classList.add("step-dragging", "canvas-dragging")
          // The ghost mounts on the next frame; until then nothing to place.
          requestAnimationFrame(() => {
            if (current) follow(point, move.metaKey || move.ctrlKey)
          })
          return
        }

        follow(point, move.metaKey || move.ctrlKey)
      }

      const handleUp = () => {
        release()

        const dropped = current
        if (!dropped) return

        // The press began on a button, and this release would click it.
        const swallowClick = (click: MouseEvent) => {
          click.stopPropagation()
          click.preventDefault()
        }
        window.addEventListener("click", swallowClick, {
          capture: true,
          once: true,
        })
        window.setTimeout(
          () => window.removeEventListener("click", swallowClick, true),
          0
        )

        if (!landing) {
          goHome()
          return
        }

        const settled = landing

        if (settled.kind === "slot") {
          const gap = document.querySelector(
            `.react-flow__node[data-id="${CSS.escape(settled.nodeId)}"] .block-slot.is-open`
          )
          const box = gap?.getBoundingClientRect()

          // It goes into the gap first and becomes part of the block once it
          // is there, so nothing jumps.
          void (
            box
              ? flyTo({ x: box.left - 4 * zoom(), y: box.top }, zoom(), 1)
              : Promise.resolve()
          ).then(() => {
            land(dropped, settled)
          })
          return
        }

        land(dropped, settled)
      }

      const handleCancel = () => {
        release()
        if (current) goHome()
      }

      const handleKey = (key: KeyboardEvent) => {
        if (key.key === "Escape" && current) {
          key.preventDefault()
          key.stopPropagation()
          handleCancel()
        }
      }

      window.addEventListener("pointermove", handleMove)
      window.addEventListener("pointerup", handleUp)
      window.addEventListener("pointercancel", handleCancel)
      window.addEventListener("keydown", handleKey, true)
      cleanupRef.current = () => {
        release()
        signals.clearDrag()
      }
    },
    [signals, store]
  )

  return (
    <StepDragContext.Provider value={start}>
      {children}
      {held
        ? createPortal(
            <div className="builder-shell step-ghost-layer" aria-hidden>
              <div className="step-ghost" ref={ghostRef}>
                <div
                  className="step-ghost-card node node-block"
                  data-tone={stepTone(held.step.type)}
                  ref={cardRef}
                >
                  <div className="node-body block-body">
                    <StepRow step={held.step} isLast isStatic />
                  </div>
                </div>
                <p className="step-ghost-note">This step needs its own card</p>
              </div>
            </div>,
            document.body
          )
        : null}
    </StepDragContext.Provider>
  )
}
