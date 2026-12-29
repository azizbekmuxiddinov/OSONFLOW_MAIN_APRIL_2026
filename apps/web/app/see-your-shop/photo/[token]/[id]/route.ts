import { fetchAction, fetchQuery } from "convex/nextjs"

import { api } from "@workspace/backend/_generated/api"
import { fetchChannelPhoto } from "@workspace/backend/lib/telegramChannel"

const PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"])

/**
 * A photo from a previewed channel, passed on and kept nowhere. The address is
 * looked up, never taken from the request, so this fetches nothing but photos
 * found on that channel's own page.
 */
export const GET = async (
  _request: Request,
  { params }: { params: Promise<{ token: string; id: string }> }
) => {
  const missing = () => new Response(null, { status: 404 })

  try {
    const { token, id } = await params
    const load = async () => {
      const address = await fetchQuery(api.public.instantShop.getPhoto, {
        token,
        id,
      })
      return address ? { file: await fetchChannelPhoto(address) } : null
    }
    let photo = await load()

    if (photo && !photo.file) {
      // Telegram's addresses run out: the posts are read again for new ones.
      await fetchAction(api.public.instantShop.refreshPhotos, { token })
      photo = await load()
    }

    const file = photo?.file

    if (!file || !PHOTO_TYPES.has(file.type)) {
      return missing()
    }

    return new Response(file, {
      headers: {
        "Content-Type": file.type,
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "X-Content-Type-Options": "nosniff",
        "X-Robots-Tag": "noindex",
        "Cache-Control": "public, max-age=86400, s-maxage=86400",
      },
    })
  } catch {
    return missing()
  }
}
