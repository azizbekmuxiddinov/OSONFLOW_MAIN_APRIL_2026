const MAX_SIDE = 1200

/**
 * A phone photo made small enough for a chat: at most 1200 px and always JPEG,
 * the one format every messaging app accepts.
 */
export const prepareProductPhoto = async (file: File): Promise<Blob> => {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))

  const context = canvas.getContext("2d")

  if (!context) {
    throw new Error("No canvas")
  }

  // JPEG has no transparency; a cut-out product belongs on white, not black.
  context.fillStyle = "#ffffff"
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  return await new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("No image"))),
      "image/jpeg",
      0.86
    )
  )
}
