"use client"

import { useEffect, useRef, type RefObject } from "react"

import { MARK_BOTTOM, MARK_TOP } from "../shared/mark"
import { prefersStill } from "../shared/motion"

type Point = [number, number]

/** An axis aligned route with rounded corners. */
const route = (points: Point[], radius: number) => {
  let d = `M${points[0]![0]} ${points[0]![1]}`
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1]!
    const [bx, by] = points[i]!
    const next = points[i + 1]
    if (!next) {
      d += ` L${bx} ${by}`
      break
    }
    const [cx, cy] = next
    const before = Math.hypot(bx - ax, by - ay)
    const after = Math.hypot(cx - bx, cy - by)
    const r = Math.min(radius, before / 2, after / 2)
    if (r < 1) continue
    const inX = bx - ((bx - ax) / before) * r
    const inY = by - ((by - ay) / before) * r
    const outX = bx + ((cx - bx) / after) * r
    const outY = by + ((cy - by) / after) * r
    d += ` L${inX} ${inY} Q${bx} ${by} ${outX} ${outY}`
  }
  return d
}

/**
 * One line down the whole page. In the hero it is a voice; then it leaves
 * along the gutter and does a job in every section it reaches: it underlines
 * the sentence the answer came from, becomes the bar for how sure Osonflow has
 * to be, runs to the person who takes over, rules off the plan most teams
 * take, and closes by drawing the mark. Sections say where with data-line="…".
 */
