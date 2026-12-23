"use client"

import { useState } from "react"
import Image from "next/image"

import { useLanguage } from "@/lib/i18n/language-provider"
import { TOOLS } from "../../../lib/site-copy"

/** Ten slices cut at the mark's angle. The open one says what Osonflow does there. */
export function Tools() {
  const { t } = useLanguage()
  const [on, setOn] = useState(0)

  return (
    <ul className="slices" translate="no">
      {TOOLS.map(([tool, file, line], i) => (
        <li data-open={on === i || undefined} key={tool}>
          <button
            aria-expanded={on === i}
            aria-label={tool}
            onClick={() => setOn(i)}
            type="button"
          >
            <span className="slices__logo">
              <Image
                alt=""
                height={72}
                src={`/landing/assets/integrations/${file}`}
                unoptimized={file.endsWith("svg")}
                width={72}
              />
            </span>
          </button>
          {on === i ? (
            <p aria-live="polite">{t(line).replace("{tool}", tool)}</p>
          ) : null}
        </li>
      ))}
    </ul>
  )
}
