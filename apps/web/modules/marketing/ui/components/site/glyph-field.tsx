"use client"

import { useEffect, useRef } from "react"

import { clamp, fit, GRAIN, makeStamp, smooth } from "./glyphs"
import { MARK_BOTTOM, MARK_TOP } from "./mark"
import { prefersStill } from "./use-scroll"

export type Shape =
  | "mark"
  | "code"
  | "chat"
  | "inbox"
  | "bag"
  | "calendar"
  | "flow"
  | "look"
  | "bars"
  | "page"
  | "check"
  | "switch"

type Pen = (mask: CanvasRenderingContext2D) => void
const stroke =
  (...lines: [number, number][][]): Pen =>
  (mask) => {
    mask.lineWidth = 7.5
    trace(mask, lines)
  }
const thin =
  (...lines: [number, number][][]): Pen =>
  (mask) => {
    mask.lineWidth = 4
    trace(mask, lines)
  }
const trace = (mask: CanvasRenderingContext2D, lines: [number, number][][]) => {
  for (const line of lines) {
    mask.beginPath()
    line.forEach(([x, y], i) => (i ? mask.lineTo(x, y) : mask.moveTo(x, y)))
    mask.stroke()
  }
}
const boxes =
  (...all: [number, number, number, number][]): Pen =>
  (mask) =>
    all.forEach((box) => mask.fillRect(...box))
const both =
  (...pens: Pen[]): Pen =>
  (mask) =>
    pens.forEach((pen) => pen(mask))
const area =
  (path: string): Pen =>
  (mask) =>
    mask.fill(new Path2D(path))

/** Each shape in two parts on a 70 by 40 field: what is asked, what answers. */
const SHAPES: Record<Shape, () => { ask: Pen; answer: Pen }> = {
  mark: () => ({
    ask: (mask) => mask.fill(new Path2D(MARK_TOP)),
    answer: (mask) => mask.fill(new Path2D(MARK_BOTTOM)),
  }),
  code: () => ({
    ask: stroke([
      [40.5, 1],
      [29.5, 39],
    ]),
    answer: stroke(
      [
        [21, 4],
        [5, 20],
        [21, 36],
      ],
      [
        [49, 4],
        [65, 20],
        [49, 36],
      ]
    ),
  }),
  chat: () => ({
    ask: area("M8 0H40V14H20L12 21V14H8Z"),
    answer: area("M24 18H64V36H60V43L52 36H24Z"),
  }),
  inbox: () => ({
    ask: area("M31 0H39V11H46L35 22L24 11H31Z"),
    answer: thin(
      [
        [9, 20],
        [9, 38],
        [61, 38],
        [61, 20],
      ],
      [
        [9, 24],
        [24, 24],
        [29, 31],
        [41, 31],
        [46, 24],
        [61, 24],
      ]
    ),
  }),
  bag: () => ({
    ask: thin([
      [27, 11],
      [27, 2],
      [43, 2],
      [43, 11],
    ]),
    answer: area("M17 12H53L57 42H13Z"),
  }),
  calendar: () => ({
    ask: boxes([41, 27, 8, 8]),
    answer: both(
      boxes([13, 2, 44, 10], [20, 17, 8, 6], [31, 17, 8, 6], [42, 17, 8, 6]),
      boxes([20, 28, 8, 6], [31, 28, 8, 6]),
      thin([
        [15, 4],
        [15, 40],
        [55, 40],
        [55, 4],
      ])
    ),
  }),
  flow: () => ({
    ask: boxes([2, 12, 18, 16]),
    answer: both(
      boxes([48, -2, 20, 15], [48, 27, 20, 15]),
      thin(
        [
          [20, 20],
          [35, 20],
        ],
        [
          [48, 5.5],
          [35, 5.5],
          [35, 34.5],
          [48, 34.5],
        ]
      )
    ),
  }),
  look: () => ({
    ask: area("M34 0A20 20 0 0 0 34 40Z"),
    answer: area("M37 0A20 20 0 0 1 37 40Z"),
  }),
  bars: () => ({
    ask: boxes([53, 0, 10, 40]),
    answer: boxes([7, 26, 10, 14], [22, 17, 10, 23], [38, 9, 10, 31]),
  }),
  page: () => ({
    ask: boxes([26, 20, 18, 4.5]),
    answer: both(
      thin([
        [18, -2],
        [18, 42],
        [52, 42],
        [52, 8],
        [42, -2],
        [16, -2],
      ]),
      boxes([26, 10, 10, 4.5], [26, 30, 18, 4.5])
    ),
  }),
  check: () => ({
    ask: stroke([
      [11, 18],
      [27, 34],
    ]),
    answer: stroke([
      [27, 39],
      [62, 2],
    ]),
  }),
  switch: () => ({
    ask: (mask) => {
      mask.beginPath()
      mask.arc(50, 20, 11, 0, 7)
      mask.fill()
    },
    answer: (mask) => {
      mask.beginPath()
      mask.roundRect(3, 3, 64, 34, 17)
      mask.moveTo(64, 20)
      mask.arc(50, 20, 14, 0, Math.PI * 2, true)
      mask.fill("evenodd")
    },
  }),
}
const FEW: readonly Shape[] = ["mark", "code"]

