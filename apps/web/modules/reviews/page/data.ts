import type { FunctionReturnType } from "convex/server"

import type { api } from "@workspace/backend/_generated/api"
import type { ReviewPage } from "@workspace/backend/public/reviews"

import { shopPhotoPath } from "@/modules/shop-page/data"

/** What the page and its own server say to each other. */

export type { ReviewPage }
export type ReviewItem = ReviewPage["items"][number]
export type SaveAnswer = FunctionReturnType<typeof api.public.reviews.save>
export type PhotoAnswer = FunctionReturnType<typeof api.public.reviews.addPhoto>

export const PRIVATE_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
}

/** Photos through our own address: some networks here cannot reach Convex. */
export const withPhotoPaths = (page: ReviewPage): ReviewPage => ({
  ...page,
  items: page.items.map((item) => ({
    ...item,
    imageUrl: shopPhotoPath(item.imageUrl),
    photos: item.photos.map((photo) => ({
      ...photo,
      url: shopPhotoPath(photo.url),
    })),
  })),
})
