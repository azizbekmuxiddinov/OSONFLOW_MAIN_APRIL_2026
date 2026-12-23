"use client"

import { useEffect, useRef, useState } from "react"
import { DicebearAvatar } from "@workspace/ui/components/dicebear-avatar"

import { Half, Lock } from "./lock"

/**
 * The answer that isn't there: the blue piece comes, doesn't fit and leaves.
 * A person's does. Plays once, when it is on screen.
 */
export function Person() {
  const ref = useRef<HTMLDivElement>(null)
  const [seen, setSeen] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        setSeen(true)
        watch.disconnect()
      },
      { threshold: 0.55 }
    )
    watch.observe(el)
    return () => watch.disconnect()
  }, [])

  return (
    <div className="person" data-seen={seen || undefined} ref={ref}>
      <Lock>
        <Half className="person__ask" side="top" tone="ask">
          <p className="half__say">My jacket arrived torn. What now?</p>
        </Half>
        <Half className="person__try" side="bottom" tone="answer">
          <p aria-hidden="true" className="half__say">
            I couldn&apos;t find that, so I&apos;ve asked the team.
          </p>
        </Half>
        <Half className="person__fit" side="bottom" tone="person">
          <DicebearAvatar seed="Nodira" size={72} />
          <p className="half__say">A courier brings you a new one today.</p>
        </Half>
      </Lock>
    </div>
  )
}
