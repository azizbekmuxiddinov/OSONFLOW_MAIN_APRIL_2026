"use client"

import { useEffect, useRef, useState } from "react"
import { useAction, useMutation } from "convex/react"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import {
  MAX_IMPORT_PHOTOS,
  PHOTOS_PER_CALL,
} from "@workspace/backend/lib/productPhotos"

import { errorText } from "@/modules/shop/lib/money"

import {
  addDrafts,
  joinDrafts,
  splitSizes,
  type Draft,
  type ImportPhoto,
} from "../lib/drafts"
import { preparePhoto } from "../lib/photos"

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

  // State is a render late, and a double tap is faster than that.
  const isAdding = useRef(false)
  const urls = useRef<string[]>([])
  useEffect(
    () => () => {
      urls.current.forEach((url) => URL.revokeObjectURL(url))
    },
    []
  )

  const room = MAX_IMPORT_PHOTOS - photos.length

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

  const change = (id: string, next: Partial<Draft>) =>
    setDrafts((current) =>
      current.map((draft) =>
        draft.id === id ? { ...draft, problem: undefined, ...next } : draft
      )
    )

  const remove = (id: string) =>
    setDrafts((current) => current.filter((draft) => draft.id !== id))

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
    isAdding.current = true
    setIsSaving(true)

    for (const draft of ready) {
      try {
        await add(draft)
        added += 1
        remove(draft.id)
      } catch (error) {
        change(draft.id, {
          problem: errorText(error, "Couldn't add it. Try again."),
        })
      }
    }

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
