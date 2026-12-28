import { MARK_BOTTOM } from "./mark"

/** Everything drawn on the page is made of one grain: half of the mark. */
export const GRAIN = 9

const STEPS = 2 // sizes per pixel

/**
 * The grain in one colour, drawn once per size and stamped from then on.
 * Filling the path thousands of times a frame is what makes canvases slow.
 */
export const makeStamp = (color: string, dpr: number) => {
  const cache = new Map<number, HTMLCanvasElement>()
  const path = new Path2D(MARK_BOTTOM)
  return (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number
  ) => {
    const key = Math.round(size * STEPS)
    if (key < 1) return
    let stamp = cache.get(key)
    const wide = key / STEPS
    if (!stamp) {
      stamp = document.createElement("canvas")
      stamp.width = Math.ceil(wide * dpr) + 2
      stamp.height = Math.ceil(wide * dpr) + 2
      const pen = stamp.getContext("2d")!
      const k = (wide * dpr) / 70
      // Half the mark is 48 by 40 units; stretched, it fills its cell.
      pen.setTransform(k * 1.4, 0, 0, k * 1.65, 1, 1)
      pen.fillStyle = color
      pen.fill(path)
      cache.set(key, stamp)
    }
    const w = stamp.width / dpr
    const h = stamp.height / dpr
    ctx.drawImage(stamp, x - w / 2, y - h / 2, w, h)
  }
}

export const clamp = (n: number) => Math.min(1, Math.max(0, n))
export const smooth = (n: number) => {
  const t = clamp(n)
  return t * t * (3 - 2 * t)
}

/** Sizes a canvas to its box and hands back a pen in CSS pixels. */
export const fit = (canvas: HTMLCanvasElement) => {
  const box = canvas.getBoundingClientRect()
  const width = Math.round(box.width)
  const height = Math.round(box.height)
  const ctx = canvas.getContext("2d")
  if (!width || !height || !ctx) return null
  const dpr = Math.min(devicePixelRatio || 1, 2)
  canvas.width = width * dpr
  canvas.height = height * dpr
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  return { ctx, width, height, dpr }
}
