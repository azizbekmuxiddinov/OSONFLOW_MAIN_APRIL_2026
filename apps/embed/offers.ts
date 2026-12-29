import type { ShopLanguage } from "../../packages/ui/src/lib/shop-window"
import {
  mountSiteOffer,
  type OfferSpinResult,
  type OfferWin,
  type SiteOffer,
} from "../../packages/ui/src/lib/site-offer"
import type { OffersEngine, OffersHost, OffersScript } from "./offers-link"

/**
 * Decides when a visitor sees an offer. At most one per visit, never over a
 * chat, and not again for some days once they have closed it.
 */

type LiveOffer = SiteOffer & {
  when: "seconds" | "scroll" | "leaving" | "return"
  seconds?: number
  page?: string
  newOnly: boolean
  quietDays: number
  startsAt?: number
  endsAt?: number
}

/** All a visitor's browser keeps, and only once a shop has an offer on. */
type Memory = {
  visits: number
  /** When they were last here. */
  at: number
  /** The visit in which something was last shown. */
  shown: number
  /** Offer id to the moment it may be shown again. */
  quiet: Record<string, number>
  /** A won code they have not used or put away yet. */
  win?: OfferWin & { offerId: string }
}

const DAY_MS = 24 * 60 * 60 * 1000
const VISIT_GAP_MS = 30 * 60 * 1000
const TICK_MS = 500
const TAKEN_DAYS = 30
const SPUN_DAYS = 365
const WIN_AFTER_MS = 1500
const RETURN_AFTER_MS = 3000
const LEAVE_AFTER_MS = 3000
/** On a phone: long enough to have been reading, then a quick swipe back up. */
const SWIPE_AFTER_MS = 8000
const SWIPE_SPEED = 1.4
const SCROLLED_MOST = 0.7
/** Long enough that a visit's "saw it" and "took it" go out as one note. */
const NOTE_WAIT_MS = 4000
const SPIN_WAIT_MS = 20_000

