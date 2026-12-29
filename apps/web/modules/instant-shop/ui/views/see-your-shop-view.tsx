"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"

import type { ShopLanguage } from "@workspace/ui/lib/shop-window"

import { useLanguage } from "@/lib/i18n/language-provider"
import { appPath } from "@/lib/urls"
import { GlyphField } from "@/modules/marketing/ui/components/site/glyph-field"
import { Btn, Say } from "@/modules/marketing/ui/components/site/parts"
import { SiteFooter } from "@/modules/marketing/ui/components/site/site-footer"
import { SiteFrame } from "@/modules/marketing/ui/components/site/site-frame"
import { SiteHeader } from "@/modules/marketing/ui/components/site/site-header"
import "@/modules/marketing/ui/styles/home.css"

import {
  askServer,
  savedToken,
  type Preview,
  type StartResult,
} from "../../lib/api"
import { previewProblem } from "../../lib/problems"
import { PreviewResult } from "../components/preview-result"
import "../styles/see-your-shop.css"

const TONES = ["#3a04ff", "#ff8fc6", "#3a04ff"] as const
const SHAPES = ["chat"] as const
const LOOK_EVERY_MS = 700
/** Reading takes seconds; after this something is wrong. */
const GIVE_UP_MS = 60_000
const SHOWN_PHOTOS = 8

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms))

const query = () => new URLSearchParams(window.location.search)

/** A shop's address when its footer brought them here. */
const cameFrom = () => query().get("from") ?? undefined

/**
 * Most who come here were sent by a shop or a post in Uzbekistan, on a phone
 * set to English. Whoever chose a language on the site keeps it.
 */
const languageToOpenIn = (): ShopLanguage | null => {
  const isFromSite =
    query().get("from") === "homepage" ||
    document.referrer.startsWith(window.location.origin)

  try {
    if (localStorage.getItem("osonflow-language") || isFromSite) return null
  } catch {
    return null
  }

  const asked = query().get("lang")

  return asked === "uz" || asked === "ru" || asked === "en"
    ? asked
    : navigator.language.toLowerCase().startsWith("ru")
      ? "ru"
      : "uz"
}

const progressText = (preview: Preview | null) => {
  if (!preview?.posts) return "Opening the channel"

  const found =
    preview.found === 1
      ? `${preview.posts} posts read, 1 product found`
      : `${preview.posts} posts read, ${preview.found} products found`

  return preview.step === "names" ? `${found}. Tidying up the names` : found
}

