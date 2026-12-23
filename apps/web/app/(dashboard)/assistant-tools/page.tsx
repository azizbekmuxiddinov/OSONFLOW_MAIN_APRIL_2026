"use client"

import { ProFeatureGate } from "@/modules/billing/ui/components/pro-feature-gate"
import {
  AssistantToolsView,
  ToolsSkeleton,
} from "@/modules/assistant-tools/ui/views/assistant-tools-view"

const Page = () => {
  return (
    <ProFeatureGate fallback={<ToolsSkeleton />}>
      <AssistantToolsView />
    </ProFeatureGate>
  )
}

export default Page