const start = (host: OffersHost): OffersEngine => {
  let offers: LiveOffer[] = []
  let language: ShopLanguage = "en"
  let shown: { leave: () => void; destroy: () => void } | null = null
  let holder: HTMLDivElement | null = null
  let onPage = 0
  let address = location.href
  let deepest = 0
  let noteTimer = 0
  let note: Record<string, unknown> | null = null
  const spins = new Map<string, (result: OfferSpinResult) => void>()

  /* ── memory ───────────────────────────────────────────────────────────── */

  const read = (): Memory => {
    const empty = { visits: 0, at: 0, shown: 0, quiet: {} }

    try {
      return {
        ...empty,
        ...(JSON.parse(
          localStorage.getItem(host.storageKey) ?? "{}"
        ) as Partial<Memory>),
      }
    } catch {
      return empty
    }
  }

  // The website may block storage; then it is remembered for this page only.
  let memory = read()

  const remember = (change: Partial<Memory>) => {
    memory = { ...memory, ...change, at: Date.now() }

    try {
      localStorage.setItem(host.storageKey, JSON.stringify(memory))
    } catch {
      // Nothing to do; see above.
    }
  }

  const keepQuiet = (offerId: string, days: number) =>
    remember({
      quiet: {
        ...memory.quiet,
        [offerId]: Math.max(
          memory.quiet[offerId] ?? 0,
          Date.now() + days * DAY_MS
        ),
      },
    })

  remember(
    Date.now() - memory.at > VISIT_GAP_MS ? { visits: memory.visits + 1 } : {}
  )

  /* ── counting ─────────────────────────────────────────────────────────── */

  const sendNote = () => {
    clearTimeout(noteTimer)

    if (note) {
      host.post("offer-note", note)
      note = null
    }
  }

  const count = (offerId: string, what: "seen" | "taken" | "closed") => {
    if (note?.offerId !== offerId) {
      sendNote()
      note = { offerId }
    }

    note![what] = true
    clearTimeout(noteTimer)
    noteTimer = window.setTimeout(sendNote, what === "seen" ? NOTE_WAIT_MS : 0)
  }

  /* ── showing ──────────────────────────────────────────────────────────── */

  const clear = () => {
    shown = null
    host.setVisible(false)
    // The card fades out inside it first.
    const old = holder
    holder = null
    setTimeout(() => old?.remove(), 250)
  }

  const show = (offer: LiveOffer, win?: OfferWin) => {
    let isTaken = false
    const take = () => {
      if (!isTaken && !win) {
        isTaken = true
        count(offer.id, "taken")
      }
    }

    holder = document.createElement("div")
    holder.style.all = "initial"
    document.body.appendChild(holder)
    host.setVisible(true)

    if (!win) {
      remember({ shown: memory.visits })
      count(offer.id, "seen")
    }

    shown = mountSiteOffer(holder.attachShadow({ mode: "open" }), offer, {
      ...host.place(),
      language,
      win,
      onAct: (action, won) => {
        take()

        if (won) {
          remember({ win: undefined })
        } else {
          keepQuiet(offer.id, TAKEN_DAYS)
        }

        clear()
        host.post("offer-open", { offerId: offer.id, action })
        host.openChat()
      },
      onCopy: () => {
        take()

        if (!win && offer.kind !== "wheel") {
          keepQuiet(offer.id, TAKEN_DAYS)
        }
      },
      onClose: (won) => {
        clear()

        if (win) {
          remember({ win: undefined })
          return
        }

        // Closing the wheel after a win leaves the code beside the chat
        // button, see `tick`; it was not turned down.
        if (!won && !isTaken) {
          count(offer.id, "closed")
          keepQuiet(offer.id, offer.quietDays)
        }
      },
      onSpin: (phone) =>
        new Promise<OfferSpinResult>((resolve) => {
          const requestId = `${Date.now()}-${spins.size}`
          const settle = (result: OfferSpinResult) => {
            clearTimeout(timer)
            spins.delete(requestId)

            if (result.status === "won") {
              take()
              keepQuiet(offer.id, SPUN_DAYS)

              if (result.win.code) {
                remember({ win: { ...result.win, offerId: offer.id } })
              }
            } else if (result.status === "already") {
              keepQuiet(offer.id, SPUN_DAYS)
            }

            resolve(result)
          }
          const timer = setTimeout(
            () => settle({ status: "failed" }),
            SPIN_WAIT_MS
          )
          spins.set(requestId, settle)
          host.post("offer-spin", { offerId: offer.id, phone, requestId })
        }),
    })
  }

  /* ── when ─────────────────────────────────────────────────────────────── */

  const isOnPage = (page: string) => {
    const wanted = page.toLowerCase()
    const here = location.href.toLowerCase()

    try {
      return here.includes(wanted) || decodeURI(here).includes(wanted)
    } catch {
      return here.includes(wanted)
    }
  }

  const isDue = (offer: LiveOffer, isLeaving: boolean) => {
    switch (offer.when) {
      case "seconds":
        return onPage >= (offer.seconds ?? 10) * 1000
      case "scroll":
        return deepest >= SCROLLED_MOST
      case "leaving":
        return isLeaving
      case "return":
        return memory.visits > 1 && onPage >= RETURN_AFTER_MS
    }
  }

  const check = (isLeaving = false) => {
    if (shown || document.hidden || host.isChatInUse()) {
      return
    }

    const now = Date.now()
    const { win } = memory

    if (win) {
      if (!win.code || (win.endsAt ?? 0) <= now) {
        remember({ win: undefined })
      } else if (onPage >= WIN_AFTER_MS) {
        show({ id: win.offerId, kind: "wheel" } as LiveOffer, win)
      }

      return
    }

    if (memory.shown === memory.visits) {
      return
    }

    const offer = offers.find(
      (item) =>
        (memory.quiet[item.id] ?? 0) <= now &&
        (item.startsAt ?? 0) <= now &&
        now < (item.endsAt ?? Infinity) &&
        (!item.newOnly || memory.visits === 1) &&
        (!item.page || isOnPage(item.page)) &&
        isDue(item, isLeaving)
    )

    if (offer) {
      show(offer)
    }
  }

  const tick = () => {
    if (location.href !== address) {
      // A shop that changes pages without loading them.
      address = location.href
      onPage = 0
      deepest = 0
    }

    if (!document.hidden) {
      onPage += TICK_MS

      if (Date.now() - memory.at > 60_000) {
        remember({})
      }

      check()
    }
  }

  const onMouseOut = (event: MouseEvent) => {
    if (
      !event.relatedTarget &&
      event.clientY <= 0 &&
      onPage >= LEAVE_AFTER_MS
    ) {
      check(true)
    }
  }

  // Where the present swipe began; a change of direction begins a new one.
  let swipe = { y: scrollY, at: 0, last: scrollY }

  const onScroll = () => {
    const y = scrollY
    const now = Date.now()
    const room = document.documentElement.scrollHeight - innerHeight

    if (room > innerHeight / 2) {
      deepest = Math.max(deepest, y / room)
    }

    if (y >= swipe.last || now - swipe.at > 1200) {
      swipe = { y, at: now, last: y }
      return
    }

    swipe.last = y
    const distance = swipe.y - y

    if (
      onPage >= SWIPE_AFTER_MS &&
      distance > innerHeight * 0.45 &&
      distance / Math.max(1, now - swipe.at) > SWIPE_SPEED &&
      !matchMedia("(hover: hover)").matches
    ) {
      check(true)
    }
  }

  const ticking = window.setInterval(tick, TICK_MS)
  document.addEventListener("mouseout", onMouseOut)
  addEventListener("scroll", onScroll, { passive: true })
  addEventListener("pagehide", sendNote)

  return {
    receive: (type, payload) => {
      if (type === "site-offers") {
        const news = payload as { offers: LiveOffer[]; language: ShopLanguage }
        offers = news.offers
        language = news.language
      } else if (type === "offer-spin-result") {
        const answer = payload as { requestId: string; result: OfferSpinResult }
        spins.get(answer.requestId)?.(answer.result)
      }
    },
    chatOpened: () => {
      if (shown) {
        const { leave } = shown
        clear()
        leave()
      }
    },
    destroy: () => {
      clearInterval(ticking)
      document.removeEventListener("mouseout", onMouseOut)
      removeEventListener("scroll", onScroll)
      removeEventListener("pagehide", sendNote)
      sendNote()
      shown?.destroy()
      holder?.remove()
    },
  }
}

;(document.currentScript as OffersScript | null)?.onOffersReady?.(start)
