"use client"

import { useMemo, useRef, useState } from "react"
import { useConvex, useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { useAtomValue, useSetAtom } from "jotai"
import { api } from "@workspace/backend/_generated/api"
import { withReachableConvexUrls } from "@workspace/ui/lib/convex-url"
import { SHOP_COPY } from "@workspace/ui/lib/shop-window"
import {
  chatReturnScreenAtom,
  contactSessionIdAtomFamily,
  conversationIdAtom,
  homeScreenAtom,
  organizationIdAtom,
  pendingInitialMessageAtom,
  screenAtom,
  workflowOnlyAtom,
} from "@/modules/widget/atoms/widget-atoms"
import { useStartWidgetConversation } from "./use-start-widget-conversation"
import { useWidgetLanguage } from "./use-widget-words"

export type WidgetProduct = NonNullable<
  FunctionReturnType<typeof api.public.shop.getProduct>
>

/** The newest products, or null when this business has nothing to order here. */
export const useWidgetShop = () => {
  const organizationId = useAtomValue(organizationIdAtom)
  const workflowOnly = useAtomValue(workflowOnlyAtom)
  const shop = useQuery(
    api.public.shop.getWidgetShop,
    organizationId && !workflowOnly ? { organizationId } : "skip"
  )

  return useMemo(() => (shop ? withReachableConvexUrls(shop) : null), [shop])
}

/** The words around products, in the customer's language. */
export const useShopCopy = () => {
  const language = useWidgetLanguage()

  return { language, copy: SHOP_COPY[language] }
}

/**
 * Sends "I'd like to order: …" as the customer's own message. The assistant's
 * normal order flow takes it from there. It goes into the chat they already
 * have open, or into a new one that begins with it.
 */
export const useOrderInChat = () => {
  const convex = useConvex()
  const organizationId = useAtomValue(organizationIdAtom)
  const contactSessionId = useAtomValue(
    contactSessionIdAtomFamily(organizationId || "")
  )
  const conversationId = useAtomValue(conversationIdAtom)
  const homeScreen = useAtomValue(homeScreenAtom)
  const setScreen = useSetAtom(screenAtom)
  const setChatReturnScreen = useSetAtom(chatReturnScreenAtom)
  const setPendingInitialMessage = useSetAtom(pendingInitialMessageAtom)
  const { startConversation } = useStartWidgetConversation()
  const [isOrdering, setIsOrdering] = useState(false)
  // Two quick taps both land before React disables the button.
  const lockRef = useRef(false)

  const orderInChat = async (message: string) => {
    if (lockRef.current) {
      return
    }

    lockRef.current = true
    setIsOrdering(true)

    try {
      const open =
        conversationId && contactSessionId
          ? await convex
              .query(api.public.conversations.getOne, {
                conversationId,
                contactSessionId,
              })
              .catch(() => null)
          : null

      if (open && open.status !== "resolved") {
        setChatReturnScreen("products")
        setPendingInitialMessage(message)
        setScreen("chat")
        return
      }

      await startConversation({
        initialMessage: message,
        returnScreen: "products",
        // An ask-first widget never puts a form in front of the chat.
        captureDetailsInChat: homeScreen === "chat" ? true : undefined,
      })
    } finally {
      lockRef.current = false
      setIsOrdering(false)
    }
  }

  return { isOrdering, orderInChat }
}
