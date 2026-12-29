"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useAction, useConvex, useMutation, useQuery } from "convex/react"
import { useAtomValue, useSetAtom } from "jotai"
import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import { withReachableConvexUrls } from "@workspace/ui/lib/convex-url"
import { SHOP_COPY } from "@workspace/ui/lib/shop-window"
import {
  OFFER_WORDS,
  type OfferSpinResult,
} from "@workspace/ui/lib/site-offer-words"
import {
  contactSessionIdAtomFamily,
  organizationIdAtom,
  screenAtom,
  selectedProductAtom,
  widgetModeAtom,
  widgetSettingsAtom,
  workflowOnlyAtom,
} from "@/modules/widget/atoms/widget-atoms"
import { getWidgetMetadata } from "../lib/widget-metadata"
import { useOrderInChat } from "./use-shop"
import { useWidgetLanguage } from "./use-widget-words"

const BROWSER_KEY = "osonflow_offer_browser"
const CODE_KEY = "osonflow_offer_code"
const ARRIVED_KEY = "osonflow_offer_from"
/** How long an order still counts as brought by the offer; the server agrees. */
const ARRIVAL_MS = 3 * 24 * 60 * 60 * 1000

const readStored = <T>(key: string): T | null => {
  try {
    return JSON.parse(window.localStorage.getItem(key) ?? "null") as T | null
  } catch {
    return null
  }
}

const store = (key: string, value: unknown) => {
  try {
    if (value === null) {
      window.localStorage.removeItem(key)
    } else {
      window.localStorage.setItem(key, JSON.stringify(value))
    }
  } catch {
    // Blocked storage: it is remembered until the page is left.
  }
}

let browserId: string | null = null

/** A secret of this browser's own, so a lost answer can be asked for again. */
const getBrowserId = () => {
  browserId ??= readStored<string>(BROWSER_KEY)

  if (!browserId) {
    browserId = Array.from(
      window.crypto.getRandomValues(new Uint8Array(16)),
      (byte) => byte.toString(16).padStart(2, "0")
    ).join("")
    store(BROWSER_KEY, browserId)
  }

  return browserId
}

type OfferRequest =
  | {
      type: "offer-note"
      offerId: string
      seen?: boolean
      taken?: boolean
      closed?: boolean
    }
  | { type: "offer-spin"; offerId: string; phone: string; requestId: string }
  | { type: "offer-open"; offerId: string; action: string }

/**
 * The widget's half of website offers. The script on the shop's page shows
 * them; this hands it what there is to show, and does for it what needs the
 * server. The page only ever names an offer and what was pressed: the words
 * that go into the chat come from the shop's own offer, never from the page.
 */
