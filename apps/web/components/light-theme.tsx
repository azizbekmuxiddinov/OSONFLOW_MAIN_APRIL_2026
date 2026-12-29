"use client"

import { useLayoutEffect } from "react"

const query = "(prefers-color-scheme: dark)"

const apply = () => {
  let chosen: string | null = null
  try {
    // Where `next-themes` keeps it for the rest of the site.
    chosen = localStorage.getItem("theme")
  } catch {
    // The phone's own then.
  }
  document.documentElement.classList.toggle(
    "dark",
    chosen === "dark" || (chosen !== "light" && matchMedia(query).matches)
  )
}

/** Follows the phone between day and night, and a page drawn without HTML. */
export const LightTheme = () => {
  useLayoutEffect(() => {
    const media = matchMedia(query)
    apply()
    media.addEventListener("change", apply)

    return () => media.removeEventListener("change", apply)
  }, [])

  return null
}
