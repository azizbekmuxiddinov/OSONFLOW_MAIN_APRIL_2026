import { useEffect, useRef, type RefObject } from "react"

export const prefersStill = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches

/**
 * Calls back with where an element is, at most once a frame, while the page
 * scrolls or resizes.
 */
export const useScroll = <T extends HTMLElement>(
  ref: RefObject<T | null>,
  read: (el: T, box: DOMRect) => void
) => {
  const latest = useRef(read)
  useEffect(() => {
    latest.current = read
  })
  useEffect(() => {
    let frame = 0
    const run = () => {
      frame = 0
      const el = ref.current
      if (!el) return
      const box = el.getBoundingClientRect()
      // A screen away on either side there is nothing to see.
      if (box.bottom < -innerHeight || box.top > innerHeight * 2) return
      latest.current(el, box)
    }
    const ask = () => {
      frame ||= requestAnimationFrame(run)
    }
    run()
    addEventListener("scroll", ask, { passive: true })
    addEventListener("resize", ask)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener("scroll", ask)
      removeEventListener("resize", ask)
    }
  }, [ref])
}

export const clamp = (value: number) => Math.min(1, Math.max(0, value))

/** Progress through part of a longer run, eased to settle at its end. */
export const span = (p: number, from: number, to: number) =>
  1 - (1 - clamp((p - from) / (to - from))) ** 3
