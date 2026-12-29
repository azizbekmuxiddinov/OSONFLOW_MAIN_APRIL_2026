import type { FunctionReturnType } from "convex/server"

import type { api } from "@workspace/backend/_generated/api"
import type { ShopLanguage } from "@workspace/ui/lib/shop-window"

/** What the page and its own server say to each other about a cart. */

type Functions = typeof api.public.shopCheckout

export type ReviewResult = FunctionReturnType<Functions["review"]>
export type PlaceResult = FunctionReturnType<Functions["place"]>
export type ShopOrder = FunctionReturnType<Functions["orders"]>[number]
export type CartReview = Extract<ReviewResult, { review: unknown }>["review"]

export type PlacedOrder = {
  number: number
  /** The shop already had this very order from a moment ago. */
  isRepeat: boolean
  bonusToEarn: number
}

type Proof = { token: string; initData?: string }
type Cart = Proof & {
  lines: Array<{ id: string; option?: string; quantity: number }>
  promoCode?: string
  useBonus?: boolean
}

type ReviewRequest = Cart & { phone?: string }

export type PlaceRequest = Cart & {
  key: string
  agreedTotal: number
  name: string
  phone: string
  address: string
  note?: string
  monthlyMonths?: number
  /** The post in the shop's Telegram channel that led here. */
  from?: string
  language: ShopLanguage
  website?: string
}

export type CartRequest =
  | (ReviewRequest & { action: "review" })
  | (PlaceRequest & { action: "place" })
  | (Proof & { action: "orders" })
  | (Proof & { action: "review_link"; number: number })
  | { action: "forget"; token: string }

const TIMEOUT_MS = 25_000

/** Throws when there was no answer, which is not the same as a refusal. */
const ask = async <T>(slug: string, body: CartRequest): Promise<T> => {
  const request = new AbortController()
  const timeout = window.setTimeout(() => request.abort(), TIMEOUT_MS)

  try {
    const response = await fetch(`/shop/${slug}/cart`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: request.signal,
    })

    if (!response.ok) {
      throw new Error("Unavailable")
    }

    return (await response.json()) as T
  } finally {
    window.clearTimeout(timeout)
  }
}

export const cartApi = {
  review: (slug: string, cart: ReviewRequest) =>
    ask<ReviewResult>(slug, { action: "review", ...cart }),
  place: (slug: string, order: PlaceRequest) =>
    ask<PlaceResult>(slug, { action: "place", ...order }),
  orders: (slug: string, proof: Proof) =>
    ask<ShopOrder[]>(slug, { action: "orders", ...proof }),
  /** Null when this order can't be rated. */
  reviewLink: (slug: string, proof: Proof, number: number) =>
    ask<{ token: string } | null>(slug, {
      action: "review_link",
      ...proof,
      number,
    }),
  /** This is not them any more: the chat their orders opened closes here. */
  forget: (slug: string, token: string) =>
    ask<null>(slug, { action: "forget", token }),
}
