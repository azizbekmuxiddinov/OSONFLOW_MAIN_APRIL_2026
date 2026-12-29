/**
 * What the launcher and its offers file say to each other. The offers file is
 * only fetched for a shop that has an offer on, so everybody else's website
 * carries no more than this little loader.
 */

export type OffersHost = {
  storageKey: string
  /** Sends a request to the widget, which is what talks to the server. */
  post: (type: string, payload: Record<string, unknown>) => void
  openChat: () => void
  /** The chat is open, or has been on this page. */
  isChatInUse: () => boolean
  place: () => {
    side: "right" | "left"
    offsetX: number
    offsetY: number
    color: string
    sound: boolean
  }
  /** While an offer is up, the launcher keeps its own invitations back. */
  setVisible: (isVisible: boolean) => void
}

export type OffersEngine = {
  receive: (type: string, payload: unknown) => void
  chatOpened: () => void
  destroy: () => void
}

/** The offers file finds this on its own script tag, so no global is needed. */
export type OffersScript = HTMLScriptElement & {
  onOffersReady?: (start: (host: OffersHost) => OffersEngine) => void
}

export const loadOffers = (
  url: string,
  nonce: string | undefined,
  onReady: (start: (host: OffersHost) => OffersEngine) => void
) => {
  const script = document.createElement("script") as OffersScript
  script.src = url
  script.async = true
  if (nonce) {
    script.nonce = nonce
  }
  script.onOffersReady = onReady
  script.onload = script.onerror = () => script.remove()
  document.head.appendChild(script)
}
