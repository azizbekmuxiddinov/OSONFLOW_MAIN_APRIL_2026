"use client"

import { useEffect, useRef, useState } from "react"
import { useAction, useMutation } from "convex/react"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import type { ChannelDraft } from "@workspace/backend/lib/channelProducts"
import { detectOrderUpdateLanguage } from "@workspace/backend/lib/orderUpdates"
import {
  MAX_IMPORT_PHOTOS,
  PHOTOS_PER_CALL,
} from "@workspace/backend/lib/productPhotos"

import { channelProblem } from "@/modules/channel/lib/problems"
import { errorText } from "@/modules/shop/lib/money"

import {
  addDrafts,
  addPosts as addPostDrafts,
  joinDrafts,
  splitSizes,
  type Draft,
  type ImportPhoto,
} from "../lib/drafts"
import { pictureOf, preparePhoto } from "../lib/photos"

/** One is what customers see; the others let the owner choose a better one. */
const PHOTOS_PER_POST = 3
const POSTS_AT_ONCE = 4

/** Runs over the items a few at a time, keeping their order. */
const inTurns = async <T, R>(
  items: T[],
  atOnce: number,
  work: (item: T) => Promise<R>
) => {
  const results: R[] = []
  let next = 0

  await Promise.all(
    Array.from({ length: Math.min(atOnce, items.length) }, async () => {
      while (next < items.length) {
        const index = next
        next += 1
        results[index] = await work(items[index]!)
      }
    })
  )

  return results
}

/** What is known about a channel after reading some of it. */
export type ChannelWork = {
  channel: string
  title: string
  /** Where the older posts start; null at the end, or when none were asked. */
  older: number | null
  left: { sold: number; several: number; other: number; known: number }
}

const emptyDraft = (photoIds: string[]): Draft => ({
  id: crypto.randomUUID(),
  photoIds,
  name: "",
  price: undefined,
  description: "",
  sizes: "",
})

