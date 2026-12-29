import { fetchAction, fetchMutation, fetchQuery } from "convex/nextjs"

import { api } from "@workspace/backend/_generated/api"

import { withPhotoPath } from "@/modules/shop-page/data"
import type { CartRequest } from "@/modules/shop-page/cart-api"

const MAX_BODY = 32_000
const functions = api.public.shopCheckout

const run = async (slug: string, request: CartRequest) => {
  if (request.action === "forget") {
    return await fetchMutation(functions.forget, {
      slug,
      token: request.token,
    })
  }

  const proof = {
    slug,
    token: request.token,
    ...(request.initData ? { initData: request.initData } : {}),
  }

  if (request.action === "orders") {
    return await fetchQuery(functions.orders, proof)
  }

  if (request.action === "review_link") {
    return await fetchAction(api.public.reviews.linkFromOrder, {
      ...proof,
      number: request.number,
    })
  }

  const cart = {
    ...proof,
    lines: request.lines,
    ...(request.promoCode ? { promoCode: request.promoCode } : {}),
    ...(request.useBonus ? { useBonus: true } : {}),
  }
  const result =
    request.action === "place"
      ? await fetchMutation(functions.place, {
          ...cart,
          key: request.key,
          agreedTotal: request.agreedTotal,
          name: request.name,
          phone: request.phone,
          address: request.address,
          note: request.note,
          ...(request.monthlyMonths
            ? { monthlyMonths: request.monthlyMonths }
            : {}),
          language: request.language,
          website: request.website,
          ...(request.from ? { from: request.from } : {}),
        })
      : await fetchMutation(functions.review, {
          ...cart,
          ...(request.phone ? { phone: request.phone } : {}),
        })

  if (!("review" in result)) {
    return result
  }

  return {
    ...result,
    review: {
      ...result.review,
      lines: result.review.lines.map((line) => ({
        ...line,
        item: line.item && withPhotoPath(line.item),
      })),
      suggestions: result.review.suggestions.map(withPhotoPath),
    },
  }
}

/**
 * The cart, through our own address: the page then needs no connection to
 * Convex, which some networks here cannot reach. Who is asking and what it
 * costs are both decided there.
 */
export const POST = async (
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) => {
  const { slug } = await params

  try {
    const body = await request.text()

    if (body.length > MAX_BODY) {
      return Response.json({ error: "too_long" }, { status: 413 })
    }

    return Response.json(await run(slug, JSON.parse(body) as CartRequest), {
      headers: { "Cache-Control": "no-store" },
    })
  } catch {
    return Response.json({ error: "unavailable" }, { status: 502 })
  }
}
