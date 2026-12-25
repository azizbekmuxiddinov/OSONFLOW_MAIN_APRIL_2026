"use client"

import { useState } from "react"

/** One place of a number. The old digit leaves as the new one slides in. */
function Digit({ value }: { value: number }) {
  const [now, setNow] = useState({ value, last: value, turn: 0 })
  if (now.value !== value) {
    setNow({ value, last: now.value, turn: now.turn + 1 })
  }
  const way = now.value > now.last ? "up" : "down"
  return (
    <span className="gx-digit" data-way={now.turn ? way : undefined}>
      {now.turn ? <i key={`last-${now.turn}`}>{now.last}</i> : null}
      <b key={now.turn}>{now.value}</b>
    </span>
  )
}

/**
 * A number whose digits blur and slide only where they change. After Animate
 * Digits by Unlumen (21st.dev/@unlumen/components/animate-digits), without its
 * queue, so it keeps up with a dragged slider.
 */
export const Digits = ({ value }: { value: number }) => {
  const digits = [...String(value)].map(Number)
  return (
    <span className="gx-digits" translate="no">
      <span className="sr-only">{value}</span>
      <span aria-hidden="true">
        {digits.map((digit, i) => (
          // Counted from the right, so ones stay ones when a place is added.
          <Digit key={digits.length - i} value={digit} />
        ))}
      </span>
    </span>
  )
}
