"use client"

import { useEffect, useRef } from "react"

import { cn } from "@workspace/ui/lib/utils"
import {
  mountVoiceOrb,
  orbBackground,
  type VoiceOrb as Orb,
  type VoiceSound,
} from "@workspace/ui/lib/voice-orb"

const SILENCE: VoiceSound = { level: 0, tone: 0, air: 0 }

/** The voice ball. Give it a size with a class; it is always a circle. */
export const VoiceOrb = ({
  brand,
  sound,
  halo = false,
  className,
}: {
  /** The business's own colour, as a hex value. */
  brand: string
  /** Asked on every frame how the voice sounds; without it the ball rests. */
  sound?: () => VoiceSound
  /** A pale ring outside the ball that opens with each word. */
  halo?: boolean
  className?: string
}) => {
  const canvas = useRef<HTMLCanvasElement>(null)
  const ring = useRef<HTMLSpanElement>(null)
  const orb = useRef<Orb | null>(null)
  const latest = useRef({ brand, sound })

  useEffect(() => {
    latest.current = { brand, sound }
    orb.current?.setBrand(brand)
  }, [brand, sound])

  useEffect(() => {
    if (!canvas.current) return
    orb.current = mountVoiceOrb(
      canvas.current,
      latest.current.brand,
      (level) => {
        if (ring.current)
          ring.current.style.transform = `scale(${1 + level * 0.09})`
      }
    )
    orb.current?.listen(() => latest.current.sound?.() ?? SILENCE)
    return () => {
      orb.current?.destroy()
      orb.current = null
    }
  }, [])

  return (
    <span aria-hidden="true" className={cn("relative block", className)}>
      {halo ? (
        <span
          className="absolute -inset-1.5 rounded-full bg-zinc-950/5"
          ref={ring}
        />
      ) : null}
      <span
        className="absolute inset-0 overflow-hidden rounded-full"
        style={{ background: orbBackground(brand) }}
      >
        <canvas className="block size-full" ref={canvas} />
      </span>
    </span>
  )
}
