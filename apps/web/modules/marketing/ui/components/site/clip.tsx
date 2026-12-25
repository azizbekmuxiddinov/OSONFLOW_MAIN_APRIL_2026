"use client"

import { useEffect, useRef, useState } from "react"
import { PauseIcon, PlayIcon } from "lucide-react"

import { useLanguage } from "@/lib/i18n/language-provider"
import { prefersStill } from "./use-scroll"

/**
 * A short film of the real product, in the reader's language. Nothing loads
 * until it is about a screen away, it plays only while it can be seen, and
 * once paused by hand it stays paused.
 */
export function Clip({ name, about }: { name: string; about: string }) {
  const { language } = useLanguage()
  const ref = useRef<HTMLVideoElement>(null)
  const held = useRef(false)
  const [cut, setCut] = useState<"" | "-phone" | null>(null)
  const [playing, setPlaying] = useState(false)
  const file =
    cut === null ? undefined : `/landing/clips/${name}-${language}${cut}`

  useEffect(() => {
    const video = ref.current
    if (!video) return
    held.current ||= prefersStill()
    const narrow = matchMedia("(max-width: 699px)")
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry!.isIntersecting) return
        near.disconnect()
        setCut(narrow.matches ? "-phone" : "")
      },
      { rootMargin: "100% 0px" }
    )
    near.observe(video)
    const pick = () => setCut((now) => now && (narrow.matches ? "-phone" : ""))
    narrow.addEventListener("change", pick)
    return () => {
      near.disconnect()
      narrow.removeEventListener("change", pick)
    }
  }, [])

  useEffect(() => {
    const video = ref.current
    if (!video || !file) return
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry!.isIntersecting) video.pause()
        else if (!held.current) video.play().catch(() => {})
      },
      { threshold: 0.4 }
    )
    seen.observe(video)
    return () => seen.disconnect()
  }, [file])

  const toggle = () => {
    const video = ref.current
    if (!video) return
    held.current = !video.paused
    if (video.paused) video.play().catch(() => {})
    else video.pause()
  }

  return (
    <div className="gx-clip">
      <video
        aria-label={about}
        key={file}
        loop
        muted
        onPause={() => setPlaying(false)}
        onPlay={() => setPlaying(true)}
        playsInline
        poster={file && `${file}.jpg`}
        preload="none"
        ref={ref}
        src={file && `${file}.mp4`}
      />
      <button
        aria-label={playing ? "Pause the clip" : "Play the clip"}
        onClick={toggle}
        type="button"
      >
        {playing ? <PauseIcon /> : <PlayIcon />}
      </button>
    </div>
  )
}
