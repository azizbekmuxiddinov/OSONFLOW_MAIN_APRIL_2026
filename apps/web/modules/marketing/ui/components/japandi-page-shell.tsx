"use client"

import { useLayoutEffect } from "react"

import { SiteFooter } from "./site/site-footer"
import { SiteFrame } from "./site/site-frame"
import { SiteHeader } from "./site/site-header"

const LANDING_STYLES_ID = "osonflow-landing-styles"
const LANDING_STYLES_HREF = "/landing/japandi-landing.css"

/**
 * Docs and legal pages: the site's own header and footer around long-form
 * content. The article styles still come from japandi-landing.css, with its
 * type and accent tokens pointed at the site's (see "Long-form pages" in
 * site.css). It is a global sheet, so it is removed on the way out.
 */
export const JapandiPageShell = ({
  children,
}: {
  children: React.ReactNode
}) => {
  useLayoutEffect(() => {
    if (!document.getElementById(LANDING_STYLES_ID)) {
      const link = document.createElement("link")
      link.id = LANDING_STYLES_ID
      link.rel = "stylesheet"
      link.href = LANDING_STYLES_HREF
      document.head.appendChild(link)
    }
    return () => document.getElementById(LANDING_STYLES_ID)?.remove()
  }, [])

  return (
    <SiteFrame>
      <SiteHeader />
      <div className="japandi-landing">
        <main id="main">{children}</main>
      </div>
      <SiteFooter />
    </SiteFrame>
  )
}
