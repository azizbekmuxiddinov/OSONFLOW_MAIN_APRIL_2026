import type { Metadata } from "next"
import { Manrope } from "next/font/google"

import { ChatLanding } from "@/modules/marketing/options/chat/chat-landing"

const sans = Manrope({ subsets: ["latin", "cyrillic"], variable: "--cx-sans" })

export const metadata: Metadata = { title: "Option B, Chat" }

export default function Page() {
  return (
    <div className={sans.variable}>
      <ChatLanding />
    </div>
  )
}
