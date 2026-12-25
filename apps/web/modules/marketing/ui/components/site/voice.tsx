"use client"

import { useEffect, useRef, useState } from "react"

import { fit, GRAIN, makeStamp } from "./glyphs"
import { prefersStill } from "./use-scroll"

/** One exchange, in seconds: the customer speaks, a breath, the answer. */
const TURNS = [
  { from: 0.3, to: 2.6, who: 0 },
  { from: 3.4, to: 7, who: 1 },
] as const
const LOOP = 8.4
const COLORS = ["#ff8fc6", "#3a04ff"]

const speakerAt = (time: number) => {
  const at = ((time % LOOP) + LOOP) % LOOP
  return TURNS.find(({ from, to }) => at >= from && at < to)
}

/** How loud it is: syllables inside words inside a sentence. */
const loudness = (time: number) => {
  const turn = speakerAt(time)
  if (!turn) return 0
  const at = ((time % LOOP) + LOOP) % LOOP
  const edge = Math.min(1, (at - turn.from) * 5, (turn.to - at) * 5)
  const syllable = Math.abs(Math.sin(at * 9.7 + turn.who * 2))
  const word = 0.45 + 0.55 * Math.abs(Math.sin(at * 2.3 + 1))
  return edge * word * (0.3 + 0.7 * syllable)
}

/** The sound of the exchange, passing by in the same grain as the hero. */
export function Voice() {
  const ref = useRef<HTMLCanvasElement>(null)
  const [who, setWho] = useState<number | null>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const still = prefersStill()
    let page: ReturnType<typeof fit> = null
    let stamps: ReturnType<typeof makeStamp>[] = []
    let frame = 0
    let visible = false

    const draw = (now: number) => {
      frame = 0
      if (!page) return
      const { ctx, width, height } = page
      const time = still ? LOOP - 0.6 : now / 1000
      ctx.clearRect(0, 0, width, height)
      const middle = height / 2
      const rows = Math.floor(middle / GRAIN)
      // Columns are moments: the newest is on the right and drifts left.
      const drift = still ? 0 : (time * 90) % GRAIN
      for (let x = width + GRAIN; x > -GRAIN; x -= GRAIN) {
        const age = (width - x + drift) / 90
        const moment = Math.round((time - age) * 30) / 30
        const tall = Math.max(0.6, loudness(moment) * rows)
        const stamp = stamps[speakerAt(moment)?.who ?? 1]!
        for (let row = 0; row < tall; row++) {
          const size = Math.min(9, (tall - row) * 5) * (1 - (row / rows) * 0.45)
          stamp(ctx, x - drift, middle + row * GRAIN, size)
          if (row) stamp(ctx, x - drift, middle - row * GRAIN, size)
        }
      }
      if (still) return
      setWho(speakerAt(time)?.who ?? null)
      if (visible) frame = requestAnimationFrame(draw)
    }
    const wake = () => {
      if (!frame && (visible || still)) frame = requestAnimationFrame(draw)
    }
    const sized = new ResizeObserver(() => {
      page = fit(canvas)
      if (page) stamps = COLORS.map((color) => makeStamp(color, page!.dpr))
      wake()
    })
    sized.observe(canvas)
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry!.isIntersecting
      wake()
    })
    seen.observe(canvas)
    return () => {
      cancelAnimationFrame(frame)
      sized.disconnect()
      seen.disconnect()
    }
  }, [])

  return (
    <div className="gx-voice">
      <canvas aria-hidden="true" ref={ref} />
      <div className="gx-rail">
        <p data-on={who === 0 || undefined} data-who="ask">
          <small>Customer</small>
          <span>Do you deliver on Sundays?</span>
        </p>
        <p data-on={who === 1 || undefined} data-who="us">
          <small translate="no">Osonflow</small>
          <span>Yes. Couriers work on weekends too.</span>
        </p>
      </div>
    </div>
  )
}
