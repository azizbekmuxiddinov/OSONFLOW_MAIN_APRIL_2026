import { groupDigits } from "@/modules/shop/lib/money"

/**
 * The month as a picture for a Telegram group or a story. It is drawn from the
 * logo's two pieces: what customers did on the pink one, what Osonflow did on
 * the ultramarine one.
 */

const WIDTH = 1080
const HEIGHT = 1350
const MARGIN = 72
const INK = "#15122b"
const PAPER = "#f3f1f7"
const ASK = "#ffabd3"
const BRAND = "#3a04ff"

/** The top piece of the mark in its own units, 70 wide and 40 tall. */
const PIECE =
  "M37.2551 1.6159C38.1803.6534 39.4368.1127 40.7452.1127H57.6424C68.6302.1127 74.1324 13.9329 66.3629 22.0156L49.4389 39.6217C48.662 40.43 47.3335 39.8575 47.3335 38.7144V23.2076L49.2893 21.1729C50.8432 19.5564 49.7427 16.7923 47.5451 16.7923H22.6667Z"
const UNIT = (WIDTH - MARGIN * 2) / 70
const LOCK_TOP = 548

export type ShareLanguage = "en" | "uz" | "ru"

const UZ_MONTHS = [
  "Yanvar",
  "Fevral",
  "Mart",
  "Aprel",
  "May",
  "Iyun",
  "Iyul",
  "Avgust",
  "Sentabr",
  "Oktabr",
  "Noyabr",
  "Dekabr",
]

/** "2026-12-01" → "Dekabr 2026". */
export const monthLabel = (day: string, language: ShareLanguage) => {
  const [year, month] = day.split("-").map(Number) as [number, number]
  const name =
    language === "uz"
      ? UZ_MONTHS[month - 1]!
      : new Intl.DateTimeFormat(language === "ru" ? "ru-RU" : "en-GB", {
          month: "long",
          timeZone: "UTC",
        }).format(Date.UTC(year, month - 1, 1))

  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${year}`
}

const ordersWord = (orders: number, language: ShareLanguage) => {
  if (language === "uz") return "ta buyurtma"
  if (language === "en") return orders === 1 ? "order" : "orders"

  return {
    one: "заказ",
    few: "заказа",
    many: "заказов",
    other: "заказа",
    two: "заказа",
    zero: "заказов",
  }[new Intl.PluralRules("ru").select(orders)]
}

const TEXT: Record<ShareLanguage, { som: string; took: string }> = {
  en: { som: "so'm", took: "Orders taken through Osonflow" },
  uz: { som: "so'm", took: "Buyurtmalar Osonflow orqali qabul qilindi" },
  ru: { som: "сум", took: "Заказы приняты через Osonflow" },
}

const wrap = (
  context: CanvasRenderingContext2D,
  text: string,
  width: number
) => {
  const lines: string[] = []

  for (const word of text.split(/\s+/)) {
    const line = lines[lines.length - 1]

    if (
      line !== undefined &&
      context.measureText(`${line} ${word}`).width <= width
    ) {
      lines[lines.length - 1] = `${line} ${word}`
    } else {
      lines.push(word)
    }
  }

  return lines
}

export const drawShareCard = ({
  shopName,
  month,
  orders,
  total,
  language,
}: {
  shopName: string
  month: string
  orders: number
  /** Null when the owner keeps the sum to themselves. */
  total: number | null
  language: ShareLanguage
}) => {
  const canvas = document.createElement("canvas")
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const context = canvas.getContext("2d")

  if (!context) {
    throw new Error("No canvas")
  }

  const family = getComputedStyle(document.body).fontFamily
  const text = TEXT[language]
  const font = (weight: number, size: number) => `${weight} ${size}px ${family}`
  /** The largest size at which every line fits the width and the count. */
  const fit = (
    value: string,
    {
      weight,
      from,
      to,
      width,
      lines,
    }: {
      weight: number
      from: number
      to: number
      width: number
      lines: number
    }
  ) => {
    for (let size = from; ; size -= 2) {
      context.font = font(weight, size)
      const wrapped = wrap(context, value, width)

      if (
        size <= to ||
        (wrapped.length <= lines &&
          wrapped.every((line) => context.measureText(line).width <= width))
      ) {
        return { size, lines: wrapped.slice(0, lines) }
      }
    }
  }

  context.fillStyle = PAPER
  context.fillRect(0, 0, WIDTH, HEIGHT)
  context.textBaseline = "alphabetic"

  context.fillStyle = "#625e74"
  context.font = font(600, 44)
  context.fillText(month, MARGIN, 136)

  context.fillStyle = INK
  const name = fit(shopName, {
    weight: 700,
    from: 128,
    to: 60,
    width: WIDTH - MARGIN * 2,
    lines: 2,
  })
  name.lines.forEach((line, index) =>
    context.fillText(line, MARGIN, 156 + name.size + index * name.size * 1.05)
  )

  const piece = new Path2D(PIECE)
  const drawPiece = (color: string, isBottom: boolean) => {
    context.save()
    context.translate(MARGIN, LOCK_TOP)
    context.scale(UNIT, UNIT)
    if (isBottom) {
      context.translate(70, 40)
      context.rotate(Math.PI)
    }
    context.fillStyle = color
    context.fill(piece)
    context.restore()
  }
  drawPiece(ASK, false)
  drawPiece(BRAND, true)

  // Each piece is about 16 units tall where the words go.
  const middleOf = (isBottom: boolean) =>
    LOCK_TOP + UNIT * (isBottom ? 40 - 8.4 : 8.4)
  const left = (units: number) => MARGIN + UNIT * units

  context.fillStyle = INK
  const count = fit(groupDigits(orders), {
    weight: 700,
    from: 150,
    to: 60,
    width: UNIT * 26,
    lines: 1,
  })
  const countBase = middleOf(false) + count.size * 0.18
  context.font = font(700, count.size)
  context.fillText(count.lines[0]!, left(37), countBase)
  context.font = font(600, 42)
  context.fillText(ordersWord(orders, language), left(37), countBase + 58)

  context.fillStyle = "#ffffff"

  if (total === null) {
    const took = fit(text.took, {
      weight: 600,
      from: 46,
      to: 30,
      width: UNIT * 26,
      lines: 3,
    })
    took.lines.forEach((line, index) =>
      context.fillText(
        line,
        left(7),
        middleOf(true) +
          took.size * 0.35 +
          (index - (took.lines.length - 1) / 2) * took.size * 1.2
      )
    )
  } else {
    const sum = fit(groupDigits(total), {
      weight: 700,
      from: 104,
      to: 44,
      width: UNIT * 30,
      lines: 1,
    })
    const base = middleOf(true) + sum.size * 0.16
    context.font = font(700, sum.size)
    context.fillText(groupDigits(total), left(6.5), base)
    context.font = font(600, 42)
    context.fillText(text.som, left(6.5), base + 56)
  }

  context.fillStyle = INK
  context.font = font(500, 36)
  if (total !== null) {
    context.fillText(text.took, MARGIN, HEIGHT - 122)
  }
  context.fillStyle = "#625e74"
  context.font = font(600, 32)
  context.fillText("osonflow.uz", MARGIN, HEIGHT - 68)

  return canvas
}
