"use client"

import { useState } from "react"
import Image from "next/image"

import { useLanguage } from "@/lib/i18n/language-provider"
import { TOOLS } from "../../../lib/site-copy"

/** Ten tools in a table. The one pointed at says what Osonflow does there. */
export function Tools() {
  const { t } = useLanguage()
  const [on, setOn] = useState(0)
  const [name, , line] = TOOLS[on]!

  return (
    <>
      <ul className="gx-tools" translate="no">
        {TOOLS.map(([tool, file], i) => (
          <li key={tool}>
            <button
              aria-pressed={on === i}
              onClick={() => setOn(i)}
              onFocus={() => setOn(i)}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") setOn(i)
              }}
              type="button"
            >
              <Image
                alt=""
                height={28}
                src={`/landing/assets/integrations/${file}`}
                unoptimized
                width={28}
              />
              <span>{tool}</span>
            </button>
          </li>
        ))}
      </ul>
      <p aria-live="polite" className="gx-tools__line" translate="no">
        <span key={name}>{t(line).replace("{tool}", name)}</span>
      </p>
    </>
  )
}
