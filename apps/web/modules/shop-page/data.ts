import { cache } from "react"
import { headers } from "next/headers"
import { fetchQuery } from "convex/nextjs"
import type { FunctionReturnType } from "convex/server"

import { api } from "@workspace/backend/_generated/api"
import {
  isShopLanguage,
  pickShopLanguage,
  type ShopLanguage,
} from "@workspace/ui/lib/shop-window"

export const SHOP_PAGE_SIZE = 24

export type ShopPage = NonNullable<
  FunctionReturnType<typeof api.public.shop.getPage>
>
export type ShopProductList = {
  products: ShopPageProduct[]
  /** Where the next products start; null at the end. */
  cursor: string | null
}
export type ShopPageProduct = NonNullable<
  FunctionReturnType<typeof api.public.shop.getPageProduct>
>

/**
 * Photos go through our own address: some networks here cannot reach Convex's,
 * and neither can some of the apps that draw link previews.
 */
export const shopPhotoPath = (url: string | null) => {
  const id = url?.match(/\/api\/storage\/([0-9a-f-]{36})$/i)?.[1]
  return id ? `/shop/photo/${id}` : null
}

export const withPhotoPath = (product: ShopPageProduct): ShopPageProduct => ({
  ...product,
  imageUrl: shopPhotoPath(product.imageUrl),
})

// Cached per request: the page and its metadata both need them.
export const loadShopPage = cache(async (slug: string) =>
  fetchQuery(api.public.shop.getPage, { slug })
)

export const loadShopProducts = cache(
  async (
    slug: string,
    search?: string,
    cursor?: string | null
  ): Promise<ShopProductList> => {
    const result = await fetchQuery(api.public.shop.listPageProducts, {
      slug,
      ...(search ? { search } : {}),
      paginationOpts: { numItems: SHOP_PAGE_SIZE, cursor: cursor ?? null },
    })

    return {
      products: result.page.map(withPhotoPath),
      cursor: result.isDone ? null : result.continueCursor,
    }
  }
)

export const loadShopProduct = cache(
  async (slug: string, productId: string) => {
    const product = await fetchQuery(api.public.shop.getPageProduct, {
      slug,
      productId,
    })

    return product ? withPhotoPath(product) : null
  }
)

export type ProductReviewList = {
  reviews: FunctionReturnType<typeof api.public.reviews.listForPage>["reviews"]
  hasMore: boolean
}

export const loadProductReviews = async (
  slug: string,
  productId: string,
  all: boolean
): Promise<ProductReviewList> => {
  const { reviews, hasMore } = await fetchQuery(
    api.public.reviews.listForPage,
    { slug, productId, ...(all ? { all } : {}) }
  )

  return {
    reviews: reviews.map((review) => ({
      ...review,
      photos: review.photos
        .map(shopPhotoPath)
        .filter((photo) => photo !== null),
    })),
    hasMore,
  }
}

/** `?lang=` when it was chosen on the page, or else the browser's own. */
export const shopPageLanguage = async (
  chosen: unknown,
  business?: ShopLanguage
) =>
  isShopLanguage(chosen)
    ? chosen
    : pickShopLanguage(
        ((await headers()).get("accept-language") ?? "").split(","),
        business
      )
