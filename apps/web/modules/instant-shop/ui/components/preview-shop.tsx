"use client"

import { useMemo } from "react"

import type { ShopLanguage } from "@workspace/ui/lib/shop-window"

import type { ShopPage, ShopProductList } from "@/modules/shop-page/data"
import type { ShopPreview } from "@/modules/shop-page/preview"
import { ShopPageView } from "@/modules/shop-page/shop-page-view"

import type { Preview } from "../../lib/api"
import { sayAsk } from "../../lib/ask-message"

export const PreviewShop = ({
  preview,
  token,
  language,
}: {
  preview: Preview
  token: string
  language: ShopLanguage
}) => {
  const page: ShopPage = {
    slug: "preview",
    name: preview.title,
    language: preview.language,
    // Only the name of this browser's cart.
    organizationId: `preview:${token.slice(0, 12)}`,
    takesOrders: true,
    ordersHere: true,
    delivery: { fee: 0, freeFrom: null, note: null },
    monthly: null,
    telegramBot: null,
    color: null,
    logoUrl: null,
  }
  const first = useMemo<ShopProductList>(
    () => ({
      products: preview.products.map(({ hasPhoto, ...product }) => ({
        ...product,
        imageUrl: hasPhoto
          ? `/see-your-shop/photo/${token}/${product.id}`
          : null,
      })),
      cursor: null,
    }),
    [preview.products, token]
  )
  const shown = useMemo<ShopPreview>(
    () => ({ path: `/see-your-shop/shop/${token}`, ask: sayAsk }),
    [token]
  )

  return (
    <ShopPageView
      first={first}
      language={language}
      opened={null}
      page={page}
      preview={shown}
      widgetOrigin="https://www.osonflow.uz"
    />
  )
}
