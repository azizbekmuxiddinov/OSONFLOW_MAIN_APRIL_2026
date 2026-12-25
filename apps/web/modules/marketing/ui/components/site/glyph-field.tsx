"use client"

import { useEffect, useRef } from "react"

import { clamp, fit, GRAIN, makeStamp, smooth } from "./glyphs"
import { MARK_BOTTOM, MARK_TOP } from "./mark"
import { prefersStill } from "./use-scroll"

export type Shape = "mark" | "code"

type Pen = (mask: CanvasRenderingContext2D) => void
const stroke =
  (...lines: [number, number][][]): Pen =>
  (mask) => {
    mask.lineWidth = 7.5
    for (const line of lines) {
      mask.beginPath()
      line.forEach(([x, y], i) => (i ? mask.lineTo(x, y) : mask.moveTo(x, y)))
      mask.stroke()
    }
  }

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
}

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
  tones,
  centre = 0.74,
  size = 0.42,
}: {
  shape?: Shape
  /** The colours of the ground, the question and the answer. */
  tones: readonly [string, string, string]
  /** Where the shape stands across a wide canvas, and how wide it is. */
  centre?: number
  size?: number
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
      const wide = Math.min(
        width * (narrow ? 0.76 : size),
        (height * 0.66 * 70) / 40
      )
      const scale = wide / 70
      const read = (pen: Pen) => {
        const off = document.createElement("canvas")
        off.width = width
        off.height = height
        const mask = off.getContext("2d", { willReadFrequently: true })!
        mask.setTransform(
          scale,
          0,
          0,
          scale,
          width * middle - wide / 2,
          height / 2 - 20 * scale
        )
        pen(mask)
        return mask.getImageData(0, 0, width, height).data
      }
      const names = Object.keys(SHAPES) as Shape[]
      const masks = names.map((name) => {
        const parts = SHAPES[name]()
        return { name, ask: read(parts.ask), answer: read(parts.answer) }
      })

      points = []
      for (let y = GRAIN / 2; y < height; y += GRAIN) {
        for (let x = GRAIN / 2; x < width; x += GRAIN) {
          const at = (Math.floor(y) * width + Math.floor(x)) * 4 + 3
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
  }, [answer, ask, centre, ground, size])

  return <canvas aria-hidden="true" className="gx-field" ref={ref} />
}
