import { normalizeWords, searchProducts } from "./shop"

// In a file of its own because the shop page runs it on the customer's phone:
// next to anything that reads the database, it brings all of that along.

const MAX_SEARCH_RESULTS = 48

/** Close enough to stand under an exact match: another word for it. */
const SAME_THING = 0.65

/**
 * Search as it is typed: every word has to start a word of the product, in
 * either alphabet. Other words for the same thing come after those, and wrong
 * letters are only guessed at when nothing else was found.
 */
export const searchShop = <
  T extends {
    name: string
    description?: string | null
    options?: Array<{ name: string }>
  },
>(
  products: T[],
  search: string
): T[] => {
  const words = normalizeWords(search).split(" ").filter(Boolean)

  if (words.length === 0) {
    return []
  }

  const inWords = (text: string) => {
    const own = normalizeWords(text).split(" ")
    return words.every((word) => own.some((item) => item.startsWith(word)))
  }
  const byName = products.filter((product) => inWords(product.name))
  const byAll = products.filter(
    (product) =>
      !byName.includes(product) &&
      inWords(
        [
          product.name,
          product.description ?? "",
          ...(product.options ?? []).map((option) => option.name),
        ].join(" ")
      )
  )
  const found = [...byName, ...byAll]
  // With something found, only what is sure to be the same thing joins it.
  const close = searchProducts(
    products,
    search,
    found.length ? SAME_THING : undefined
  ).filter((product) => !found.includes(product))

  return [...found, ...close].slice(0, MAX_SEARCH_RESULTS)
}
