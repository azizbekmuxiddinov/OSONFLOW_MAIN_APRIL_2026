import { fetchAction } from "convex/nextjs"

import { api } from "@workspace/backend/_generated/api"
import { MAX_REVIEW_PHOTO_BYTES } from "@workspace/backend/lib/reviewRules"

import { PRIVATE_HEADERS } from "@/modules/reviews/page/data"
import { shopPhotoPath } from "@/modules/shop-page/data"

/** One photo, already made small by the page. Checked again where it is kept. */
export const POST = async (
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) => {
  const { token } = await params

  try {
    if (
      Number(request.headers.get("content-length") ?? 0) >
      MAX_REVIEW_PHOTO_BYTES
    ) {
      return Response.json({ status: "not_a_photo" }, { status: 413 })
    }

    const answer = await fetchAction(api.public.reviews.addPhoto, {
      token,
      photo: await request.arrayBuffer(),
    })

    return Response.json(
      answer.status === "ok"
        ? { ...answer, url: shopPhotoPath(answer.url) }
        : answer,
      { headers: PRIVATE_HEADERS }
    )
  } catch {
    return Response.json(
      { error: "unavailable" },
      { status: 502, headers: PRIVATE_HEADERS }
    )
  }
}
