"use client"

import { useState } from "react"

import { FAQ } from "../../../lib/site-copy"

/** Six questions. Opening one lays its answer beside it, along the seam. */
export function Questions() {
  const [on, setOn] = useState(0)
  return (
    <ul className="faq">
      {FAQ.map(({ id, q, a }, i) => (
        <li data-open={on === i || undefined} key={id}>
          <h3>
            <button
              aria-controls={id}
              aria-expanded={on === i}
              onClick={() => setOn(on === i ? -1 : i)}
              type="button"
            >
              {q}
            </button>
          </h3>
          <div className="faq__a" id={id} inert={on !== i}>
            <p>{a}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}
