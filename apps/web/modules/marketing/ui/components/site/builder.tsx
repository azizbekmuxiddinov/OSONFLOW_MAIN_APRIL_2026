"use client"

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react"

import { Icon, type IconName } from "@/features/workflows/nodes/StepIcon"

/**
 * The workflow builder's canvas: node anatomy and values from
 * features/workflows/styles/workflow-builder.css, icons from
 * features/workflows/nodes/StepIcon.tsx. The blocks can be dragged and the
 * wires follow; a customer's message travels them. On small screens the blocks
 * stack and only light up.
 */
type NodeId = "start" | "ask" | "status" | "return" | "person"
type Point = { x: number; y: number }

const PLANE = { width: 1280, height: 600 }
const HOME: Record<NodeId, Point> = {
  start: { x: 0, y: 286 },
  ask: { x: 190, y: 182 },
  status: { x: 860, y: 0 },
  return: { x: 780, y: 238 },
  person: { x: 880, y: 476 },
}

const RUNS = [
  {
    id: "status",
    ask: "Where is my order?",
    exit: "Order status",
    reply: "It's with the courier. You'll have it between 17:10 and 17:40.",
  },
  {
    id: "return",
    ask: "I want to send this back.",
    exit: "Return or exchange",
    reply: "You're inside the 14 days. Here is your return label.",
  },
  {
    id: "person",
    ask: "Can I speak to someone?",
    exit: "Talk to a person",
    reply: "Of course. I've passed this chat to the team.",
  },
] as const

type RunId = (typeof RUNS)[number]["id"]

const Step = ({
  icon,
  title,
  summary,
  verbatim,
}: {
  icon: IconName
  title: string
  summary: ReactNode
  verbatim?: boolean
}) => (
  <div className="flow__step">
    <Icon name={icon} size={18} />
    <span>
      <b>{title}</b>
      <small translate={verbatim ? "no" : undefined}>{summary}</small>
    </span>
  </div>
)

const place = (id: NodeId) =>
  ({ "--x": `${HOME[id].x}px`, "--y": `${HOME[id].y}px` }) as CSSProperties

/** A wire that leaves to the right and arrives from the left. */
const wire = (a: Point, b: Point) => {
  const reach = Math.max(48, Math.abs(b.x - a.x) * 0.5)
  return `M${a.x} ${a.y} C${a.x + reach} ${a.y} ${b.x - reach} ${b.y} ${b.x} ${b.y}`
}

const ease = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2

