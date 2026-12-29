import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"

import { readStartParameter } from "@workspace/backend/lib/channelPost"
import { SHOP_COPY } from "@workspace/ui/lib/shop-window"

import { DEFAULT_WIDGET_SCRIPT_URL } from "@/modules/integrations/constants"
import {
  loadShopPage,
  loadShopProduct,
  loadShopProducts,
  shopPageLanguage,
  shopPhotoPath,
} from "@/modules/shop-page/data"
import { ShopPageView } from "@/modules/shop-page/shop-page-view"
import { TELEGRAM_BOOT } from "@/modules/shop-page/telegram-boot"

type Props = {
  params: Promise<{ slug: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const one = (value: string | string[] | undefined) =>
  typeof value === "string" ? value : undefined

const load = async ({ params, searchParams }: Props) => {
  const [{ slug }, query] = await Promise.all([params, searchParams])
  const page = await loadShopPage(slug)

  if (!page) {
    notFound()
  }

  if (page.slug !== slug) {
    // An earlier address. Not a permanent redirect: browsers keep those, and
    // the owner may go back to the old one.
    const kept = new URLSearchParams()
    for (const key of ["p", "lang", "from", "tgWebAppStartParam"]) {
      const value = one(query[key])
      if (value) kept.set(key, value)
    }
    redirect(`/shop/${page.slug}${kept.size ? `?${kept}` : ""}`)
  }

  // A post in the shop's channel opens the shop inside Telegram this way.
  const productId =
    one(query.p) ??
    readStartParameter(one(query.tgWebAppStartParam))?.productId
  const [language, list, opened] = await Promise.all([
    shopPageLanguage(one(query.lang), page.language),
    loadShopProducts(slug),
    productId ? loadShopProduct(slug, productId) : null,
  ])

  return { page, language, list, opened }
}

export const generateMetadata = async (props: Props): Promise<Metadata> => {
  const { page, language, list, opened } = await load(props)
  const title = opened ? `${opened.name} | ${page.name}` : page.name
  const description =
    opened?.description?.replace(/\s+/g, " ").slice(0, 200) ||
    SHOP_COPY[language].previewText(page.name)
  const image =
    opened?.imageUrl ??
    list.products.find((product) => product.imageUrl)?.imageUrl ??
    shopPhotoPath(page.logoUrl)
  const images = image ? [{ url: image, alt: opened?.name ?? page.name }] : []
  const url = `/shop/${page.slug}${opened ? `?p=${opened.id}` : ""}`

  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    // Both are set in full, or the preview would show Osonflow's own picture.
    openGraph: {
      type: "website",
      siteName: page.name,
      title,
      description,
      url,
      images,
    },
    twitter: {
      card: images.length ? "summary_large_image" : "summary",
      title,
      description,
      images,
    },
  }
}

/**
 * For search results, about the product this address opens. Stars are only
 * named when real buyers gave them, and the page shows the same number.
 */
const describeForSearch = (
  page: Awaited<ReturnType<typeof load>>["page"],
  product: NonNullable<Awaited<ReturnType<typeof load>>["opened"]>
) =>
  JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    ...(product.description ? { description: product.description } : {}),
    ...(product.imageUrl
      ? { image: `https://www.osonflow.uz${product.imageUrl}` }
      : {}),
    offers: {
      "@type": "Offer",
      price: product.price,
      priceCurrency: "UZS",
      availability: `https://schema.org/${product.available ? "InStock" : "OutOfStock"}`,
      url: `https://www.osonflow.uz/shop/${page.slug}?p=${product.id}`,
    },
    ...(product.rating
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: product.rating.average,
            ratingCount: product.rating.count,
          },
        }
      : {}),
  }).replace(/</g, "\\u003c")

const Page = async (props: Props) => {
  const { page, language, list, opened } = await load(props)

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: TELEGRAM_BOOT }} />
      {opened ? (
        <script
          dangerouslySetInnerHTML={{
            __html: describeForSearch(page, opened),
          }}
          type="application/ld+json"
        />
      ) : null}
      <ShopPageView
        first={list}
        key={page.slug}
        language={language}
        opened={opened}
        page={{ ...page, logoUrl: shopPhotoPath(page.logoUrl) }}
        widgetOrigin={new URL(DEFAULT_WIDGET_SCRIPT_URL).origin}
      />
    </>
  )
}

export default Page
