import { prepareProductPhoto } from "@/modules/shop/lib/photo"

import type { ImportPhoto } from "./drafts"

/** Large enough to read a price tag, small enough to cost next to nothing. */
const READING_SIDE = 768

const shrink = async (blob: Blob): Promise<ArrayBuffer> => {
  const bitmap = await createImageBitmap(blob)
  const scale = Math.min(
    1,
    READING_SIDE / Math.max(bitmap.width, bitmap.height)
  )
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  const small = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.8)
  )

  if (!small) {
    throw new Error("No image")
  }

  return await small.arrayBuffer()
}

const LOOK_WIDTH = 9
const LOOK_HEIGHT = 8

/**
 * A photo in 64 signs: whether each spot is lighter than the one beside it. The
 * same photo posted again gives nearly the same signs, whatever its size.
 */
export const pictureOf = async (blob: Blob) => {
  const bitmap = await createImageBitmap(blob)
  const canvas = document.createElement("canvas")
  canvas.width = LOOK_WIDTH
  canvas.height = LOOK_HEIGHT
  const context = canvas.getContext("2d", { willReadFrequently: true })
  context?.drawImage(bitmap, 0, 0, LOOK_WIDTH, LOOK_HEIGHT)
  bitmap.close()

  const data = context?.getImageData(0, 0, LOOK_WIDTH, LOOK_HEIGHT).data

  if (!data) {
    return null
  }

  const light = (x: number, y: number) => {
    const at = (y * LOOK_WIDTH + x) * 4
    return data[at]! * 0.3 + data[at + 1]! * 0.59 + data[at + 2]! * 0.11
  }
  let signs = ""

  for (let y = 0; y < LOOK_HEIGHT; y += 1) {
    for (let x = 0; x < LOOK_WIDTH - 1; x += 1) {
      signs += light(x, y) > light(x + 1, y) ? "1" : "0"
    }
  }

  return signs
}

const DIFFERENT_SIGNS = 6

export const isSamePicture = (left: string | null, right: string | null) =>
  left !== null &&
  right !== null &&
  left.length === right.length &&
  Array.from(left).filter((sign, index) => sign !== right[index]).length <=
    DIFFERENT_SIGNS

/** Throws when the browser cannot open the picture. */
export const preparePhoto = async (
  file: File,
  caption?: string
): Promise<ImportPhoto> => {
  const blob = await prepareProductPhoto(file)

  return {
    id: crypto.randomUUID(),
    blob,
    small: await shrink(blob),
    url: URL.createObjectURL(blob),
    caption,
  }
}