export function TheLine({
  root,
  speaker,
  redraw,
}: {
  root: RefObject<HTMLElement | null>
  /** Who is talking in the hero; the voice changes with it. */
  speaker: "caller" | "osonflow"
  /** Any value that moves a stop, so the route is laid again. */
  redraw: unknown
}) {
  const svg = useRef<SVGSVGElement>(null)
  const voice = useRef<SVGPathElement>(null)
  const line = useRef<SVGPathElement>(null)
  const tip = useRef<SVGCircleElement>(null)
  const mark = useRef<SVGGElement>(null)
  const who = useRef(speaker)
  const lay = useRef<() => void>(() => {})

  useEffect(() => {
    who.current = speaker
  }, [speaker])
  useEffect(() => {
    lay.current()
  }, [redraw])

  useEffect(() => {
    const page = root.current
    if (!page || !line.current || !voice.current || !mark.current) return
    const still = prefersStill()
    const path = line.current
    const parts = [...mark.current.querySelectorAll("path")]
    let table: { length: number; y: number }[] = []
    let total = 0
    let drawn = 0
    let voiceAt = { y: 0, end: 0 }
    let markTop = Infinity
    let frame = 0
    let loud = 1

    const stop = (name: string) => {
      const el = page.querySelector<HTMLElement>(`[data-line="${name}"]`)
      if (!el) return null
      const box = el.getBoundingClientRect()
      const base = page.getBoundingClientRect()
      return {
        left: box.left - base.left,
        right: box.right - base.left,
        top: box.top - base.top,
        bottom: box.bottom - base.top,
        x: box.left - base.left + box.width / 2,
        y: box.top - base.top + box.height / 2,
        width: box.width,
      }
    }

    lay.current = () => {
      const width = page.clientWidth
      const inset = width < 900 ? 10 : Math.max(32, (width - 1296) / 2)
      const left = inset
      const right = width - inset
      const hero = stop("voice")
      const source = stop("source")
      const bar = stop("bar")
      const person = stop("person")
      const price = stop("price")
      const end = stop("mark")
      if (!hero || !source || !bar || !person || !price || !end) return
      svg.current!.setAttribute("height", String(page.scrollHeight))
      voiceAt = { y: hero.y, end: right - 40 }
      const under = source.bottom + 2
      const scale = end.width / 70
      const arrive = end.left + 45 * scale
      markTop = end.top
      const points: Point[] = [
        [right - 40, hero.y],
        [right, hero.y],
        [right, under],
        [left, under],
        [left, bar.y],
        [right, bar.y],
        [right, person.y],
        [left, person.y],
        [left, price.top],
        [right, price.top],
        [right, end.top - 96],
        [arrive, end.top - 96],
        [arrive, end.top],
      ]
      path.setAttribute("d", route(points, width < 900 ? 10 : 40))
      total = path.getTotalLength()
      path.style.strokeDasharray = `${total} ${total}`
      table = []
      let lowest = 0
      for (let at = 0; at <= total; at += 12) {
        lowest = Math.max(lowest, path.getPointAtLength(at).y)
        table.push({ length: at, y: lowest })
      }
      table.push({ length: total, y: lowest + 1 })
      mark.current!.setAttribute(
        "transform",
        `translate(${end.left} ${end.top}) scale(${scale})`
      )
      for (const part of parts) part.style.strokeWidth = String(3 / scale)
      if (still) drawn = total
    }

    const paint = (now: number) => {
      frame = requestAnimationFrame(paint)
      const head = scrollY + innerHeight * 0.66
      if (!still) {
        let goal = 0
        // The page is short enough for a plain scan of a few hundred rows.
        for (const row of table) {
          if (row.y > head) break
          goal = row.length
        }
        if (scrollY + innerHeight > page.scrollHeight - 80) goal = total
        const gap = goal - drawn
        drawn += Math.abs(gap) < 0.5 ? gap : gap * 0.1
      }
      path.style.strokeDashoffset = String(total - drawn)
      const p = total ? path.getPointAtLength(drawn) : { x: 0, y: 0 }
      tip.current?.setAttribute("cx", String(p.x))
      tip.current?.setAttribute("cy", String(p.y))
      const closing =
        still || (total > 0 && total - drawn < 24 && head > markTop - innerHeight)
      mark.current!.dataset.on = String(closing)

      if (scrollY > innerHeight * 1.2) return
      // The voice: packets of vibration under an envelope that is zero at
      // both ends, so it always meets the line it turns into.
      const t = still ? 1.4 : now / 1000
      const caller = who.current === "caller"
      const target =
        (caller ? 0.62 : 1) * (0.72 + 0.28 * Math.sin(t * (caller ? 7 : 4.6)))
      loud += (target - loud) * 0.08
      const reach = Math.min(110, innerHeight * 0.12)
      let d = ""
      for (let x = 0; x <= voiceAt.end; x += 4) {
        const u = x / voiceAt.end
        const envelope = Math.sin(Math.PI * u) ** 1.6
        const packet =
          0.55 + 0.45 * Math.sin(u * (caller ? 21 : 13) - t * 2.2)
        const wave =
          Math.sin(x * (caller ? 0.115 : 0.072) - t * 9) * 0.7 +
          Math.sin(x * 0.031 + t * 5) * 0.3
        d += `${x ? "L" : "M"}${x} ${(voiceAt.y + wave * packet * envelope * reach * loud).toFixed(1)}`
      }
      voice.current!.setAttribute("d", `${d}L${voiceAt.end} ${voiceAt.y}`)
      voice.current!.dataset.who = who.current
      if (still) cancelAnimationFrame(frame)
    }

    lay.current()
    frame = requestAnimationFrame(paint)
    const sized = new ResizeObserver(() => {
      lay.current()
      if (still) paint(0)
    })
    sized.observe(page)
    return () => {
      cancelAnimationFrame(frame)
      sized.disconnect()
      lay.current = () => {}
    }
  }, [root])

  return (
    <svg aria-hidden="true" className="lx-line" ref={svg}>
      <path className="lx-line__voice" ref={voice} />
      <path className="lx-line__path" ref={line} />
      <circle r="5" ref={tip} />
      <g ref={mark}>
        <path d={MARK_TOP} pathLength={1} />
        <path d={MARK_BOTTOM} pathLength={1} />
      </g>
    </svg>
  )
}
