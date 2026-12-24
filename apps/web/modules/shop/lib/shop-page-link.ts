import { marketingPath } from "@/lib/urls"

/** Where a shop page is, and how that is written for people. */
export const shopPageLink = (slug: string) => {
  const isLocal = /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname)
  const url = isLocal
    ? `${window.location.origin}/shop/${slug}`
    : marketingPath(`/shop/${slug}`)

  return { url, label: url.replace(/^https?:\/\/(www\.)?/, "") }
}
