"use client"

import { ConsolePage } from "@/modules/dashboard/ui/components/console"
import { PageBar } from "@/modules/dashboard/ui/components/report"
import "@/modules/dashboard/ui/styles/report.css"

export const ChannelView = () => (
  <ConsolePage width="narrow">
    <div className="report flex flex-col gap-4">
      <PageBar title="Telegram channel" />
    </div>
  </ConsolePage>
)
