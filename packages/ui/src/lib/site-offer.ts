import { formatShopPrice, type ShopLanguage } from "./shop-window"
import { SITE_OFFER_CSS } from "./site-offer-css"
import { drawOfferWheel, type OfferWheel } from "./site-offer-wheel"
import {
  codeTerms,
  formatOfferPhone,
  giftTerms,
  OFFER_WORDS,
  prizeLabel,
  type OfferSpinResult,
  type OfferWin,
  type SiteOffer,
} from "./site-offer-words"

export type { OfferSpinResult, OfferWin, SiteOffer } from "./site-offer-words"

/**
 * Draws a website offer. No framework and no page styles: this same code runs
 * in the script on the shop's website and in the dashboard's preview. Every
 * word goes in as text, never as markup.
 */

/** What pressing the main button asks the chat to do. */
export type OfferAction = "chat" | "product" | "code" | "open"

export type SiteOfferOptions = {
  /** The chat button's colour. */
  color: string
  language: ShopLanguage
  side: "right" | "left"
  /** Distance from the side, and from the bottom to above the chat button. */
  offsetX: number
  offsetY: number
  sound?: boolean
  /** Already in place and leaving the focus alone, for a preview being typed. */
  isInstant?: boolean
  /** Shows a code already won instead of asking to spin again. */
  win?: OfferWin
  onAct: (action: OfferAction, win?: OfferWin) => void
  onCopy?: () => void
  onClose: (win?: OfferWin) => void
  /** Asks the server. The wheel turns only to what comes back. */
  onSpin: (phone: string) => Promise<OfferSpinResult>
}

const INK = "#14131a"
const SVG = "http://www.w3.org/2000/svg"

const luminance = (color: string) => {
  const hex = /^#[\da-f]{6}$/i.test(color) ? color : "#3b3a45"
  const [red, green, blue] = [1, 3, 5].map((at) =>
    parseInt(hex.slice(at, at + 2), 16)
  )

  return (0.299 * red! + 0.587 * green! + 0.114 * blue!) / 255
}

