import type { Metadata } from "next"
import { notFound } from "next/navigation"
import type { ReactNode } from "react"

import { OptionBar } from "@/modules/marketing/options/shared/option-bar"

/**
 * Landing page options, side by side for review. They exist locally and on
 * preview deployments only: in production every page here is a 404, and the
 * homepage at "/" does not import anything from this folder.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export default function DesignsLayout({ children }: { children: ReactNode }) {
  // Closed unless we know this is not production.
  const reviewable =
    process.env.NODE_ENV === "development" ||
    process.env.VERCEL_ENV === "preview"
  if (!reviewable) notFound()
  return (
    <>
      {children}
      <OptionBar />
    </>
  )
}
