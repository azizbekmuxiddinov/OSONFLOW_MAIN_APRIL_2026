import { notFound } from "next/navigation"
import { fetchQuery } from "convex/nextjs"

import { api } from "@workspace/backend/_generated/api"

import { PreviewShop } from "@/modules/instant-shop/ui/components/preview-shop"
import { shopPageLanguage } from "@/modules/shop-page/data"

/** The real shop page over goods that are not in any shop yet. */
const Page = async ({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) => {
  const [{ token }, { lang }] = await Promise.all([params, searchParams])
  const preview = await fetchQuery(api.public.instantShop.get, { token })

  if (preview?.status !== "ready") {
    notFound()
  }

  return (
    <PreviewShop
      language={await shopPageLanguage(lang, preview.language)}
      preview={preview}
      token={token}
    />
  )
}

export default Page
