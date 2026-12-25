"use client"

import { useEffect, useRef, useState } from "react"
import { Volume2Icon, VolumeXIcon } from "lucide-react"

import { useLanguage } from "@/lib/i18n/language-provider"
import { DEFAULT_WIDGET_SCRIPT_URL } from "@/modules/integrations/constants"
import { Clip } from "./clip"
import { useClipSteps } from "./use-clip-steps"

/** Word for word what was said in the filmed call, in each language. */
const LINES = [
  { who: "ask", text: "Hi, do you deliver on Sundays?" },
  { who: "us", text: "Yes, we deliver every day, including Sundays!" },
  { who: "ask", text: "Oh, great. And how much is it?" },
  {
    who: "us",
    text: "Delivery in Tashkent is 25 000 so'm, free for orders over 500 000 so'm.",
  },
] as const

/**
 * The organization a visitor may really talk to. Every call is paid for by
 * that organization's own AI key, so without it there is only the film.
 */
const LIVE_ORG = process.env.NEXT_PUBLIC_VOICE_DEMO_ORG_ID

const speak = (film: HTMLVideoElement) => {
  film.loop = false
  film.muted = false
  film.currentTime = 0
  return film.play()
}

const hush = (film: HTMLVideoElement) => {
  // Read first: a film that loops never counts as ended.
  const { ended } = film
  film.muted = true
  film.loop = true
  if (ended) film.play().catch(() => {})
}

/**
 * The widget's own voice screen: a real call that was filmed, which can be
 * heard, and a live one if allowed.
 */
export function Voice() {
  const { language } = useLanguage()
  const { video, step, onTime, jump } = useClipSteps("voice")
  const [live, setLive] = useState(false)
  const [heard, setHeard] = useState(false)
  const frame = useRef<HTMLIFrameElement>(null)

  useEffect(() => {
    if (!live) return
    // The widget says so when its own close button is pressed.
    const listen = (event: MessageEvent) => {
      if (
        event.source === frame.current?.contentWindow &&
        event.data?.type === "close"
      )
        setLive(false)
    }
    window.addEventListener("message", listen)
    return () => window.removeEventListener("message", listen)
  }, [live])

  // Heard once from the start, then it goes back to playing silently.
  useEffect(() => {
    const film = video.current
    if (!heard || !film) return
    const over = () => setHeard(false)
    speak(film).catch(over)
    film.addEventListener("ended", over)
    return () => {
      film.removeEventListener("ended", over)
      hush(film)
    }
  }, [heard, language, video])

  return (
    <div className="gx-voice">
      <div className="gx-rail">
        <div className="gx-voice__screen">
          {live && LIVE_ORG ? (
            <iframe
              allow="microphone; autoplay"
              ref={frame}
              src={`${new URL(DEFAULT_WIDGET_SCRIPT_URL).origin}/?${new URLSearchParams(
                { organizationId: LIVE_ORG, mode: "voice", lang: language }
              )}`}
              title="Voice call with Osonflow"
            />
          ) : (
            <Clip
              about="A customer calls the shop from the chat window and Osonflow answers"
              name="voice"
              onTime={onTime}
              shape="phone"
              video={video}
            />
          )}
          <div className="gx-voice__press">
            {live ? null : (
              <button onClick={() => setHeard(!heard)} type="button">
                {heard ? <VolumeXIcon /> : <Volume2Icon />}
                <span>{heard ? "Mute the call" : "Hear the call"}</span>
              </button>
            )}
            {LIVE_ORG ? (
              <button
                onClick={() => {
                  setHeard(false)
                  setLive(!live)
                }}
                type="button"
              >
                <span>{live ? "End the call" : "Talk to it yourself"}</span>
              </button>
            ) : null}
          </div>
          <p>A real call with a sample shop, pauses shortened</p>
        </div>
        <ol>
          {LINES.map(({ who, text }, index) => (
            <li
              data-on={(!live && step === index) || undefined}
              data-who={who}
              key={text}
            >
              <button disabled={live} onClick={() => jump(index)} type="button">
                {who === "ask" ? (
                  <small>Customer</small>
                ) : (
                  <small translate="no">Osonflow</small>
                )}
                <span>{text}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
