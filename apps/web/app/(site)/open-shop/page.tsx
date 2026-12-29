import type { Metadata } from "next"

import { OpenShopView } from "@/modules/instant-shop/ui/views/open-shop-view"

export const metadata: Metadata = {
  title: "Open your shop",
  robots: { index: false, follow: false },
}

const Page = async ({
  searchParams,
}: {
  searchParams: Promise<{ t?: string | string[] }>
}) => {
  const { t } = await searchParams

  return <OpenShopView token={typeof t === "string" ? t : null} />
}

export default Page
