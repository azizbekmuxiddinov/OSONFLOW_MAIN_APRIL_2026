import type { Metadata } from "next"

import "@workspace/ui/styles/light.css"

/**
 * What stands around a page that a business's customer opens on a phone: the
 * shop, a review. It shares nothing with `app/(site)`: no sign-in, no
 * dashboard words, no fonts to download. Each such folder uses it as its root
 * layout, so going from there to the rest of the site loads a new page.
 */
export const lightMetadata: Metadata = {
  metadataBase: new URL("https://www.osonflow.uz"),
  title: "Osonflow",
  referrer: "origin-when-cross-origin",
  robots: { index: true, follow: true },
}

/** The choice `next-themes` keeps for the site, or else the phone's own. */
const THEME = `(function(){var q=matchMedia("(prefers-color-scheme: dark)"),r=function(){var t=null;try{t=localStorage.getItem("theme")}catch(_){}document.documentElement.classList.toggle("dark",t==="dark"||(t!=="light"&&q.matches))};r();q.addEventListener&&q.addEventListener("change",r)})()`

export const LightShell = ({ children }: { children: React.ReactNode }) => (
  <html lang="uz" suppressHydrationWarning>
    <head>
      <script dangerouslySetInnerHTML={{ __html: THEME }} />
    </head>
    <body>{children}</body>
  </html>
)