const REST = 0
const ASK = 1
const ANSWER = 2
type Tone = typeof REST | typeof ASK | typeof ANSWER
type Look = { size: number; tone: Tone }
type Point = {
  x: number
  y: number
  seed: number
  looks: Record<Shape, Look>
  now: Look
  from: Look
}

/**
 * A halftone of tiny half marks with a shape standing in it. The question's
 * half arrives first and the answer's half closes it. A change of shape
 * sweeps across; the pointer presses a soft bump into it.
 */
export function GlyphField({
  shape = "mark",
  shapes = FEW,
  tones,
  centre = 0.74,
  size = 0.42,
  level = 0.5,
}: {
  shape?: Shape
  /** Every shape it may turn into. */
  shapes?: readonly Shape[]
  /** The colours of the ground, the question and the answer. */
  tones: readonly [string, string, string]
  /** Where the shape stands across a wide canvas, and how wide it is. */
  centre?: number
  size?: number
  /** How far down the shapes stand. The mark always keeps the middle. */
  level?: number
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const turn = useRef<(to: Shape) => void>(null)
  const wanted = useRef(shape)
  const [ground, ask, answer] = tones

  useEffect(() => {
    wanted.current = shape
    turn.current?.(shape)
  }, [shape])

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const still = prefersStill()
    let page: ReturnType<typeof fit> = null
    let stamps: ReturnType<typeof makeStamp>[] = []
    let points: Point[] = []
    let frame = 0
    let since = 0
    let opening = true
    let visible = false
    let to = wanted.current
    const pointer = { x: -999, y: -999, power: 0, target: 0 }

    const measure = () => {
      page = fit(canvas)
      if (!page) return
      const { width, height, dpr } = page
      stamps = [ground, ask, answer].map((color) => makeStamp(color, dpr))
      // On a phone the field is a band of its own, so the shape is centred.
      const narrow = width < 700
      const middle = narrow ? 0.5 : centre
      // One pixel of the mask is one grain, so many shapes cost little.
      const across = Math.ceil(width / GRAIN)
      const down = Math.ceil(height / GRAIN)
      const read = (pen: Pen, middleY: number) => {
        const tall = height * middleY * 1.32
        const wide = Math.min(width * (narrow ? 0.76 : size), (tall * 70) / 40)
        const scale = wide / 70
        const off = document.createElement("canvas")
        off.width = across
        off.height = down
        const mask = off.getContext("2d", { willReadFrequently: true })!
        mask.setTransform(
          scale / GRAIN,
          0,
          0,
          scale / GRAIN,
          (width * middle - wide / 2) / GRAIN,
          (height * middleY - 20 * scale) / GRAIN
        )
        pen(mask)
        return mask.getImageData(0, 0, across, down).data
      }
      const masks = shapes.map((name) => {
        const parts = SHAPES[name]()
        const stands = name === "mark" ? 0.5 : level
        return {
          name,
          ask: read(parts.ask, stands),
          answer: read(parts.answer, stands),
        }
      })

      points = []
      for (let y = GRAIN / 2; y < height; y += GRAIN) {
        for (let x = GRAIN / 2; x < width; x += GRAIN) {
          const at =
            (Math.floor(y / GRAIN) * across + Math.floor(x / GRAIN)) * 4 + 3
          const away = smooth((x / width - (middle - 0.44)) / 0.5)
          const looks = {} as Record<Shape, Look>
          let any = away * 2.6 >= 0.5
          for (const mask of masks) {
            const tone =
              mask.ask[at]! > 110 ? ASK : mask.answer[at]! > 110 ? ANSWER : REST
            any ||= tone !== REST
            looks[mask.name] = { size: tone ? 9 : 2.6 * away, tone }
          }
          if (!any) continue
          const look = opening ? { size: 0, tone: looks[to].tone } : looks[to]
          points.push({
            x,
            y,
            seed: ((x * 7 + y * 13) % 97) / 97,
            looks,
            now: { ...look },
            from: { ...look },
          })
        }
      }
    }

    const draw = (time: number) => {
      frame = 0
      if (!page) return
      const { ctx, width, height } = page
      since ||= time
      const t = still ? 9 : (time - since) / 1000
      pointer.power += (pointer.target - pointer.power) * 0.12
      ctx.clearRect(0, 0, width, height)
      for (const p of points) {
        const goal = p.looks[to]
        const wait = opening
          ? p.seed * 0.5 + (goal.tone === ANSWER ? 0.75 : 0.1)
          : (p.x / width) * 0.45 + p.seed * 0.12
        const k = smooth((t - wait) / (opening ? 0.9 : 0.55))
        if (p.from.tone === goal.tone) {
          p.now.size = p.from.size + (goal.size - p.from.size) * k
        } else {
          // It closes in one colour and opens in the other.
          p.now.size =
            k < 0.5 ? p.from.size * (1 - k * 2) : goal.size * (k * 2 - 1)
          p.now.tone = k < 0.5 ? p.from.tone : goal.tone
        }
        const near = pointer.power
          ? clamp(1 - Math.hypot(p.x - pointer.x, p.y - pointer.y) / 130)
          : 0
        stamps[p.now.tone]!(
          ctx,
          p.x,
          p.y,
          p.now.size + near * near * pointer.power * (p.now.tone ? 2.5 : 5)
        )
      }
      const settled = t > 2.4 && Math.abs(pointer.target - pointer.power) < 0.01
      if (settled) opening = false
      if (visible && !settled) frame = requestAnimationFrame(draw)
    }
    const wake = () => {
      if (!frame && visible) frame = requestAnimationFrame(draw)
    }

    turn.current = (next) => {
      if (next === to) return
      to = next
      opening = false
      since = 0
      for (const p of points) p.from = { ...p.now }
      wake()
    }

    const host = canvas.parentElement!
    const move = (event: PointerEvent) => {
      if (still || event.pointerType === "touch") return
      const box = canvas.getBoundingClientRect()
      pointer.x = event.clientX - box.left
      pointer.y = event.clientY - box.top
      pointer.target = 1
      pointer.power = Math.max(pointer.power, 0.02)
      wake()
    }
    const leave = () => {
      pointer.target = 0
      wake()
    }

    const sized = new ResizeObserver(() => {
      measure()
      wake()
    })
    sized.observe(canvas)
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry!.isIntersecting
      wake()
    })
    seen.observe(canvas)
    host.addEventListener("pointermove", move)
    host.addEventListener("pointerleave", leave)
    return () => {
      cancelAnimationFrame(frame)
      turn.current = null
      sized.disconnect()
      seen.disconnect()
      host.removeEventListener("pointermove", move)
      host.removeEventListener("pointerleave", leave)
    }
  }, [answer, ask, centre, ground, level, shapes, size])

  return <canvas aria-hidden="true" className="gx-field" ref={ref} />
}
