import type { Metadata } from "next"

import { lightMetadata } from "@/components/light-shell"

export { LightShell as default } from "@/components/light-shell"

/** Somebody's channel, looked at by one visitor: not for anyone to find. */
export const metadata: Metadata = {
  ...lightMetadata,
  robots: { index: false, follow: false },
}
