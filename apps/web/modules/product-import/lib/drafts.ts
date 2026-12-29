import { isSameProduct } from "@workspace/backend/lib/channelCaption"
import { normalizeWords } from "@workspace/backend/lib/shop"

import { isSamePicture } from "./photos"

export type ImportPhoto = {
  id: string
  /** What goes on the product; the smaller copy is only for reading. */
  blob: Blob
  small: ArrayBuffer
  url: string
  caption?: string
  /** From a post: these do not count towards the photos chosen by hand. */
  isFromChannel?: boolean
}

/** The posts of the shop's channel a draft was made from. */
export type DraftPost = {
  channel: string
  ids: number[]
  isExact: boolean
  caption: string
  /** What its first photo looks like; see `pictureOf`. */
  picture: string | null
}

export type Draft = {
  id: string
  /** The first is the one customers see. */
  photoIds: string[]
  name: string
  price: number | undefined
  priceText?: string
  /** What the post says about money when it is not one plain price. */
  priceNote?: string
  description: string
  sizes: string
  problem?: string
  post?: DraftPost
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
  ...(into.post && from.post
    ? { post: { ...into.post, ids: [...into.post.ids, ...from.post.ids] } }
    : {}),
})

const asPost = (draft: Draft) => ({
  name: draft.name,
  isExact: draft.post?.isExact ?? false,
  caption: draft.post?.caption ?? "",
})

/**
 * Posts come newest first, so one that shows a product already on the list is
 * an older post of it: its price is out of date, and only its number is kept.
 * Other things under the same name are told apart by a number, because the
 * assistant tells products apart by name.
 */
export const addPosts = (current: Draft[], found: Draft[]) =>
  found.reduce((drafts, draft) => {
    const at = drafts.findIndex(
      (item) =>
        item.post &&
        draft.post &&
        isSameProduct(
          asPost(item),
          asPost(draft),
          isSamePicture(item.post.picture, draft.post.picture)
        )
    )

    if (at >= 0) {
      return drafts.map((item, index) =>
        index === at && item.post && draft.post
          ? {
              ...item,
              post: {
                ...item.post,
                ids: [...item.post.ids, ...draft.post.ids],
              },
            }
          : item
      )
    }

    return [...drafts, { ...draft, name: freeName(drafts, draft.name) }]
  }, current)

const freeName = (drafts: Draft[], name: string) => {
  const taken = new Set(drafts.map((draft) => normalizeWords(draft.name)))
  let next = name

  for (let number = 2; name && taken.has(normalizeWords(next)); number += 1) {
    next = `${name} ${number}`
  }

  return next
}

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
