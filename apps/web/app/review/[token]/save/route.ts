import { fetchMutation } from "convex/nextjs"

import { api } from "@workspace/backend/_generated/api"

import { PRIVATE_HEADERS, withPhotoPaths } from "@/modules/reviews/page/data"

const MAX_BODY = 200_000

type Said = {
  name: string
  items: Array<{
    productId: string
    stars: number
    text: string
    photos: string[]
  }>
}

export const POST = async (
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) => {
  const { token } = await params

  try {
    const body = await request.text()

    if (body.length > MAX_BODY) {
      return Response.json({ error: "too_long" }, { status: 413 })
    }

    const { name, items } = JSON.parse(body) as Said
    const answer = await fetchMutation(api.public.reviews.save, {
      token,
      name,
      items: items.map(({ productId, stars, text, photos }) => ({
        productId,
        stars,
        text,
        photos,
      })),
    })

    return Response.json(
      "page" in answer
        ? { ...answer, page: withPhotoPaths(answer.page!) }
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
