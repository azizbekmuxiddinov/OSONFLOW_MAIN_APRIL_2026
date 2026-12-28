import { SiteFooter } from "./site/site-footer"
import { SiteFrame } from "./site/site-frame"
import { SiteHeader } from "./site/site-header"

import "../styles/paper.css"

/** Docs and legal pages: long reading between the site's header and footer. */
export const PageShell = ({
  children,
  wide,
}: {
  children: React.ReactNode
  wide?: boolean
}) => (
  <SiteFrame wide={wide}>
    <SiteHeader />
    <main className="paper" id="main">
      {children}
    </main>
    <SiteFooter />
  </SiteFrame>
)