/** Photos in, product drafts out, products added: everything but the screen. */
export const usePhotoImport = () => {
  const readPhotos = useAction(api.private.productImport.readPhotos)
  const getPostPhoto = useAction(api.private.productImport.getPostPhoto)
  const generateUploadUrl = useMutation(
    api.private.products.generateImageUploadUrl
  )
  const create = useMutation(api.private.products.create)
  const readProducts = useAction(api.private.telegramChannel.readProducts)
  const readWaiting = useAction(api.private.telegramChannel.readWaiting)
  const getChannelPhoto = useAction(api.private.telegramChannel.getPhoto)
  const settlePosts = useMutation(api.private.telegramChannel.settlePosts)

  const [photos, setPhotos] = useState<ImportPhoto[]>([])
  const [drafts, setDrafts] = useState<Draft[]>([])
  /** Photos no product came out of, and why when it was a failure. */
  const [left, setLeft] = useState<string[]>([])
  const [problem, setProblem] = useState<string | null>(null)
  const [unopened, setUnopened] = useState(0)
  const [progress, setProgress] = useState<{
    done: number
    total: number
  } | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [channel, setChannel] = useState<ChannelWork | null>(null)
  const [isReadingChannel, setIsReadingChannel] = useState(false)
  const [channelNote, setChannelNote] = useState<string | null>(null)

  // State is a render late, and a double tap is faster than that.
  const isAdding = useRef(false)
  const isAsking = useRef(false)
  const urls = useRef<string[]>([])
  useEffect(
    () => () => {
      urls.current.forEach((url) => URL.revokeObjectURL(url))
    },
    []
  )

  const room =
    MAX_IMPORT_PHOTOS - photos.filter((photo) => !photo.isFromChannel).length

  const read = async (batch: ImportPhoto[]) => {
    setProblem(null)
    setProgress({ done: 0, total: batch.length })

    for (let start = 0; start < batch.length; start += PHOTOS_PER_CALL) {
      const part = batch.slice(start, start + PHOTOS_PER_CALL)

      try {
        const found = await readPhotos({
          photos: part.map(({ small, caption }) => ({ data: small, caption })),
        })
        const placed = new Set(found.flatMap((product) => product.photos))

        setDrafts((current) =>
          addDrafts(
            current,
            found.map((product) => ({
              ...emptyDraft(product.photos.map((index) => part[index]!.id)),
              name: product.name,
              price: product.price,
              priceText: product.priceText,
              description: product.description,
              sizes: product.sizes.join(", "),
            }))
          )
        )
        setLeft((current) => [
          ...current,
          ...part.filter((_, index) => !placed.has(index)).map(({ id }) => id),
        ])
        setProgress({
          done: Math.min(start + PHOTOS_PER_CALL, batch.length),
          total: batch.length,
        })
      } catch (error) {
        // Whatever stopped this one stops the next one too.
        setProblem(
          errorText(error, "The photos couldn't be read this time. Try again.")
        )
        setLeft((current) => [
          ...current,
          ...batch.slice(start).map(({ id }) => id),
        ])
        break
      }
    }

    setProgress(null)
  }

  const open = async (sources: Array<() => Promise<ImportPhoto>>) => {
    const wanted = sources.slice(0, Math.max(0, room))
    const opened: ImportPhoto[] = []
    let failed = 0

    setUnopened(0)
    setProgress({ done: 0, total: wanted.length })

    for (const source of wanted) {
      try {
        const photo = await source()
        urls.current.push(photo.url)
        opened.push(photo)
      } catch {
        failed += 1
      }
    }

    setUnopened(failed)
    setPhotos((current) => [...current, ...opened])

    if (opened.length) {
      await read(opened)
    } else {
      setProgress(null)
    }
  }

  const addFiles = (files: File[]) =>
    open(files.map((file) => () => preparePhoto(file)))

  const addPosts = (mediaIds: string[]) =>
    open(
      mediaIds.map((mediaId) => async () => {
        const { data, type, caption } = await getPostPhoto({ mediaId })

        return preparePhoto(new File([data], "post", { type }), caption)
      })
    )

  /* ── the shop's Telegram channel ─────────────────────────────────────── */

  /** The photo says what the words under it do not. */
  const nameFromPhotos = async (nameless: Draft[], opened: ImportPhoto[]) => {
    const named = new Map<string, Partial<Draft> | null>()
    // The other products of the channel are named in its own language too.
    const language = detectOrderUpdateLanguage(
      nameless.map((draft) => draft.post?.caption ?? "")
    )

    for (let start = 0; start < nameless.length; start += PHOTOS_PER_CALL) {
      const part = nameless.slice(start, start + PHOTOS_PER_CALL)
      const found = await readPhotos({
        photos: part.map((draft) => ({
          data: opened.find((photo) => photo.id === draft.photoIds[0])!.small,
          caption: draft.post?.caption,
        })),
        ...(language ? { language } : {}),
      })

      part.forEach((draft, index) => {
        const product = found.find((item) => item.photos.includes(index))

        named.set(
          draft.id,
          product
            ? {
                name: product.name,
                description: product.description || draft.description,
                sizes: draft.sizes || product.sizes.join(", "),
                // What the words say about money comes before a guess at them.
                ...(draft.price === undefined && !draft.priceNote
                  ? { price: product.price, priceText: product.priceText }
                  : {}),
              }
            : null
        )
      })
    }

    return named
  }

  const openPosts = async (name: string, found: ChannelDraft[]) => {
    setProgress({ done: 0, total: found.length })

    const opened = await inTurns(found, POSTS_AT_ONCE, async (item) => {
      const pictures: ImportPhoto[] = []

      for (const url of item.photos.slice(0, PHOTOS_PER_POST)) {
        try {
          const photo = await getChannelPhoto({ url })

          if (photo) {
            const file = new File([photo.data], "post", { type: photo.type })
            pictures.push({
              ...(await preparePhoto(file, item.caption)),
              isFromChannel: true,
            })
          }
        } catch {
          // One photo less; the product is still worth offering.
        }
      }

      pictures.forEach((photo) => urls.current.push(photo.url))
      setProgress((current) =>
        current ? { ...current, done: current.done + 1 } : current
      )

      const draft: Draft = {
        ...emptyDraft(pictures.map((photo) => photo.id)),
        name: item.name,
        description: item.description,
        price: item.price,
        priceText: item.priceText,
        priceNote: item.priceNote,
        sizes: item.sizes.join(", "),
        post: {
          channel: name,
          ids: [item.postId],
          isExact: item.isExact,
          caption: item.caption,
          picture: pictures[0]
            ? await pictureOf(pictures[0].blob).catch(() => null)
            : null,
        },
      }

      return { draft, pictures }
    })
    const pictures = opened.flatMap((item) => item.pictures)
    const all = opened.map((item) => item.draft)
    const nameless = all.filter((draft) => !draft.name && draft.photoIds.length)
    let named = new Map<string, Partial<Draft> | null>()

    if (nameless.length) {
      try {
        named = await nameFromPhotos(nameless, pictures)
      } catch (error) {
        setChannelNote(
          errorText(error, "The photos couldn't be read this time. Try again.")
        )
      }
    }

    // Neither its words nor its photo have anything for sale.
    const isNothing = (draft: Draft) =>
      named.get(draft.id) === null &&
      draft.price === undefined &&
      !draft.priceNote
    const drafts = all
      .filter((draft) => !isNothing(draft))
      .map((draft) => ({ ...draft, ...(named.get(draft.id) ?? {}) }))

    setPhotos((current) => [...current, ...pictures])
    setDrafts((current) => addPostDrafts(current, drafts))

    return all.length - drafts.length
  }

  const askChannel = async (work: () => Promise<void>) => {
    if (isAsking.current) {
      return
    }

    isAsking.current = true
    setChannelNote(null)
    setIsReadingChannel(true)

    try {
      await work()
    } catch (error) {
      setChannelNote(
        errorText(error, "The posts couldn't be read this time. Try again.")
      )
    } finally {
      isAsking.current = false
      setIsReadingChannel(false)
      setProgress(null)
    }
  }

  /** Twenty posts at a time, going on from where it stopped. */
  const addChannel = (typed: string) =>
    askChannel(async () => {
      const isMore = channel !== null && channel.channel === typed
      const reading = await readProducts({
        channel: typed,
        before: isMore ? (channel.older ?? undefined) : undefined,
      })

      if (!reading.ok) {
        setChannelNote(channelProblem(reading.problem))
        return
      }

      const { name, title } = reading.channel
      const nothing = await openPosts(name, reading.drafts)
      const before = isMore
        ? channel.left
        : { sold: 0, several: 0, other: 0, known: 0 }

      setChannel({
        channel: name,
        title,
        older: reading.older,
        left: {
          sold: before.sold + reading.left.sold,
          several: before.several + reading.left.several,
          other: before.other + reading.left.other + nothing,
          known: before.known + reading.known,
        },
      })
    })

  /** What was found while nobody was looking. */
  const addWaiting = (name: string) =>
    askChannel(async () => {
      await openPosts(name, await readWaiting({}))
    })

  const change = (id: string, next: Partial<Draft>) =>
    setDrafts((current) =>
      current.map((draft) =>
        draft.id === id ? { ...draft, problem: undefined, ...next } : draft
      )
    )

  const drop = (id: string) =>
    setDrafts((current) => current.filter((draft) => draft.id !== id))

  const settle = async (posts: Draft["post"][], kind: "added" | "skipped") => {
    const ids = new Map<string, number[]>()

    for (const post of posts) {
      if (post) {
        ids.set(post.channel, [...(ids.get(post.channel) ?? []), ...post.ids])
      }
    }

    for (const [name, list] of ids) {
      await settlePosts({
        channel: name,
        added: kind === "added" ? list : [],
        skipped: kind === "skipped" ? list : [],
      }).catch(() => {
        // Then it is only offered once more.
      })
    }
  }

  const remove = (id: string) => {
    void settle([drafts.find((draft) => draft.id === id)?.post], "skipped")
    drop(id)
  }

  /** This one is another photo of the product above it. */
  const joinAbove = (id: string) =>
    setDrafts((current) => {
      const at = current.findIndex((draft) => draft.id === id)

      return at < 1
        ? current
        : current.flatMap((draft, index) =>
            index === at
              ? []
              : [index === at - 1 ? joinDrafts(draft, current[at]!) : draft]
          )
    })

  const setMainPhoto = (id: string, photoId: string) =>
    setDrafts((current) =>
      current.map((draft) =>
        draft.id === id
          ? {
              ...draft,
              photoIds: [
                photoId,
                ...draft.photoIds.filter((item) => item !== photoId),
              ],
            }
          : draft
      )
    )

  /** The photo in front turns out to be a product of its own. */
  const splitOff = (id: string) =>
    setDrafts((current) =>
      current.flatMap((draft) =>
        draft.id === id && draft.photoIds.length > 1
          ? [
              { ...draft, photoIds: draft.photoIds.slice(1) },
              emptyDraft(draft.photoIds.slice(0, 1)),
            ]
          : [draft]
      )
    )

  const readAgain = () => {
    const again = photos.filter((photo) => left.includes(photo.id))
    setLeft([])
    void read(again)
  }

  const fillInByHand = () => {
    setDrafts((current) => [...current, ...left.map((id) => emptyDraft([id]))])
    setLeft([])
    setProblem(null)
  }

  const dismissLeft = () => {
    setLeft([])
    setProblem(null)
  }

  const add = async (draft: Draft) => {
    const photo = photos.find((item) => item.id === draft.photoIds[0])
    let imageStorageId: Id<"_storage"> | undefined

    if (photo) {
      const response = await fetch(await generateUploadUrl({}), {
        method: "POST",
        headers: { "content-type": photo.blob.type },
        body: photo.blob,
      })

      if (!response.ok) {
        throw new Error("Upload failed")
      }

      imageStorageId = (await response.json()).storageId
    }

    await create({
      name: draft.name,
      price: draft.price!,
      description: draft.description.trim() || undefined,
      options: splitSizes(draft.sizes).map((name) => ({ name })),
      imageStorageId,
    })
  }

  /** Adds the ready ones, one after another; one that fails stays and says why. */
  const addAll = async (ready: Draft[]) => {
    if (isAdding.current) {
      return null
    }

    let added = 0
    const posts: Draft["post"][] = []
    isAdding.current = true
    setIsSaving(true)

    for (const draft of ready) {
      try {
        await add(draft)
        added += 1
        posts.push(draft.post)
        drop(draft.id)
      } catch (error) {
        change(draft.id, {
          problem: errorText(error, "Couldn't add it. Try again."),
        })
      }
    }

    await settle(posts, "added")
    isAdding.current = false
    setIsSaving(false)

    return added
  }

  return {
    photos,
    drafts,
    left,
    problem,
    unopened,
    progress,
    isSaving,
    room,
    addFiles,
    addPosts,
    channel,
    channelNote,
    isReadingChannel,
    addChannel,
    addWaiting,
    change,
    remove,
    joinAbove,
    setMainPhoto,
    splitOff,
    readAgain,
    fillInByHand,
    dismissLeft,
    addAll,
  }
}
