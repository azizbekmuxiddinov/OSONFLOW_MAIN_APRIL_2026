"use client"

import { useRef } from "react"
import Link from "next/link"

import { appPath } from "@/lib/urls"
import { Half, Lock } from "./lock"
import { prefersStill, span, useScroll } from "./use-scroll"

/** The pieces that came apart on the first screen close here. The second is the button. */
export function Ending() {
  const ref = useRef<HTMLElement>(null)
  useScroll(ref, (el, box) => {
    const p = prefersStill() ? 1 : (innerHeight - box.top) / box.height
    el.style.setProperty("--apart", (1 - span(p, 0.2, 0.92)).toFixed(4))
  })
  return (
    <section className="last" id="cta" ref={ref}>
      <div className="wrap">
        <Lock>
          <Half side="top" tone="white">
            <h2 className="half__say">The writing is already done.</h2>
          </Half>
          <Half side="bottom" tone="ask">
            <Link className="half__say last__go" href={appPath("/sign-up")}>
              Start free
            </Link>
          </Half>
        </Lock>
      </div>
    </section>
  )
}
