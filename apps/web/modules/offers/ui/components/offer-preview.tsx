"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { RotateCcwIcon } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { Tabs, TabsList, TabsTrigger } from "@workspace/ui/components/tabs"
import {
  mountSiteOffer,
  type OfferAction,
  type OfferSpinResult,
} from "@workspace/ui/lib/site-offer"
import type { SiteOffer } from "@workspace/ui/lib/site-offer-words"

import { useLanguage } from "@/lib/i18n/language-provider"

import type { PrizeDraft } from "../../lib/offer-draft"

const SCREENS = {
  desktop: { width: 1180, height: 760 },
  phone: { width: 390, height: 760 },
} as const

type Screen = keyof typeof SCREENS

const BUTTON_SIZE = 56
const BUTTON_EDGE = 20
const EXAMPLE_CODE = "K7M4-QX9P"
const EXAMPLE_DAYS_MS = 24 * 60 * 60 * 1000

/** A shop with nothing of anybody's in it, for the offer to stand on. */
const SHOP_PAGE = `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box}html,body{margin:0;height:100%;overflow:hidden;background:#fff}
header{display:flex;align-items:center;justify-content:space-between;height:68px;padding:0 5%}
i{display:block;height:12px;border-radius:6px;background:#e7e7ec}
main{padding:0 5%}
.top{height:200px;border-radius:18px;background:#f1f1f4}
.all{display:grid;grid-template-columns:repeat(4,1fr);gap:22px;margin-top:24px}
.all b{display:block;aspect-ratio:1;border-radius:14px;background:#f1f1f4}
.all i{margin-top:12px;width:70%}.all i+i{margin-top:8px;width:42%}
#chat{position:fixed;bottom:${BUTTON_EDGE}px;width:${BUTTON_SIZE}px;height:${BUTTON_SIZE}px;border-radius:50%}
@media(max-width:600px){.all{grid-template-columns:1fr 1fr}.top{height:150px}}
</style><header><i style="width:110px"></i><i style="width:60px"></i></header>
<main><div class="top"></div><div class="all">${"<div><b></b><i></i><i></i></div>".repeat(8)}</div></main>
<div id="chat"></div><div id="offer"></div>`

/** A turn for show: picked here, worth nothing, and never sent anywhere. */
const exampleSpin = (prizes: PrizeDraft[], days: number): OfferSpinResult => {
  let left = Math.random() * 100
  const prize = prizes.find((item) => (left -= item.chance ?? 0) < 0)

  return {
    status: "won",
    win: prize
      ? {
          prizeId: prize.id,
          kind: prize.kind,
          value: prize.value,
          text: prize.text,
          minOrder: prize.minOrder,
          code: prize.kind === "gift" ? undefined : EXAMPLE_CODE,
          endsAt: Date.now() + days * EXAMPLE_DAYS_MS,
        }
      : { prizeId: null, kind: "none" },
  }
}

const AFTER: Record<OfferAction, string> = {
  chat: "Here the chat opens and sends your question.",
  product: "Here the chat opens on this product.",
  code: "Here the chat opens and the code goes in by itself.",
  open: "Here the chat opens.",
}

/**
 * The offer itself, drawn by the same code that runs on their website, inside
 * a frame so it has a real screen of its own to fit.
 */
