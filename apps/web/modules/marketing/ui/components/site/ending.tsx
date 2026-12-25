"use client"

import { appPath } from "@/lib/urls"
import { GlyphField } from "./glyph-field"
import { Btn } from "./parts"

const TONES = ["#7a55ff", "#ff8fc6", "#ffffff"] as const

export const Ending = () => (
  <section className="gx-sec gx-sec--blue" id="cta">
    <div className="gx-rail gx-end">
      <GlyphField centre={0.76} size={0.36} tones={TONES} />
      <div>
        <h2>Give it your website tonight</h2>
        <p>The Starter plan is free, and you can stay on it.</p>
        <Btn href={appPath("/sign-up")} tone="white">
          Start free
        </Btn>
      </div>
    </div>
  </section>
)
