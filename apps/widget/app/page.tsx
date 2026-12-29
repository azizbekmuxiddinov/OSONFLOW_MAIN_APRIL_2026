"use client"

import { use } from "react"
import { WidgetView } from "@/modules/widget/ui/views/widget-view"

interface Props {
  searchParams: Promise<{
    organizationId: string
    agentId?: string
    mode?: string
    pageUrl?: string
    product?: string
    option?: string
    lang?: string
    from?: string
  }>
}

const Page = ({ searchParams }: Props) => {
  const {
    mode,
    organizationId,
    agentId,
    pageUrl,
    product,
    option,
    lang,
    from,
  } = use(searchParams)
  const widgetMode = mode === "voice" ? "voice" : "standard"

  return (
    <WidgetView
      mode={widgetMode}
      organizationId={organizationId}
      agentId={agentId}
      parentPageUrl={pageUrl}
      shopLink={{
        productId: product,
        option,
        language: lang,
        isKnownThere: from === "shop",
      }}
    />
  )
}

export default Page
