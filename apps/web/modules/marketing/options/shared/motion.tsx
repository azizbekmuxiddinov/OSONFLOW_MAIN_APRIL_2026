"use client"

import {
  useEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react"

export const prefersStill = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches

/**
 * Marks every [data-rise] below the fold as waiting, then shows it once when
 * it arrives. Without JavaScript nothing is ever hidden.
 */
export function useRise(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!root.current || prefersStill()) return
    const items = [...root.current.querySelectorAll<HTMLElement>("[data-rise]")]
    const seen = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          ;(entry.target as HTMLElement).dataset.rise = "in"
          seen.unobserve(entry.target)
        }
      },
      { rootMargin: "0px 0px -12% 0px" }
    )
    for (const item of items) {
      if (item.getBoundingClientRect().top < innerHeight) continue
      item.dataset.rise = "wait"
      seen.observe(item)
    }
    return () => {
      seen.disconnect()
      for (const item of items) item.dataset.rise = "in"
    }
  }, [root])
}

/** Runs `paint` on scroll and resize, at most once a frame. */
export function useScrollFrame(paint: () => void) {
  const latest = useRef(paint)
  useEffect(() => {
    latest.current = paint
  })
  useEffect(() => {
    let frame = 0
    const queue = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        latest.current()
      })
    }
    queue()
    addEventListener("scroll", queue, { passive: true })
    addEventListener("resize", queue)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener("scroll", queue)
      removeEventListener("resize", queue)
    }
  }, [])
}

/** A large line whose words ink in one at a time as it crosses the screen. */
export function InkIn({
  text,
  className,
}: {
  text: string
  className?: string
}) {
  const ref = useRef<HTMLParagraphElement>(null)
  const words = text.split(" ")
  useScrollFrame(() => {
    const el = ref.current
    if (!el) return
    const box = el.getBoundingClientRect()
    const travelled =
      (innerHeight * 0.86 - box.top) / (innerHeight * 0.42 + box.height)
    const lit = prefersStill()
      ? words.length
      : Math.floor(travelled * (words.length + 1))
    ;[...el.children].forEach((word, i) => {
      ;(word as HTMLElement).dataset.lit = String(i < lit)
    })
  })
  return (
    <p className={className} ref={ref}>
      {words.map((word, i) => (
        <span className="ink-word" key={i}>
          {word}{" "}
        </span>
      ))}
    </p>
  )
}

export const vars = (values: Record<string, string | number>) =>
  values as CSSProperties

export type Children = { children: ReactNode }
