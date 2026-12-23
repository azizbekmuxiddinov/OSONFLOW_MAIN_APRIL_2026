import { manrope } from "./manrope"

import "../../styles/site.css"

/** The type, colour and controls every public page shares. */
export const SiteFrame = ({ children }: { children: React.ReactNode }) => (
  <div className={`site ${manrope.variable}`}>{children}</div>
)
