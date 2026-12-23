import { Manrope } from "next/font/google"

/** The one marketing typeface: it covers English, Uzbek and Russian. */
export const manrope = Manrope({
  subsets: ["latin", "latin-ext", "cyrillic"],
  variable: "--font-manrope",
  display: "swap",
})
