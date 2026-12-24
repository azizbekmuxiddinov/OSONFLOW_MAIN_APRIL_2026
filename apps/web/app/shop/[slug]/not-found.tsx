import type { Metadata } from "next"

import { SHOP_COPY } from "@workspace/ui/lib/shop-window"

import { shopPageLanguage } from "@/modules/shop-page/data"
import "@/modules/shop-page/shop-page.css"

export const metadata: Metadata = { robots: { index: false, follow: false } }

const NotFound = async () => {
  const language = await shopPageLanguage(undefined, "uz")
  const copy = SHOP_COPY[language]

  return (
    <main
      className="shop-page shop-page-lost"
      id="main"
      lang={language}
      translate="no"
    >
      <title>{copy.notFound}</title>
      <h1>{copy.notFound}</h1>
      <p>{copy.notFoundHint}</p>
    </main>
  )
}

export default NotFound
