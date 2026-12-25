"use client"

import { useEffect, useRef, useState, type CSSProperties } from "react"

import { Digits } from "./digits"
import { fit, makeStamp } from "./glyphs"
import { Btn } from "./parts"
import { prefersStill } from "./use-scroll"

const CHATS = { min: 5, max: 100, step: 5 }
const MINUTES = { min: 1, max: 10, step: 1 }
const DAYS = 30
const hoursOf = (chats: number, minutes: number) =>
  Math.round((chats * minutes * DAYS) / 60)
const MOST = hoursOf(CHATS.max, MINUTES.max)

/** One mark for every hour. They arrive and leave from the end of the row. */
function Marks({ count }: { count: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const aim = useRef<(count: number) => void>(null)
  const wanted = useRef(count)

  useEffect(() => {
    wanted.current = count
    aim.current?.(count)
  }, [count])

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const still = prefersStill()
    let page: ReturnType<typeof fit> = null
    let stamp: ReturnType<typeof makeStamp> | null = null
    let frame = 0
    let last = 0
    let shown = still ? wanted.current : 0
    let seen = false

    const draw = (now: number) => {
      frame = 0
      if (!page || !stamp) return
      const { ctx, width, height } = page
      const passed = Math.min(50, now - (last || now))
      last = now
      const gap = wanted.current - shown
      shown =
        still || Math.abs(gap) < 0.05
          ? wanted.current
          : shown + gap * (1 - Math.exp(-passed / 140))
      // The largest cell that still leaves room for the most hours.
      let cell = Math.floor(Math.sqrt((width * height) / MOST))
      while (Math.floor(width / cell) * Math.floor(height / cell) < MOST) cell--
      const across = Math.floor(width / cell)
      ctx.clearRect(0, 0, width, height)
      for (let i = 0; i < shown; i++) {
        const size = Math.min(1, shown - i) * cell * 0.86
        const x = ((i % across) + 0.5) * cell
        const y = (Math.floor(i / across) + 0.5) * cell
        stamp(ctx, x, y, size)
      }
      if (shown !== wanted.current) frame = requestAnimationFrame(draw)
      else last = 0
    }
    const wake = () => {
      if (!frame && (seen || still)) frame = requestAnimationFrame(draw)
    }
    aim.current = wake

    const sized = new ResizeObserver(() => {
      page = fit(canvas)
      if (page) stamp = makeStamp("#17171c", page.dpr)
      wake()
    })
    sized.observe(canvas)
    const reached = new IntersectionObserver(
      ([entry]) => {
        if (!entry!.isIntersecting) return
        seen = true
        wake()
      },
      { threshold: 0.3 }
    )
    reached.observe(canvas)
    return () => {
      cancelAnimationFrame(frame)
      aim.current = null
      sized.disconnect()
      reached.disconnect()
    }
  }, [])

  return <canvas aria-hidden="true" ref={ref} />
}

const Dial = ({
  id,
  label,
  value,
  range,
  onChange,
}: {
  id: string
  label: string
  value: number
  range: typeof CHATS
  onChange: (value: number) => void
}) => (
  <div className="gx-dial">
    <label htmlFor={id}>{label}</label>
    <output htmlFor={id} translate="no">
      {value}
    </output>
    <input
      id={id}
      {...range}
      onChange={(event) => onChange(Number(event.target.value))}
      style={
        {
          "--at": `${((value - range.min) / (range.max - range.min)) * 100}%`,
        } as CSSProperties
      }
      type="range"
      value={value}
    />
  </div>
)

/** The visitor's own arithmetic: what answering by hand costs their team. */
export function Hours() {
  const [chats, setChats] = useState(40)
  const [minutes, setMinutes] = useState(5)
  const hours = hoursOf(chats, minutes)
  return (
    <section className="gx-sec gx-hours" id="hours">
      <div className="gx-rail">
        <div className="gx-hours__ask">
          <h2>How long do you spend answering?</h2>
          <div>
            <Dial
              id="hours-chats"
              label="Chats a day"
              onChange={setChats}
              range={CHATS}
              value={chats}
            />
            <Dial
              id="hours-minutes"
              label="Minutes for each"
              onChange={setMinutes}
              range={MINUTES}
              value={minutes}
            />
          </div>
        </div>
        <div className="gx-hours__sum">
          <p>
            <Digits value={hours} />
            <span>Hours a month</span>
          </p>
          <div>
            <p>
              Osonflow takes the chats your pages can already answer. The rest
              still reach your team.
            </p>
            <Btn href="#experience">Try it on your website</Btn>
          </div>
        </div>
        <figure>
          <Marks count={hours} />
          <figcaption>Each mark is one hour.</figcaption>
        </figure>
      </div>
    </section>
  )
}