export const mountSiteOffer = (
  root: ShadowRoot | HTMLElement,
  offer: SiteOffer,
  options: SiteOfferOptions
) => {
  const doc = root.ownerDocument
  const view = doc.defaultView ?? window
  const { language } = options
  const words = OFFER_WORDS[language]
  const calm =
    view.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
  const light = luminance(options.color)

  const el = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    className: string,
    children: Array<Node | string | null> = []
  ) => {
    const element = doc.createElement(tag)
    element.className = className
    element.append(...children.filter((child) => child !== null))
    return element
  }
  const button = (className: string, label: string, onClick: () => void) => {
    const element = el("button", className, [label])
    element.type = "button"
    element.addEventListener("click", onClick)
    return element
  }

  const style = doc.createElement("style")
  style.textContent = SITE_OFFER_CSS

  const isWheel = offer.kind === "wheel" && !options.win
  const layer = el("div", isWheel ? "layer wheel" : "layer card-layer")
  layer.lang = language
  layer.dataset.side = options.side
  layer.toggleAttribute("data-calm", calm)

  for (const [name, value] of Object.entries({
    "--o": options.color,
    "--oi": light > 0.6 ? INK : "#fff",
    // A white shop's wheel still needs something to lie on.
    "--panel": light > 0.88 ? "#dcdce4" : options.color,
    // And a black one's darkest slice has to stand off from it.
    "--none":
      light < 0.22
        ? "color-mix(in srgb, var(--panel) 66%, #fff)"
        : "color-mix(in srgb, var(--panel) 34%, #000)",
    "--point": light < 0.35 ? "#fff" : INK,
    "--x": `${options.offsetX}px`,
    "--y": `${options.offsetY}px`,
  })) {
    layer.style.setProperty(name, value)
  }

  let wheel: OfferWheel | null = null
  let win = options.win
  let isGone = false
  const cleanups: Array<() => void> = []

  const destroy = () => {
    if (isGone) {
      return
    }

    isGone = true
    wheel?.destroy()
    layer.remove()
    style.remove()
    cleanups.forEach((cleanup) => cleanup())
  }

  const leave = () => {
    if (calm) {
      destroy()
      return
    }

    layer.classList.remove("in")
    layer.inert = true
    view.setTimeout(destroy, 180)
  }

  const close = () => {
    leave()
    options.onClose(win)
  }

  const act = (action: OfferAction) => {
    leave()
    options.onAct(action, win)
  }

  const closeButton = () => {
    const element = button("close", "", close)
    element.setAttribute("aria-label", words.close)
    const icon = doc.createElementNS(SVG, "svg")
    icon.setAttribute("viewBox", "0 0 20 20")
    icon.setAttribute("aria-hidden", "true")
    const path = doc.createElementNS(SVG, "path")
    path.setAttribute("d", "M5 5l10 10M15 5L5 15")
    icon.append(path)
    element.append(icon)
    return element
  }

  const headline = (className: string, text: string) => {
    const element = el("h2", className, [text])
    element.id = "offer-title"
    return element
  }

  const dialog = (className: string, children: Array<Node | null>) => {
    const element = el("section", className, [...children, closeButton()])
    element.setAttribute("role", "dialog")
    element.setAttribute("aria-labelledby", "offer-title")
    element.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.stopPropagation()
        close()
      }
    })
    return element
  }

  /** The code itself is the copy button, so nobody hunts for one. */
  const codeRow = (code: string) => {
    const value = el("span", "code-value", [code])
    const label = el("span", "copy", [words.copy])
    label.setAttribute("aria-live", "polite")
    const row = button("code", "", () => {
      const done = () => {
        label.textContent = words.copied
        options.onCopy?.()
      }
      const byHand = () => view.getSelection()?.selectAllChildren(value)

      if (view.navigator.clipboard) {
        view.navigator.clipboard.writeText(code).then(done, byHand)
      } else {
        byHand()
      }
    })
    row.append(value, label)
    return row
  }

  /* ── the three small cards ────────────────────────────────────────────── */

  const card = () => {
    const code = win ?? offer.code
    const text = !win && offer.text ? el("p", "text", [offer.text]) : null
    const main = (label: string, action: OfferAction) =>
      button("main", (!win && offer.button) || label, () => act(action))

    if (code?.code) {
      const terms = codeTerms(code, language, Boolean(win))
      const value = el("p", "big", [prizeLabel(code, language)])
      value.toggleAttribute("data-sum", code.kind === "fixed")

      return dialog("card discount", [
        value,
        headline("title", win ? words.ready : offer.title || words.discount),
        text,
        codeRow(code.code),
        terms ? el("p", "small", [terms]) : null,
        main(words.useInChat, "code"),
      ])
    }

    if (offer.kind === "product" && offer.product) {
      const { product } = offer
      const photo = product.imageUrl ? el("img", "photo") : null

      if (photo) {
        photo.src = product.imageUrl!
        photo.alt = ""
      }

      return dialog(`card product${photo ? " with-photo" : ""}`, [
        photo,
        el("div", "side", [
          headline("title", offer.title || product.name),
          offer.title ? el("p", "text", [product.name]) : null,
          text,
          el("p", "price", [formatShopPrice(product.price, language)]),
          main(words.orderInChat, "product"),
        ]),
      ])
    }

    return dialog("card message", [
      headline("title", offer.title || words.message),
      text,
      main(
        offer.product ? words.look : words.openChat,
        offer.product ? "product" : offer.question ? "chat" : "open"
      ),
    ])
  }

  /* ── the wheel ────────────────────────────────────────────────────────── */

  const makePointer = () => {
    const element = el("span", "pointer")
    let sound: AudioContext | null = null
    let bend = 0
    let frame = 0

    const settle = () => {
      bend *= 0.8
      element.style.transform = `rotate(${bend.toFixed(2)}deg)`
      frame = bend > 0.2 ? view.requestAnimationFrame(settle) : 0
    }
    cleanups.push(() => {
      view.cancelAnimationFrame(frame)
      void sound?.close().catch(() => {})
    })

    return {
      element,
      /** Browsers allow sound only from inside a press. */
      wake: () => {
        const Sound = (view as typeof window).AudioContext

        if (options.sound && !calm && Sound) {
          sound ??= new Sound()
        }
      },
      tick: (speed: number) => {
        bend = 12 + speed * 14
        frame ||= view.requestAnimationFrame(settle)

        if (sound?.state === "running") {
          const at = sound.currentTime
          const tone = sound.createOscillator()
          const volume = sound.createGain()
          tone.type = "triangle"
          tone.frequency.setValueAtTime(1500, at)
          tone.frequency.exponentialRampToValueAtTime(420, at + 0.03)
          volume.gain.setValueAtTime(0.035, at)
          volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.04)
          tone.connect(volume).connect(sound.destination)
          tone.start(at)
          tone.stop(at + 0.045)
        }
      },
    }
  }

  const resultOf = (won: OfferWin, phone: string) => {
    const result = headline("title big", prizeLabel(won, language))
    result.tabIndex = -1
    result.toggleAttribute("data-sum", won.kind === "fixed")
    result.toggleAttribute("data-long", result.textContent!.length > 12)

    const parts =
      won.kind === "none"
        ? [
            result,
            el("p", "text", [words.noLuckText]),
            button("main", words.backToShop, close),
          ]
        : won.code
          ? [
              el("p", "label", [words.prize]),
              result,
              codeRow(won.code),
              el("p", "small", [codeTerms(won, language, true)]),
              button("main", words.useInChat, () => act("code")),
            ]
          : [
              el("p", "label", [words.prize]),
              result,
              el("p", "text", [giftTerms(phone, won.endsAt!, language)]),
              button("main", words.openChat, () => act("open")),
            ]

    return { result, element: el("div", "result", parts) }
  }

  const sheet = () => {
    const pointer = makePointer()
    const disc = drawOfferWheel(doc, offer.slices ?? [], {
      language,
      calm,
      onTick: pointer.tick,
    })
    wheel = disc

    const field = el("input", "field")
    field.type = "tel"
    field.name = "tel"
    field.autocomplete = "tel"
    field.inputMode = "tel"
    field.value = "+998 "
    field.id = "offer-phone"
    field.setAttribute("aria-describedby", "offer-problem offer-consent")

    const label = el("label", "label", [words.phone])
    label.htmlFor = field.id
    const problem = el("p", "problem")
    problem.id = "offer-problem"
    problem.setAttribute("role", "alert")
    const consent = el("p", "small", [words.consent])
    consent.id = "offer-consent"
    const spin = el("button", "main", [offer.button || words.spin])
    spin.type = "submit"
    const form = el("form", "form", [label, field, problem, spin, consent])
    form.noValidate = true

    const complain = (status: Exclude<OfferSpinResult["status"], "won">) => {
      problem.textContent = words.problem[status]

      if (status === "phone") {
        field.setAttribute("aria-invalid", "true")
        field.focus()
      }
    }

    field.addEventListener("input", () => {
      problem.textContent = ""
      field.removeAttribute("aria-invalid")

      if (field.selectionStart === field.value.length) {
        field.value = formatOfferPhone(field.value)
      }
    })

    const body = el("div", "body", [
      el("div", "words", [
        headline("title", offer.title || words.wheel),
        el("p", "text", [offer.text || words.wheelText]),
      ]),
      form,
    ])

    form.addEventListener("submit", (event) => {
      event.preventDefault()

      if (form.hasAttribute("data-busy")) {
        return
      }

      const phone = formatOfferPhone(field.value)
      const digits = phone.replace(/\D/g, "")

      if (
        digits.startsWith("998") ? digits.length !== 12 : digits.length < 10
      ) {
        complain("phone")
        return
      }

      const setBusy = (isBusy: boolean) => {
        form.toggleAttribute("data-busy", isBusy)
        spin.setAttribute("aria-disabled", String(isBusy))
        field.readOnly = isBusy
      }

      pointer.wake()
      field.value = phone
      setBusy(true)

      void options
        .onSpin(phone)
        .catch(() => ({ status: "failed" as const }))
        .then(async (answer) => {
          if (isGone) {
            return
          }

          if (answer.status !== "won") {
            setBusy(false)
            complain(answer.status)
            return
          }

          // Kept from this moment: closing mid-turn must not lose the prize.
          win = answer.win
          await disc.spinTo(answer.win.prizeId)

          if (!isGone) {
            const { result, element } = resultOf(answer.win, phone)
            body.replaceChildren(element)
            result.focus({ preventScroll: true })
          }
        })
    })

    const box = dialog("sheet", [
      el("div", "stage", [disc.element, pointer.element]),
      body,
    ])
    box.setAttribute("aria-modal", "true")
    box.tabIndex = -1
    box.addEventListener("keydown", (event) => {
      if (event.key !== "Tab") {
        return
      }

      const stops = Array.from(
        box.querySelectorAll<HTMLElement>("button, input")
      )
      const at = (box.getRootNode() as Document | ShadowRoot).activeElement
      const [first, last] = [stops[0], stops[stops.length - 1]]

      if (
        at === (event.shiftKey ? first : last) ||
        !stops.includes(at as HTMLElement)
      ) {
        event.preventDefault()
        ;(event.shiftKey ? last : first)?.focus()
      }
    })

    if (options.isInstant) {
      return box
    }

    const focused = doc.activeElement as HTMLElement | null
    cleanups.push(() => focused?.focus?.({ preventScroll: true }))
    view.requestAnimationFrame(() => {
      // On a phone the keyboard waits until they ask to play.
      if (view.matchMedia?.("(hover: hover)").matches) {
        field.focus({ preventScroll: true })
        field.setSelectionRange(field.value.length, field.value.length)
      } else {
        box.focus({ preventScroll: true })
      }
    })

    return box
  }

  if (isWheel) {
    const scrim = el("div", "scrim")
    scrim.addEventListener("click", close)
    layer.append(scrim, sheet())
  } else {
    layer.append(card())
  }

  if (options.isInstant) {
    layer.classList.add("in")
  }

  root.append(style, layer)

  // Two frames, so the browser has drawn the start of the movement.
  view.requestAnimationFrame(() =>
    view.requestAnimationFrame(() => layer.classList.add("in"))
  )

  return { leave, destroy }
}
