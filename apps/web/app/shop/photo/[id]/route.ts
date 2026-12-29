const PHOTO_TYPES = new Set([
  "image/avif",
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/webp",
])

/**
 * A product photo from file storage, under our own address. Storage also holds
 * files of other kinds, and a page or an SVG served from this domain could run
 * scripts on it, so only plain pictures are let through.
 */
export const GET = async (
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) => {
  const { id } = await params
  const missing = () => new Response(null, { status: 404 })

  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return missing()
  }

  const file = await fetch(
    `${process.env.NEXT_PUBLIC_CONVEX_URL}/api/storage/${id}`,
    { cache: "no-store" }
  ).catch(() => null)
  const type = file?.headers.get("content-type")?.split(";")[0]?.trim() ?? ""

  if (!file?.ok || !PHOTO_TYPES.has(type.toLowerCase())) {
    // Not awaited: Next keeps its own copy of the body, and cancelling only
    // this one never settles.
    void file?.body?.cancel().catch(() => undefined)
    return missing()
  }

  return new Response(file.body, {
    headers: {
      "Content-Type": type,
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "X-Content-Type-Options": "nosniff",
      // A photo never changes under the same id. A day is how long one the
      // owner removed can linger; after it the next visitor still gets it at
      // once, while a fresh copy is fetched behind them.
      "Cache-Control":
        "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
    },
  })
}