export const OfferPreview = ({
  offer,
  prizes,
  codeDays,
  button,
  empty,
}: {
  offer: SiteOffer
  prizes: PrizeDraft[]
  codeDays: number
  button: { color: string; isLeft: boolean }
  /** What still has to be chosen before there is anything to show. */
  empty: string | null
}) => {
  const { language } = useLanguage()
  const [screen, setScreen] = useState<Screen>("desktop")
  const [scale, setScale] = useState(0)
  const [isReady, setIsReady] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const shownRef = useRef<{ destroy: () => void } | null>(null)
  const size = SCREENS[screen]
  // Compared as text, so typing in a field that shows nowhere redraws nothing.
  const look = JSON.stringify([offer, prizes, codeDays, button, language])

  useEffect(() => {
    const box = boxRef.current

    if (!box) {
      return
    }

    const fit = () =>
      setScale(Math.min(1, box.clientWidth / size.width, 620 / size.height))
    const observer = new ResizeObserver(fit)
    observer.observe(box)
    fit()

    return () => observer.disconnect()
  }, [size])

  const draw = useCallback(
    (isInstant: boolean) => {
      const page = frameRef.current?.contentDocument
      const place = page?.getElementById("offer")
      const chat = page?.getElementById("chat")

      if (!page || !place || !chat) {
        return
      }

      const [nextOffer, nextPrizes, days, nextButton, nextLanguage] =
        JSON.parse(look) as [
          SiteOffer,
          PrizeDraft[],
          number,
          typeof button,
          typeof language,
        ]

      shownRef.current?.destroy()
      chat.style.background = nextButton.color
      chat.style[nextButton.isLeft ? "left" : "right"] = `${BUTTON_EDGE}px`

      const root = place.shadowRoot ?? place.attachShadow({ mode: "open" })

      shownRef.current = mountSiteOffer(root, nextOffer, {
        color: nextButton.color,
        language: nextLanguage,
        side: nextButton.isLeft ? "left" : "right",
        offsetX: BUTTON_EDGE,
        offsetY: BUTTON_EDGE + BUTTON_SIZE + 12,
        isInstant,
        onAct: (action) => setMessage(AFTER[action]),
        onClose: () =>
          setMessage("Closed. A visitor won't see it again for a while."),
        onSpin: async () => {
          await new Promise((resolve) => setTimeout(resolve, 350))
          return exampleSpin(nextPrizes, days)
        },
      })
      setMessage(null)
    },
    [look]
  )

  useEffect(() => {
    if (!isReady) {
      return
    }

    if (empty) {
      shownRef.current?.destroy()
      return
    }

    const timer = window.setTimeout(() => draw(true), 120)
    return () => window.clearTimeout(timer)
  }, [draw, empty, isReady, screen])

  return (
    <section aria-label="Preview" className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs
          onValueChange={(next) => setScreen(next as Screen)}
          value={screen}
        >
          <TabsList aria-label="Preview on">
            <TabsTrigger className="px-3" value="desktop">
              Computer
            </TabsTrigger>
            <TabsTrigger className="px-3" value="phone">
              Phone
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <Button
          disabled={empty !== null}
          onClick={() => draw(false)}
          type="button"
          variant="secondary"
        >
          <RotateCcwIcon data-icon="inline-start" />
          Show it now
        </Button>
      </div>

      <div className="mt-3" ref={boxRef}>
        <div
          className="relative mx-auto overflow-hidden rounded-[18px] bg-white"
          style={{ width: size.width * scale, height: size.height * scale }}
        >
          <iframe
            className="absolute top-0 left-0 origin-top-left border-0"
            onLoad={() => setIsReady(true)}
            ref={frameRef}
            srcDoc={SHOP_PAGE}
            style={{
              width: size.width,
              height: size.height,
              transform: `scale(${scale})`,
            }}
            tabIndex={-1}
            title="Your offer on a sample shop"
          />
          {empty ? (
            <p className="absolute inset-0 grid place-items-center p-6 text-center text-[0.9375rem] font-medium text-[#14131a]">
              {empty}
            </p>
          ) : null}
        </div>
      </div>

      <p
        aria-live="polite"
        className="mt-3 text-center text-[0.8125rem] leading-relaxed text-muted-foreground"
      >
        {message ??
          (offer.kind === "wheel"
            ? "A sample shop. Spin it as often as you like: the number is not saved and the code is only an example."
            : "A sample shop. On your website it stands next to your chat button.")}
      </p>
    </section>
  )
}
