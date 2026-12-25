"use client"

import { useRef, useState } from "react"

import { useLanguage } from "@/lib/i18n/language-provider"
import { CLIP_TIMES, type StepClip } from "./clip-times"

/** Which written step a clip is showing, and how to jump to one. */
export function useClipSteps(name: StepClip) {
  const { language } = useLanguage()
  const video = useRef<HTMLVideoElement>(null)
  const [step, setStep] = useState(0)
  const [done, setDone] = useState(0)

  const starts = (clip: HTMLVideoElement): readonly number[] =>
    CLIP_TIMES[name][language][
      clip.currentSrc.includes("-phone.") ? "phone" : "wide"
    ]

  const onTime = (clip: HTMLVideoElement) => {
    const times = starts(clip)
    const now = clip.currentTime
    const at = times.filter((time) => now >= time).length - 1
    const from = times[at] ?? 0
    const to = times[at + 1] ?? (clip.duration || from + 1)
    setStep(at)
    setDone(Math.min(1, Math.max(0, (now - from) / (to - from))))
  }

  const jump = (index: number) => {
    const clip = video.current
    if (!clip) return
    clip.currentTime = starts(clip)[index] ?? 0
    setStep(index)
    setDone(0)
    clip.play().catch(() => {})
  }

  return { video, step, done, onTime, jump }
}
