import { siteFonts } from "./fonts"

import "../../styles/site.css"

/** The type, colour and controls every public page shares. */
export const SiteFrame = ({
  children,
  wide,
}: {
  children: React.ReactNode
  /** Moves the rails apart, for pages with code beside the text. */
  wide?: boolean
}) => (
  <div className={`site ${siteFonts}`} data-wide={wide || undefined}>
    <a className="gx-skip" href="#main">
      Skip to content
    </a>
    {children}
  </div>
)
