"use client"

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import { useLanguage } from "@/lib/i18n/language-provider"
import { prefersStill } from "./use-scroll"

const clamp = (n: number) => Math.min(100, Math.max(0, n))

/** Near either edge the grip slides inward, so it is never cut in half. */
const tuck = (at: number) =>
  at < 8 ? 24 - at * 3 : at > 92 ? (92 - at) * 3 : 0

/** One side, in the reader's language and cut for their screen. */
const Shot = ({
  side,
  alt,
  cut,
}: {
  side: "before" | "after"
  alt: string
  cut?: number
}) => {
  const { language, t } = useLanguage()
  const file = `/landing/compare/${side}-${language}`
  return (
    <picture
      style={
        cut === undefined ? undefined : { clipPath: `inset(0 0 0 ${cut}%)` }
      }
    >
      <source media="(max-width: 699px)" srcSet={`${file}-phone.webp`} />
      <img
        alt={t(alt)}
        decoding="async"
        draggable={false}
        height={1400}
        loading="lazy"
        src={`${file}.webp`}
        translate="no"
        width={2240}
      />
    </picture>
  )
}

/**
 * Two photographs of the real inbox after the same night, one over the other.
 * It opens on the unanswered one and draws the line across once. After Compare
 * Slider by Dice UI (21st.dev/@diceui/components/compare-slider); a finger
 * moving up or down still scrolls the page.
 */
export function Compare() {
  const { t } = useLanguage()
  const ref = useRef<HTMLDivElement>(null)
  const grip = useRef<{ x: number; held: boolean } | null>(null)
  const touched = useRef(false)
  const [at, setAt] = useState(100)
  const [held, setHeld] = useState(false)

  useEffect(() => {
    const box = ref.current
    if (!box) return
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry!.isIntersecting) return
        seen.disconnect()
        if (!touched.current) setAt(innerWidth < 700 ? 50 : 36)
      },
      { threshold: prefersStill() ? 0 : 0.35 }
    )
    seen.observe(box)
    return () => seen.disconnect()
  }, [])

  const put = (value: number) => {
    touched.current = true
    setAt(clamp(value))
  }
  const under = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    return ((event.clientX - box.left) / box.width) * 100
  }
  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button) return
    grip.current = { x: event.clientX, held: false }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const from = grip.current
    if (!from) return
    // A few pixels tell a drag from a tap, or from the start of a scroll.
    if (!from.held && Math.abs(event.clientX - from.x) < 4) return
    from.held = true
    setHeld(true)
    put(under(event))
  }
  const up = (event: PointerEvent<HTMLDivElement>) => {
    if (grip.current && !grip.current.held && event.type === "pointerup")
      put(under(event))
    grip.current = null
    setHeld(false)
  }
  const key = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 10 : 2
    const to = {
      ArrowLeft: at - step,
      ArrowDown: at - step,
      ArrowRight: at + step,
      ArrowUp: at + step,
      PageDown: at - 10,
      PageUp: at + 10,
      Home: 0,
      End: 100,
    }[event.key]
    if (to === undefined) return
    event.preventDefault()
    put(to)
  }

  return (
    <div className="gx-compare">
      <div className="gx-compare__sides">
        <button
          aria-pressed={at === 100}
          data-on={at > 4 || undefined}
          onClick={() => put(100)}
          type="button"
        >
          Without Osonflow
        </button>
        <button
          aria-pressed={at === 0}
          data-on={at < 96 || undefined}
          onClick={() => put(0)}
          type="button"
        >
          With Osonflow
        </button>
      </div>
      <div
        className="gx-compare__view"
        data-held={held || undefined}
        onPointerCancel={up}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        ref={ref}
      >
        <Shot
          alt="The inbox without Osonflow: eight customers wrote overnight and nobody has answered."
          side="before"
        />
        <Shot
          alt="The same inbox with Osonflow: seven are answered and one is waiting for a person."
          cut={at}
          side="after"
        />
        <div
          className="gx-compare__line"
          style={{ transform: `translateX(${at}%)` }}
        >
          <span
            aria-label={t("Compare the two inboxes")}
            aria-orientation="horizontal"
            aria-valuemax={100}
            aria-valuemin={0}
            aria-valuenow={Math.round(at)}
            onKeyDown={key}
            role="slider"
            style={{ transform: `translateX(${tuck(at)}px)` }}
            tabIndex={0}
          >
            <ChevronLeftIcon aria-hidden="true" />
            <ChevronRightIcon aria-hidden="true" />
          </span>
        </div>
      </div>
    </div>
  )
}
