import type { Metadata } from "next"

import { lightMetadata } from "@/components/light-shell"

export { LightShell as default } from "@/components/light-shell"

/** The address is the key, so it is not listed or passed on. */
export const metadata: Metadata = {
  ...lightMetadata,
  referrer: "no-referrer",
  robots: { index: false, follow: false, noarchive: true },
}
