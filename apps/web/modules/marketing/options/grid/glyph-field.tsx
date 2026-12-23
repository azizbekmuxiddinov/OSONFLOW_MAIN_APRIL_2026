"use client"

import { useEffect, useRef } from "react"

import { MARK_BOTTOM, MARK_TOP } from "../shared/mark"
import { prefersStill } from "../shared/motion"

const STEP = 9
const clamp = (n: number) => Math.max(0, Math.min(1, n))
const smooth = (n: number) => {
  const t = clamp(n)
  return t * t * (3 - 2 * t)
}

/**
 * A halftone made of tiny Osonflow glyphs (the lower half of the mark). It
 * opens as scattered specks that gather into the mark, then rests as a quiet
 * field with the mark standing in it. The pointer presses a soft bump into it.
 */
export function GlyphField({
  className,
  color,
  centre = 0.74,
  size = 0.42,
}: {
  className?: string
  color: string
  /** Where the mark sits across the canvas, and how wide it is. */
  centre?: number
  size?: number
}) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return
    const still = prefersStill()
    const glyph = new Path2D(MARK_BOTTOM)
    const mark = new Path2D(MARK_TOP)
    mark.addPath(glyph)

    let width = 0
    let height = 0
    let frame = 0
    let began = 0
    let visible = false
    let points: { x: number; y: number; rest: number; seed: number }[] = []
    const pointer = { x: -999, y: -999, power: 0, target: 0 }

    const measure = () => {
      const box = canvas.getBoundingClientRect()
      width = Math.round(box.width)
      height = Math.round(box.height)
      if (!width || !height) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = width * dpr
      canvas.height = height * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      // On a phone the field is a band of its own, so the mark is centred.
      const narrow = width < 700
      const middle = narrow ? 0.5 : centre
      const markWidth = Math.min(
        width * (narrow ? 0.7 : size),
        (height * 0.62 * 70) / 40
      )
      const scale = markWidth / 70
      const left = width * middle - markWidth / 2
      const top = height / 2 - 20 * scale
      const off = document.createElement("canvas")
      off.width = width
      off.height = height
      const mask = off.getContext("2d", { willReadFrequently: true })!
      mask.setTransform(scale, 0, 0, scale, left, top)
      mask.fill(mark)
      const data = mask.getImageData(0, 0, width, height).data

      points = []
      for (let y = STEP / 2; y < height; y += STEP) {
        for (let x = STEP / 2; x < width; x += STEP) {
          const inside = data[(Math.floor(y) * width + Math.floor(x)) * 4 + 3]!
          const away = smooth((x / width - (middle - 0.42)) / 0.55)
          const rest = inside > 110 ? 8.4 : 3.1 * away
          if (rest < 0.7) continue
          points.push({ x, y, rest, seed: ((x * 7 + y * 13) % 97) / 97 })
        }
      }
    }

    const draw = (now: number) => {
      frame = 0
      if (!began) began = now
      const t = still ? 9 : (now - began) / 1000
      pointer.power += (pointer.target - pointer.power) * 0.12
      ctx.clearRect(0, 0, width, height)
      ctx.fillStyle = color
      for (const p of points) {
        const arrive = smooth((t - 0.15 - p.seed * 0.7) / 1.1)
        const near = clamp(
          1 - Math.hypot(p.x - pointer.x, p.y - pointer.y) / 130
        )
        const s = p.rest * arrive + near * near * pointer.power * 4
        if (s < 0.5) continue
        const k = Math.min(s, STEP) / 70
        ctx.save()
        ctx.translate(p.x - 35 * k, p.y - 20 * k * 1.5)
        ctx.scale(k, k * 1.5)
        ctx.fill(glyph)
        ctx.restore()
      }
      const settled = t > 2.2 && Math.abs(pointer.target - pointer.power) < 0.01
      if (visible && !settled) frame = requestAnimationFrame(draw)
    }
    const wake = () => {
      if (!frame && visible) frame = requestAnimationFrame(draw)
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
      sized.disconnect()
      seen.disconnect()
      host.removeEventListener("pointermove", move)
      host.removeEventListener("pointerleave", leave)
    }
  }, [centre, color, size])

  return <canvas aria-hidden="true" className={className} ref={ref} />
}
