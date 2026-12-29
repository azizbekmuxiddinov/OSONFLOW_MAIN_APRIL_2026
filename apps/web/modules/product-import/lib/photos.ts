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
