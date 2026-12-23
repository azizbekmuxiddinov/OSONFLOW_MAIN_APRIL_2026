import type { Metadata } from "next"
import { Geist } from "next/font/google"

import { LineLanding } from "@/modules/marketing/options/line/line-landing"

const sans = Geist({ subsets: ["latin", "cyrillic"], variable: "--lx-sans" })

export const metadata: Metadata = { title: "Option C, Line" }

export default function Page() {
  return (
    <div className={sans.variable}>
      <LineLanding />
    </div>
  )
}
