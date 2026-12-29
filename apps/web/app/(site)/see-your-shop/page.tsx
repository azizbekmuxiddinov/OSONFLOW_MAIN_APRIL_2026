import type { Metadata } from "next"

import { SeeYourShopView } from "@/modules/instant-shop/ui/views/see-your-shop-view"

const title = "Telegram kanalingizdan tayyor do'kon | Osonflow"
const description =
  "Kanalingiz nomini yozing: yarim daqiqada mahsulotlaringiz, narxlari va savati bilan do'koningizni ko'rasiz. Ro'yxatdan o'tish shart emas."

// In Uzbek, unlike the rest of the site: this is the page shops here are sent.
export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/see-your-shop" },
  openGraph: {
    title,
    description,
    type: "website",
    url: "/see-your-shop",
    locale: "uz",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: title }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/og-image.png"],
  },
}

const Page = () => <SeeYourShopView />

export default Page
