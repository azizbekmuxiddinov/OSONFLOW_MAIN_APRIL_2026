import type { Metadata } from "next"

import "@workspace/ui/styles/light.css"

import { LightTheme } from "./light-theme"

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

/** `LightTheme`, before the first paint. */
const THEME = `try{var t=localStorage.getItem("theme")}catch(_){}if(t==="dark"||t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.classList.add("dark")`

export const LightShell = ({ children }: { children: React.ReactNode }) => (
  <html lang="uz" suppressHydrationWarning>
    <head>
      <script dangerouslySetInnerHTML={{ __html: THEME }} />
    </head>
    <body>
      <LightTheme />
      {children}
    </body>
  </html>
)
