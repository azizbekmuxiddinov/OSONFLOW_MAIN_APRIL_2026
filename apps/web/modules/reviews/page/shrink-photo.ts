const MAX_SIDE = 1280
const MAX_BYTES = 590 * 1024

/**
 * A phone's photo as a JPEG small enough to send over a weak network. Drawing
 * it again also leaves behind where and when it was taken. Null when it cannot
 * be read as a picture.
 */
export const shrinkPhoto = async (file: File): Promise<Blob | null> => {
  const url = URL.createObjectURL(file)

  try {
    const image = new Image()
    image.src = url
    await image.decode()

    for (const [side, quality] of [
      [MAX_SIDE, 0.82],
      [MAX_SIDE, 0.6],
      [900, 0.55],
    ] as const) {
      const scale = Math.min(
        1,
        side / Math.max(image.naturalWidth, image.naturalHeight)
      )
      const canvas = document.createElement("canvas")
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))

      const context = canvas.getContext("2d")

      if (!context) {
        return null
      }

      // A see-through picture would turn black as a JPEG.
      context.fillStyle = "#fff"
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality)
      )

      if (blob && blob.size <= MAX_BYTES) {
        return blob
      }
    }
  } catch {
    // Not a picture this phone can open.
  } finally {
    URL.revokeObjectURL(url)
  }

  return null
}
