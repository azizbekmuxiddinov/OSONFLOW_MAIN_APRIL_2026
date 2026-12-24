"use client"

import { useEffect, useRef } from "react"
import { useQuery } from "convex/react"
import { useAtomValue, useSetAtom } from "jotai"
import { api } from "@workspace/backend/_generated/api"
import {
  organizationIdAtom,
  pendingDraftMessageAtom,
  screenAtom,
  widgetModeAtom,
  workflowOnlyAtom,
} from "@/modules/widget/atoms/widget-atoms"
import { useShopCopy } from "../../hooks/use-shop"
import { useStartWidgetConversation } from "../../hooks/use-start-widget-conversation"

/**
 * "Order in chat" on a shop page opens the widget with a product in its
 * address. The order is written into the composer for the customer to send:
 * anybody can make a link, so a link alone must never speak for them. For the
 * same reason it carries a product id, not text.
 */
export const WidgetShopLink = ({
  productId,
  option,
  isVoice,
}: {
  productId?: string
  option?: string
  isVoice: boolean
}) => {
  const screen = useAtomValue(screenAtom)
  const organizationId = useAtomValue(organizationIdAtom)
  const workflowOnly = useAtomValue(workflowOnlyAtom)
  const setDraft = useSetAtom(pendingDraftMessageAtom)
  const setWidgetMode = useSetAtom(widgetModeAtom)
  const { copy } = useShopCopy()
  const { startConversation } = useStartWidgetConversation()
  const doneRef = useRef(false)
  const product = useQuery(
    api.public.shop.getProduct,
    productId && organizationId && !isVoice
      ? { organizationId, productId }
      : "skip"
  )

  useEffect(() => {
    if (
      doneRef.current ||
      product === undefined ||
      screen === "loading" ||
      screen === "error"
    ) {
      return
    }

    doneRef.current = true

    if (!product?.available || workflowOnly) {
      return
    }

    const chosen = product.options.find(
      (item) => item.name === option && item.available
    )
    setDraft(copy.orderMessage(product.name, chosen?.name))

    if (screen !== "chat") {
      setWidgetMode("standard")
      void startConversation({
        returnScreen: "selection",
        captureDetailsInChat: true,
      })
    }
  }, [
    copy,
    option,
    product,
    screen,
    setDraft,
    setWidgetMode,
    startConversation,
    workflowOnly,
  ])

  return null
}