export function Builder() {
  const plane = useRef<HTMLDivElement>(null)
  const parcel = useRef<HTMLParagraphElement>(null)
  const nodes = useRef<Partial<Record<NodeId, HTMLElement | null>>>({})
  const ports = useRef<Partial<Record<RunId, HTMLElement | null>>>({})
  const paths = useRef<Partial<Record<"in" | RunId, SVGPathElement | null>>>({})
  const at = useRef<Record<NodeId, Point>>(structuredClone(HOME))
  const flight = useRef(0)

  const [run, setRun] = useState<number>(0)
  const [step, setStep] = useState(4)
  const [touched, setTouched] = useState(false)
  const active = RUNS[run]!

  /** Reads where the blocks are and draws the wires between their ports. */
  const draw = useCallback(() => {
    const point = (
      id: NodeId,
      el: HTMLElement | null | undefined,
      side: "l" | "r"
    ) => {
      let { x, y } = at.current[id]
      if (!el) return { x, y }
      // Up to the block; the block itself is moved by a transform.
      const block = nodes.current[id]
      for (
        let e: HTMLElement | null = el;
        e && e !== block;
        e = e.offsetParent as HTMLElement | null
      ) {
        x += e.offsetLeft
        y += e.offsetTop
      }
      return {
        x: x + (side === "r" ? el.offsetWidth : 0),
        y: y + el.offsetHeight / 2,
      }
    }
    const block = nodes.current
    paths.current.in?.setAttribute(
      "d",
      wire(point("start", block.start, "r"), point("ask", block.ask, "l"))
    )
    for (const { id } of RUNS) {
      paths.current[id]?.setAttribute(
        "d",
        wire(point("ask", ports.current[id], "r"), point(id, block[id], "l"))
      )
    }
  }, [])

  useEffect(() => {
    draw()
    const watch = new ResizeObserver(draw)
    if (plane.current) watch.observe(plane.current)
    // Block heights change with the language.
    for (const el of Object.values(nodes.current)) if (el) watch.observe(el)
    return () => {
      watch.disconnect()
      cancelAnimationFrame(flight.current)
    }
  }, [draw])

  /** Carries the message along a wire that may be moving under it. */
  const travel = (key: "in" | RunId, ms: number, then: () => void) => {
    const path = paths.current[key]
    const el = parcel.current
    const flat =
      !path ||
      !el ||
      getComputedStyle(el).display === "none" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    if (flat) {
      then()
      return
    }
    let from = 0
    const tick = (now: number) => {
      from ||= now
      const t = Math.min(1, (now - from) / ms)
      const p = path.getPointAtLength(path.getTotalLength() * ease(t))
      el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)`
      if (t < 1) flight.current = requestAnimationFrame(tick)
      else then()
    }
    flight.current = requestAnimationFrame(tick)
  }

  const send = (i: number) => {
    cancelAnimationFrame(flight.current)
    setRun(i)
    setStep(1)
    travel("in", 620, () => {
      setStep(2)
      let from = 0
      const think = (now: number) => {
        from ||= now
        if (now - from < 520) {
          flight.current = requestAnimationFrame(think)
          return
        }
        setStep(3)
        travel(RUNS[i]!.id, 900, () => setStep(4))
      }
      flight.current = requestAnimationFrame(think)
    })
  }

  const grab = (id: NodeId, event: PointerEvent<HTMLElement>) => {
    const el = event.currentTarget
    if (getComputedStyle(el).position !== "absolute" || event.button) return
    event.preventDefault()
    el.setPointerCapture(event.pointerId)
    const origin = {
      x: event.clientX,
      y: event.clientY,
      ...{ at: at.current[id] },
    }
    const scale =
      (plane.current?.getBoundingClientRect().width ?? PLANE.width) /
      (plane.current?.offsetWidth ?? PLANE.width)
    el.dataset.held = ""
    setTouched(true)
    const move = (e: globalThis.PointerEvent) => {
      const x = Math.min(
        PLANE.width - el.offsetWidth,
        Math.max(0, origin.at.x + (e.clientX - origin.x) / scale)
      )
      const y = Math.min(
        PLANE.height - el.offsetHeight,
        Math.max(0, origin.at.y + (e.clientY - origin.y) / scale)
      )
      at.current[id] = { x, y }
      el.style.setProperty("--x", `${x}px`)
      el.style.setProperty("--y", `${y}px`)
      draw()
    }
    const drop = () => {
      delete el.dataset.held
      el.removeEventListener("pointermove", move)
      el.removeEventListener("pointerup", drop)
      el.removeEventListener("pointercancel", drop)
    }
    el.addEventListener("pointermove", move)
    el.addEventListener("pointerup", drop)
    el.addEventListener("pointercancel", drop)
  }

  const lit = (id: RunId) => step >= 4 && active.id === id
  const onWire = (id: RunId) => step >= 3 && active.id === id
  const reply = (id: RunId) =>
    lit(id) ? <p className="flow__reply">{active.reply}</p> : null

  return (
    <div className="flow">
      <div aria-label="Send a message" className="flow__asks" role="group">
        {RUNS.map((item, i) => (
          <button
            aria-pressed={run === i}
            key={item.id}
            onClick={() => send(i)}
            type="button"
          >
            {item.ask}
          </button>
        ))}
      </div>

      <div className="flow__plane" ref={plane}>
        <svg
          aria-hidden="true"
          className="flow__wires"
          viewBox={`0 0 ${PLANE.width} ${PLANE.height}`}
        >
          <path
            className={step >= 1 ? "is-on" : ""}
            ref={(el) => {
              paths.current.in = el
            }}
          />
          {RUNS.map(({ id }) => (
            <path
              className={onWire(id) ? "is-on" : ""}
              key={id}
              ref={(el) => {
                paths.current[id] = el
              }}
            />
          ))}
        </svg>

        <span
          className="flow__start"
          onPointerDown={(event) => grab("start", event)}
          ref={(el) => {
            nodes.current.start = el
          }}
          style={place("start")}
        >
          Start
        </span>
        <div
          className="flow__node flow__node--ask"
          data-on={step >= 2 || undefined}
          onPointerDown={(event) => grab("ask", event)}
          ref={(el) => {
            nodes.current.ask = el
          }}
          style={place("ask")}
        >
          <b className="flow__name">Understand the question</b>
          <div className="flow__card">
            <Step
              icon="agent"
              summary="Answers from the shop's own help pages and order data."
              title="Support agent"
            />
            <ul className="flow__ports">
              {RUNS.map((item) => (
                <li
                  data-on={onWire(item.id) || undefined}
                  key={item.id}
                  ref={(el) => {
                    ports.current[item.id] = el
                  }}
                >
                  {item.exit}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div
          className="flow__node flow__node--end"
          data-on={lit("status") || undefined}
          onPointerDown={(event) => grab("status", event)}
          ref={(el) => {
            nodes.current.status = el
          }}
          style={place("status")}
        >
          <b className="flow__name">Order status</b>
          <div className="flow__card">
            <Step
              icon="api"
              summary="GET /orders/{order_id}"
              title="Look up order"
              verbatim
            />
          </div>
          <div className="flow__card">
            <Step
              icon="message"
              summary="Reply with the delivery date"
              title="Message"
            />
          </div>
          {reply("status")}
        </div>
        <div
          className="flow__node flow__node--end"
          data-on={lit("return") || undefined}
          onPointerDown={(event) => grab("return", event)}
          ref={(el) => {
            nodes.current.return = el
          }}
          style={place("return")}
        >
          <b className="flow__name">Returns</b>
          <div className="flow__card">
            <Step
              icon="function"
              summary="14 days from delivery"
              title="Check the return window"
            />
          </div>
          <div className="flow__card">
            <Step
              icon="integration"
              summary="Open a return and send the label"
              title="Shopify"
            />
          </div>
          {reply("return")}
        </div>
        <div
          className="flow__node flow__node--end"
          data-on={lit("person") || undefined}
          onPointerDown={(event) => grab("person", event)}
          ref={(el) => {
            nodes.current.person = el
          }}
          style={place("person")}
        >
          <b className="flow__name">Talk to a person</b>
          <div className="flow__card">
            <Step
              icon="message"
              summary="Hand the chat to your team"
              title="Message"
            />
          </div>
          {reply("person")}
        </div>

        <p
          aria-hidden="true"
          className="flow__parcel"
          data-moving={step === 1 || step === 3 || undefined}
          ref={parcel}
        >
          {active.ask}
        </p>
      </div>
      <p className="flow__hint body-5" data-done={touched || undefined}>
        Drag any block. The wires follow.
      </p>
      <p aria-live="polite" className="sr-only">
        {step >= 4 ? <span>{active.reply}</span> : null}
      </p>
    </div>
  )
}
