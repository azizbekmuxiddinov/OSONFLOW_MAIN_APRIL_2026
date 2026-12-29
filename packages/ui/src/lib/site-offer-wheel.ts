import type { ShopLanguage } from "./shop-window"
import { prizeLabel, type OfferSlice } from "./site-offer-words"

/**
 * The wheel itself: a flat disc seen mostly from one side, with its pointer at
 * three o'clock, so the label under the pointer always reads straight across.
 * It is told where to stop and only ever stops there.
 */

const SVG = "http://www.w3.org/2000/svg"
const RADIUS = 98
const LABEL_OUTER = 86
const LABEL_WIDTH = 54

const SPIN_MS = 5600
const WIND_UP_MS = 280
const WIND_UP_DEG = 9
const TURNS = 5
/** How strongly friction bites; higher means a longer crawl at the end. */
const DRAG = 4
const TICK_GAP_MS = 45

/** One or two slices left would look broken, so they go round again. */
const around = (slices: OfferSlice[]) =>
  slices.length >= 3
    ? slices
    : slices.length === 2
      ? [...slices, ...slices]
      : Array.from({ length: 4 }, () => slices[0]!)

const wrapLabel = (label: string) => {
  // "−50 000 so'm": the amount, then the currency under it.
  const money = /^(−[\d\u00a0]+)\u00a0(\D+)$/.exec(label)

  if (money) {
    return [money[1]!, money[2]!]
  }

  const lines: string[] = []
  const most = Math.max(9, Math.ceil(label.length / 3))

  for (const word of label.split(/\s+/)) {
    const last = lines[lines.length - 1]

    if (last !== undefined && `${last} ${word}`.length <= most) {
      lines[lines.length - 1] = `${last} ${word}`
    } else {
      lines.push(word)
    }
  }

  return lines.length > 3 ? [...lines.slice(0, 2), `${lines[2]}…`] : lines
}

const point = (degrees: number, radius: number) => {
  const angle = (degrees * Math.PI) / 180

  return [
    (Math.cos(angle) * radius).toFixed(2),
    (Math.sin(angle) * radius).toFixed(2),
  ] as const
}

/** Where the wheel is, from 0 to 1, when only friction acts on it. */
const coast = (progress: number) => {
  const end = DRAG * Math.exp(-DRAG)

  return (
    (1 - Math.exp(-DRAG * progress) - end * progress) /
    (1 - Math.exp(-DRAG) - end)
  )
}

export type OfferWheel = {
  element: SVGSVGElement
  /** Turns to a prize and resolves once it lies still. */
  spinTo: (prizeId: string | null) => Promise<void>
  destroy: () => void
}

export const drawOfferWheel = (
  doc: Document,
  given: OfferSlice[],
  {
    language,
    calm,
    onTick,
  }: {
    language: ShopLanguage
    /** No turning: the disc is simply put where it would have stopped. */
    calm: boolean
    onTick: (speed: number) => void
  }
): OfferWheel => {
  const slices = around(given)
  const step = 360 / slices.length
  const make = (name: string, attributes: Record<string, string>) => {
    const element = doc.createElementNS(SVG, name)

    for (const [key, value] of Object.entries(attributes)) {
      element.setAttribute(key, value)
    }

    return element
  }
  const element = make("svg", {
    viewBox: "-100 -100 200 200",
    class: "disc",
    "aria-hidden": "true",
  }) as SVGSVGElement
  let paint = 0

  const toneOf = (slice: OfferSlice, index: number) => {
    if (slice.kind === "none") {
      return "none"
    }

    // An odd slice out would sit next to its own colour.
    if (slices.length % 2 === 1 && index === slices.length - 1) {
      return "third"
    }

    paint += 1
    return paint % 2 ? "paper" : "tint"
  }

  const groups = slices.map((slice, index) => {
    const middle = index * step
    const group = make("g", {
      class: "slice",
      "data-tone": toneOf(slice, index),
    })
    const lines = wrapLabel(prizeLabel(slice, language))
    const isMoney = slice.kind === "fixed"
    const scales = lines.map((_, at) => (isMoney && at ? 0.55 : 1))
    const longest = Math.max(
      ...lines.map((line, at) => line.length * scales[at]!)
    )
    const size = Math.min(
      LABEL_WIDTH / (longest * 0.58),
      (Math.tan((Math.min(step, 100) * Math.PI) / 360) * 66) / lines.length,
      19
    )
    const text = make("text", {
      transform: `rotate(${middle})`,
      "text-anchor": "end",
    })
    let y = (-size * scales.reduce((sum, scale) => sum + scale, 0)) / 2

    lines.forEach((line, at) => {
      const height = size * scales[at]!
      y += height
      const span = make("tspan", {
        x: String(LABEL_OUTER),
        y: (y - height * 0.18).toFixed(2),
        "font-size": height.toFixed(2),
      })
      span.textContent = line
      text.append(span)
    })
    group.append(
      make("path", {
        d: `M0 0L${point(middle - step / 2, RADIUS).join(" ")}A${RADIUS} ${RADIUS} 0 0 1 ${point(middle + step / 2, RADIUS).join(" ")}Z`,
      }),
      text
    )
    element.append(group)

    return group
  })

  slices.forEach((_, index) => {
    const [cx, cy] = point((index + 0.5) * step, 93)
    element.append(make("circle", { class: "pin", r: "1.5", cx, cy }))
  })
  element.append(make("circle", { class: "pin", r: "9" }))

  let angle = 0
  let frame = 0
  const turn = (to: number) => {
    angle = to
    element.style.transform = `rotate(${to}deg)`
  }
  // Rests with a line near the pointer, so no prize looks already chosen.
  turn(step * 0.32)

  const view = doc.defaultView ?? window

  return {
    element,
    spinTo: (prizeId) => {
      const fits = slices.flatMap((slice, index) =>
        slice.id === prizeId ? [index] : []
      )
      // Where inside the slice it stops means nothing, so it may be random.
      const index = fits[Math.floor(Math.random() * fits.length)] ?? 0
      const rest = -index * step + (Math.random() - 0.5) * step * 0.66
      const finish = () =>
        groups.forEach((group, at) =>
          group.toggleAttribute("data-lost", at !== index)
        )

      if (fits.length === 0) {
        return Promise.resolve()
      }

      if (calm) {
        turn(rest)
        finish()
        return Promise.resolve()
      }

      const start = angle
      const from = start - WIND_UP_DEG
      const distance = ((((rest - from) % 360) + 360) % 360) + TURNS * 360
      const begun = view.performance.now()
      let passed = Math.floor((from + step / 2) / step)
      let tickedAt = 0
      let before = from

      return new Promise((resolve) => {
        const move = (now: number) => {
          const time = Math.max(0, now - begun)

          if (time < WIND_UP_MS) {
            turn(
              start -
                WIND_UP_DEG * Math.sin(((time / WIND_UP_MS) * Math.PI) / 2)
            )
            frame = view.requestAnimationFrame(move)
            return
          }

          const progress = Math.min(1, (time - WIND_UP_MS) / SPIN_MS)
          turn(from + distance * coast(progress))

          const at = Math.floor((angle + step / 2) / step)

          if (at !== passed) {
            passed = at

            if (now - tickedAt > TICK_GAP_MS) {
              tickedAt = now
              onTick(Math.min(1, (angle - before) / 14))
            }
          }

          before = angle

          if (progress < 1) {
            frame = view.requestAnimationFrame(move)
          } else {
            finish()
            resolve()
          }
        }

        frame = view.requestAnimationFrame(move)
      })
    },
    destroy: () => view.cancelAnimationFrame(frame),
  }
}
