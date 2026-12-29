import { normalizeWords } from "@workspace/backend/lib/shop"

export type ImportPhoto = {
  id: string
  /** What goes on the product; the smaller copy is only for reading. */
  blob: Blob
  small: ArrayBuffer
  url: string
  caption?: string
}

export type Draft = {
  id: string
  /** The first is the one customers see. */
  photoIds: string[]
  name: string
  price: number | undefined
  priceText?: string
  description: string
  sizes: string
  problem?: string
}

export const splitSizes = (text: string) =>
  Array.from(
    new Map(
      text
        .split(/[,;\n]+/)
        .map((size) => size.replace(/\s+/g, " ").trim().slice(0, 40))
        .filter(Boolean)
        .map((size) => [normalizeWords(size) || size, size] as const)
    ).values()
  )

export const joinDrafts = (into: Draft, from: Draft): Draft => ({
  ...into,
  photoIds: [...into.photoIds, ...from.photoIds],
  name: into.name || from.name,
  description: into.description || from.description,
  sizes: into.sizes || from.sizes,
  ...(into.price === undefined
    ? { price: from.price, priceText: from.priceText }
    : {}),
})

/** The same product may be split over two reads; its name brings it together. */
export const addDrafts = (current: Draft[], found: Draft[]) =>
  found.reduce((drafts, draft) => {
    const key = normalizeWords(draft.name)
    const at = key
      ? drafts.findIndex((item) => normalizeWords(item.name) === key)
      : -1

    return at < 0
      ? [...drafts, draft]
      : drafts.map((item, index) =>
          index === at ? joinDrafts(item, draft) : item
        )
  }, current)

export type DraftNeeds = "name" | "price" | "other_name" | null

/** What still stops each product from being added. */
export const needsOf = (drafts: Draft[], taken: string[]) => {
  const names = new Set(taken.map(normalizeWords))

  return new Map<string, DraftNeeds>(
    drafts.map((draft) => {
      const key = normalizeWords(draft.name)
      const isTaken = key !== "" && names.has(key)
      names.add(key)

      return [
        draft.id,
        !draft.name.trim()
          ? "name"
          : isTaken
            ? "other_name"
            : !draft.price
              ? "price"
              : null,
      ]
    })
  )
}
