import { Geist, Geist_Mono } from "next/font/google"

/** The one marketing typeface. It covers English, Uzbek and Russian. */
const sans = Geist({
  subsets: ["latin", "latin-ext", "cyrillic"],
  variable: "--font-site",
  display: "swap",
})

/** Only for tags, code and the small readings inside product views. */
const mono = Geist_Mono({
  subsets: ["latin", "cyrillic"],
  variable: "--font-site-mono",
  display: "swap",
})

export const siteFonts = `${sans.variable} ${mono.variable}`
