import { createQrCode } from "./qr"

/** A5 at 300 dots per inch, so it prints sharp on a counter card. */
const WIDTH = 1748
const HEIGHT = 2480
const MARGIN = 150
const INK = "#15122b"

const wrap = (
  context: CanvasRenderingContext2D,
  text: string,
  width: number
) => {
  const lines: string[] = []
  let line = ""

  // A single word wider than the card is broken between letters.
  for (const word of text.split(/(?<=\s)/)) {
    if (context.measureText((line + word).trimEnd()).width <= width) {
      line += word
      continue
    }

    if (line) lines.push(line.trim())
    line = ""

    for (const letter of word) {
      if (context.measureText(line + letter).width > width) {
        lines.push(line)
        line = ""
      }
      line += letter
    }
  }

  return line.trim() ? [...lines, line.trim()] : lines
}

/** The largest size at which the text fits the space it has. */
const fit = (
  context: CanvasRenderingContext2D,
  text: string,
  font: (size: number) => string,
  { from, to, lines }: { from: number; to: number; lines: number }
) => {
  for (let size = from; ; size -= 6) {
    context.font = font(size)
    const wrapped = wrap(context, text, WIDTH - MARGIN * 2)

    if (wrapped.length <= lines || size <= to) {
      return { size, lines: wrapped.slice(0, lines) }
    }
  }
}

/**
 * The card for the counter as one PNG, the same whether it is printed here or
 * downloaded and taken to a print shop.
 */
export const drawShopPoster = ({
  link,
  address,
  name,
  invitation,
}: {
  link: string
  address: string
  name: string
  invitation: string
}) => {
  const canvas = document.createElement("canvas")
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const context = canvas.getContext("2d")

  if (!context) {
    throw new Error("No canvas")
  }

  const family = getComputedStyle(document.body).fontFamily
  context.fillStyle = "#ffffff"
  context.fillRect(0, 0, WIDTH, HEIGHT)
  context.fillStyle = INK
  context.textAlign = "center"
  context.textBaseline = "middle"

  const title = fit(context, name, (size) => `700 ${size}px ${family}`, {
    from: 150,
    to: 92,
    lines: 3,
  })
  title.lines.forEach((line, index) => {
    const middle =
      330 + (index - (title.lines.length - 1) / 2) * title.size * 1.1
    context.fillText(line, WIDTH / 2, middle)
  })

  const code = createQrCode(link)
  // Whole pixels for every cell: a blurred edge is what makes a code hard to
  // scan. The white card itself is the quiet border it needs.
  const cell = Math.floor(1200 / code.length)
  const left = Math.round((WIDTH - cell * code.length) / 2)
  const top = 640
  code.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark) context.fillRect(left + x * cell, top + y * cell, cell, cell)
    })
  )

  const invite = fit(context, invitation, (size) => `600 ${size}px ${family}`, {
    from: 88,
    to: 60,
    lines: 2,
  })
  invite.lines.forEach((line, index) =>
    context.fillText(line, WIDTH / 2, 2010 + index * invite.size * 1.2)
  )

  const small = fit(context, address, (size) => `500 ${size}px ${family}`, {
    from: 60,
    to: 34,
    lines: 2,
  })
  context.fillStyle = "#625e74"
  small.lines.forEach((line, index) =>
    context.fillText(line, WIDTH / 2, 2270 + index * small.size * 1.2)
  )

  return canvas.toDataURL("image/png")
}

/** Prints the card alone, without opening a window a browser might block. */
export const printPoster = (image: string) => {
  const frame = document.createElement("iframe")
  frame.style.cssText = "position:fixed;width:0;height:0;border:0;right:0"
  frame.setAttribute("aria-hidden", "true")
  document.body.append(frame)

  const page = frame.contentDocument!
  const style = page.createElement("style")
  style.textContent =
    "@page{margin:0}html,body{margin:0;height:100%}img{display:block;width:100%;height:100%;object-fit:contain}"
  page.head.append(style)

  const picture = page.createElement("img")
  picture.onload = () => {
    frame.contentWindow!.focus()
    frame.contentWindow!.print()
    // Safari prints after this returns, so the frame has to outlive it.
    window.setTimeout(() => frame.remove(), 60_000)
  }
  picture.src = image
  page.body.append(picture)
}