export const useSiteOffers = () => {
  const convex = useConvex()
  const organizationId = useAtomValue(organizationIdAtom)
  const settings = useAtomValue(widgetSettingsAtom)
  const screen = useAtomValue(screenAtom)
  const workflowOnly = useAtomValue(workflowOnlyAtom)
  const language = useWidgetLanguage()
  const setScreen = useSetAtom(screenAtom)
  const setWidgetMode = useSetAtom(widgetModeAtom)
  const setSelectedProduct = useSetAtom(selectedProductAtom)
  const contactSessionId = useAtomValue(
    contactSessionIdAtomFamily(organizationId || "")
  )
  const setContactSessionId = useSetAtom(
    contactSessionIdAtomFamily(organizationId || "")
  )
  const createAnonymousSession = useAction(
    api.public.contactSessions.createAnonymous
  )
  const note = useMutation(api.public.siteOffers.note)
  const spin = useMutation(api.public.siteOffers.spin)
  const arrive = useMutation(api.public.siteOffers.arrive)
  const { orderInChat } = useOrderInChat()

  const isEmbedded = typeof window !== "undefined" && window.parent !== window
  // A shop that never saved its widget has no settings to say so in.
  const mayHaveOffers =
    isEmbedded &&
    organizationId !== null &&
    screen !== "loading" &&
    (settings === null || settings.hasOffers === true)
  const rawOffers = useQuery(
    api.public.siteOffers.getLive,
    mayHaveOffers ? { organizationId } : "skip"
  )
  const offers = useMemo(() => withReachableConvexUrls(rawOffers), [rawOffers])

  useEffect(() => {
    if (offers) {
      window.parent.postMessage(
        { type: "site-offers", payload: { offers, language } },
        "*"
      )
    }
  }, [offers, language])

  /* ── who came from an offer ───────────────────────────────────────────── */

  const [arrivals, setArrivals] = useState(0)

  // The visitor may only get a session later, when they write or order.
  useEffect(() => {
    const from = readStored<{ offerId: string; at: number }>(ARRIVED_KEY)

    if (!from || !organizationId || !contactSessionId) {
      return
    }

    store(ARRIVED_KEY, null)

    if (Date.now() - from.at < ARRIVAL_MS) {
      void arrive({
        organizationId,
        contactSessionId,
        offerId: from.offerId as Id<"siteOffers">,
      }).catch(() => {})
    }
  }, [arrivals, arrive, contactSessionId, organizationId])

  /* ── requests from the page ───────────────────────────────────────────── */

  const [toOpen, setToOpen] = useState<{
    offerId: string
    action: string
  } | null>(null)

  useEffect(() => {
    const offer = offers?.find((item) => item.id === toOpen?.offerId)

    if (!toOpen || screen === "loading" || screen === "error") {
      return
    }

    queueMicrotask(() => setToOpen(null))

    if (workflowOnly || !organizationId) {
      return
    }

    const say = (message: string) => {
      setWidgetMode("standard")
      void orderInChat(message)
    }

    if (toOpen.action === "code") {
      const won = readStored<{ offerId: string; code: string }>(CODE_KEY)
      const code =
        offer?.code?.code ?? (won?.offerId === toOpen.offerId ? won.code : null)

      if (code) {
        say(OFFER_WORDS[language].codeMessage(code))
      }
    } else if (toOpen.action === "product" && offer?.product) {
      void convex
        .query(api.public.shop.getProduct, {
          organizationId,
          productId: offer.product.id,
        })
        .then((found) => {
          if (!found) {
            return
          }

          // A size has to be chosen first; anything else can be ordered as is.
          if (offer.kind === "message" || found.options.length > 0) {
            setSelectedProduct(withReachableConvexUrls(found))
            setWidgetMode("standard")
            setScreen("products")
          } else {
            say(SHOP_COPY[language].orderMessage(found.name))
          }
        })
        .catch(() => {})
    } else if (toOpen.action === "chat" && offer?.question) {
      say(offer.question)
    }
  }, [
    convex,
    language,
    offers,
    orderInChat,
    organizationId,
    screen,
    setScreen,
    setSelectedProduct,
    setWidgetMode,
    toOpen,
    workflowOnly,
  ])

  const spinWheel = useCallback(
    async (offerId: Id<"siteOffers">, phone: string) => {
      if (!organizationId) {
        return { status: "failed" } satisfies OfferSpinResult
      }

      let sessionId = contactSessionId

      if (!sessionId) {
        sessionId = await createAnonymousSession({
          organizationId,
          metadata: getWidgetMetadata("chat_widget"),
          name: "Anonymous visitor",
        })
        setContactSessionId(sessionId)
      }

      const result = await spin({
        organizationId,
        offerId,
        phone,
        browserId: getBrowserId(),
        contactSessionId: sessionId,
      })

      if (result.status === "won" && result.win.code) {
        store(CODE_KEY, { offerId, code: result.win.code })
      }

      return result
    },
    [
      contactSessionId,
      createAnonymousSession,
      organizationId,
      setContactSessionId,
      spin,
    ]
  )

  const answer = async (request: OfferRequest) => {
    const offerId = request.offerId as Id<"siteOffers">

    if (request.type === "offer-open") {
      store(ARRIVED_KEY, { offerId, at: Date.now() })
      setArrivals((times) => times + 1)
      setToOpen({ offerId, action: request.action })
      return
    }

    if (request.type === "offer-note") {
      if (organizationId) {
        void note({
          organizationId,
          offerId,
          browserId: getBrowserId(),
          seen: request.seen === true,
          taken: request.taken === true,
          closed: request.closed === true,
        }).catch(() => {})
      }

      return
    }

    const result: OfferSpinResult = await spinWheel(
      offerId,
      request.phone
    ).catch(() => ({ status: "failed" }))

    return { requestId: request.requestId, result }
  }

  const answerRef = useRef(answer)

  useEffect(() => {
    answerRef.current = answer
  })

  useEffect(() => {
    if (!isEmbedded) {
      return
    }

    const onMessage = (event: MessageEvent) => {
      const { type, payload } = event.data ?? {}

      if (
        event.source !== window.parent ||
        !["offer-note", "offer-spin", "offer-open"].includes(type) ||
        typeof payload?.offerId !== "string"
      ) {
        return
      }

      void answerRef.current({ ...payload, type }).then((reply) => {
        if (reply) {
          window.parent.postMessage(
            { type: "offer-spin-result", payload: reply },
            // The code goes back to the page that asked, and no other.
            event.origin === "null" ? "*" : event.origin
          )
        }
      })
    }

    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  }, [isEmbedded])
}
