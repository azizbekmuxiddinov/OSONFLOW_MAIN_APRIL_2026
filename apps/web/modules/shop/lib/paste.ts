import { parseAmount } from "./money"

export type PastedProduct = {
  name: string
  price: number
  stock?: number
  description?: string
}

/**
 * Rows copied out of Excel or Google Sheets: name, price, then how many are
 * left and a description if they are there. A row without a price, such as the
 * column headings, is left out and counted.
 */
export const parsePastedProducts = (text: string) => {
  const rows = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
  const products: PastedProduct[] = []

  for (const row of rows) {
    const cells = row
      .split(row.includes("\t") ? "\t" : ";")
      .map((cell) => cell.trim().replace(/^"|"$/g, ""))
    const [name, price, stock, ...rest] = cells
    const amount = parseAmount(price ?? "")

    if (!name || !amount) {
      continue
    }

    const count = stock && /^\d+$/.test(stock) ? Number(stock) : undefined
    const description = [count === undefined ? stock : undefined, ...rest]
      .filter(Boolean)
      .join(" ")

    products.push({
      name: name.slice(0, 120),
      price: amount,
      ...(count !== undefined ? { stock: count } : {}),
      ...(description ? { description } : {}),
    })
  }

  return { products, unread: rows.length - products.length }
}
