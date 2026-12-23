import type { Metadata } from "next"
import { Geist_Mono, Montserrat, Poppins } from "next/font/google"

import { SignLanding } from "@/modules/marketing/options/sign/sign-landing"

const sans = Poppins({
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600"],
  variable: "--sx-sans",
})
// Poppins has no Cyrillic, so Russian falls through to Montserrat.
const cyrillic = Montserrat({
  subsets: ["cyrillic"],
  variable: "--sx-cyr",
  preload: false,
})
const mono = Geist_Mono({ subsets: ["latin"], variable: "--sx-mono" })

export const metadata: Metadata = { title: "Option D, Sign" }

export default function Page() {
  return (
    <div className={`${sans.variable} ${cyrillic.variable} ${mono.variable}`}>
      <SignLanding />
    </div>
  )
}
