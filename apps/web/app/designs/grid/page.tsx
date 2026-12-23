import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"

import { GridLanding } from "@/modules/marketing/options/grid/grid-landing"

const sans = Geist({ subsets: ["latin", "cyrillic"], variable: "--gx-sans" })
const mono = Geist_Mono({
  subsets: ["latin", "cyrillic"],
  variable: "--gx-mono",
})

export const metadata: Metadata = { title: "Option A, Grid" }

export default function Page() {
  return (
    <div className={`${sans.variable} ${mono.variable}`}>
      <GridLanding />
    </div>
  )
}