export const SeeYourShopView = () => {
  const { language, setLanguage } = useLanguage()
  const [typed, setTyped] = useState("")
  const [token, setToken] = useState<string | null>(null)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [isWorking, setIsWorking] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  // A newer look makes an older one stop.
  const round = useRef(0)
  const top = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const wanted = languageToOpenIn()
    if (wanted) setLanguage(wanted)
    // Once, as the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const follow = async (next: string) => {
    round.current += 1
    const mine = round.current
    const started = Date.now()
    let misses = 0

    while (mine === round.current) {
      const seen = await askServer<Preview | null>({
        action: "get",
        token: next,
      }).catch(() => undefined)

      if (mine !== round.current) return

      if (seen === null) {
        savedToken.write(null)
        setIsWorking(false)
        return
      }

      if (seen && seen.status !== "reading") {
        setPreview(seen)
        setProblem(seen.problem)
        setIsWorking(false)
        if (seen.status === "ready") {
          setToken(next)
          top.current?.scrollIntoView({ block: "start" })
        } else {
          savedToken.write(null)
        }
        return
      }

      if (seen) setPreview(seen)
      else misses += 1

      if (misses > 5 || Date.now() - started > GIVE_UP_MS) {
        savedToken.write(null)
        setProblem("unreachable")
        setIsWorking(false)
        return
      }

      await wait(LOOK_EVERY_MS)
    }
  }

  const start = async (channel: string, isExample = false) => {
    if (isWorking) return

    setIsWorking(true)
    setProblem(null)
    setPreview(null)

    try {
      const result = await askServer<StartResult>({
        action: "start",
        channel,
        language,
        from: cameFrom(),
        isExample,
      })

      if (!result.ok) {
        setProblem(result.problem)
        setIsWorking(false)
        return
      }

      savedToken.write(result.token)
      await follow(result.token)
    } catch {
      setProblem("offline")
      setIsWorking(false)
    }
  }

  useEffect(() => {
    // Back after a look around, or after closing the page while it was read.
    const kept = savedToken.read()
    if (kept) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsWorking(true)
      void follow(kept)
    }

    return () => {
      round.current += 1
    }
    // Once, as the page opens.
  }, [])

  const again = () => {
    round.current += 1
    savedToken.write(null)
    setToken(null)
    setPreview(null)
    setProblem(null)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (typed.trim()) void start(typed.trim())
    else setProblem("bad_name")
  }

  const photos = isWorking ? (preview?.photos ?? []) : []
  const readingToken = isWorking ? savedToken.read() : null

  return (
    <SiteFrame>
      <SiteHeader />
      <main id="main" ref={top}>
        {token && preview ? (
          <PreviewResult onAgain={again} preview={preview} token={token} />
        ) : (
          <section className="gx-sec">
            <div className="gx-rail gx-hero sys-start">
              <GlyphField
                centre={0.785}
                shape="chat"
                shapes={SHAPES}
                size={0.36}
                tones={TONES}
              />
              <div className="gx-hero__copy">
                <h1>
                  <Say text="See your channel *as a shop*" />
                </h1>
                <p>
                  Type the name of your Telegram channel. In about half a minute
                  you see your photos and prices in a shop with a cart and an
                  assistant that answers about them.
                </p>
                <form className="gx-url sys-form" noValidate onSubmit={submit}>
                  <label className="sr-only" htmlFor="see-channel">
                    Your Telegram channel
                  </label>
                  <input
                    aria-describedby="see-status"
                    aria-invalid={problem === "bad_name" || undefined}
                    autoCapitalize="none"
                    autoComplete="off"
                    autoCorrect="off"
                    enterKeyHint="go"
                    id="see-channel"
                    maxLength={200}
                    onChange={(event) => {
                      setTyped(event.target.value)
                      setProblem(null)
                    }}
                    placeholder="@yourshop"
                    readOnly={isWorking}
                    spellCheck={false}
                    value={typed}
                  />
                  <button
                    className="gx-solid"
                    disabled={isWorking}
                    type="submit"
                  >
                    {isWorking ? "Reading…" : "Show my shop"}
                  </button>
                </form>
                <div aria-live="polite" className="sys-status" id="see-status">
                  {isWorking ? (
                    <p>{progressText(preview)}</p>
                  ) : problem ? (
                    <div className="sys-problem">
                      {previewProblem(problem, preview).map((line) => (
                        <p key={line}>{line}</p>
                      ))}
                    </div>
                  ) : (
                    <p>
                      The channel has to be public. Nothing is published, and
                      only you see the result.
                    </p>
                  )}
                </div>
                {photos.length > 0 && readingToken ? (
                  <ul aria-hidden className="sys-photos">
                    {photos.slice(0, SHOWN_PHOTOS).map((id) => (
                      <li key={id}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          alt=""
                          src={`/_next/image?url=${encodeURIComponent(`/see-your-shop/photo/${readingToken}/${id}`)}&w=128&q=75`}
                        />
                      </li>
                    ))}
                  </ul>
                ) : null}
                {isWorking ? null : (
                  <div className="sys-other">
                    <button onClick={() => void start("", true)} type="button">
                      See an example shop
                    </button>
                    {problem ? (
                      <Btn href={appPath("/sign-up")}>
                        Start with an empty shop
                      </Btn>
                    ) : null}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </main>
      <SiteFooter />
    </SiteFrame>
  )
}
