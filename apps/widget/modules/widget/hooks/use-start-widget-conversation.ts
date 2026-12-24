"use client"

import { useState } from "react"
import { useAction, useMutation } from "convex/react"
import { useAtomValue, useSetAtom } from "jotai"
import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import {
  chatReturnScreenAtom,
  contactSessionIdAtomFamily,
  conversationIdAtom,
  agentIdAtom,
  errorMessageAtom,
  hasAnyVoiceAtom,
  organizationIdAtom,
  pendingInitialMessageAtom,
  pendingStartChatAtom,
  screenAtom,
  widgetModeAtom,
  type ChatReturnScreen,
} from "@/modules/widget/atoms/widget-atoms"
import { getWidgetMetadata } from "../lib/widget-metadata"
import { useWidgetLanguage } from "./use-widget-words"

export const useStartWidgetConversation = () => {
  const setScreen = useSetAtom(screenAtom)
  const setErrorMessage = useSetAtom(errorMessageAtom)
  const setConversationId = useSetAtom(conversationIdAtom)
  const setChatReturnScreen = useSetAtom(chatReturnScreenAtom)
  const setPendingInitialMessage = useSetAtom(pendingInitialMessageAtom)
  const setPendingStartChat = useSetAtom(pendingStartChatAtom)
  const organizationId = useAtomValue(organizationIdAtom)
  const agentId = useAtomValue(agentIdAtom)
  const widgetMode = useAtomValue(widgetModeAtom)
  const hasAnyVoice = useAtomValue(hasAnyVoiceAtom)
  const setContactSessionId = useSetAtom(
    contactSessionIdAtomFamily(organizationId || "")
  )
  const contactSessionId = useAtomValue(
    contactSessionIdAtomFamily(organizationId || "")
  )
  const createConversation = useMutation(api.public.conversations.create)
  const createAnonymousSession = useAction(
    api.public.contactSessions.createAnonymous
  )
  const language = useWidgetLanguage()
  const [isPending, setIsPending] = useState(false)
  const shouldCaptureDetailsInChat = widgetMode !== "voice" && !hasAnyVoice

  /**
   * Opens the chat screen. Nothing is written for the conversation itself
   * until the visitor sends their first message — the chat screen creates it
   * then — so a visitor who opens a chat and leaves never leaves an empty
   * conversation behind in the operator inbox or their own history.
   *
   * `createImmediately` is for a published workflow, which speaks first and
   * so needs its conversation to exist before the visitor has said anything.
   */
  const startConversation = async ({
    initialMessage,
    returnScreen = "selection",
    contactSessionId: providedSessionId,
    createImmediately = false,
    captureDetailsInChat = shouldCaptureDetailsInChat,
  }: {
    initialMessage?: string
    returnScreen?: ChatReturnScreen
    contactSessionId?: Id<"contactSessions">
    createImmediately?: boolean
    /**
     * Ask for name and email inside the chat, after the first message, rather
     * than on a form before it. An ask-first widget always does this, so the
     * visitor can type straight away even when voice is also offered.
     */
    captureDetailsInChat?: boolean
  } = {}) => {
    if (!organizationId) {
      setScreen("error")
      setErrorMessage("Missing Organization ID")
      return
    }

    let sessionId = providedSessionId ?? contactSessionId

    if (!sessionId && !captureDetailsInChat) {
      setPendingStartChat({
        initialMessage,
        returnScreen,
      })
      setScreen("auth")
      return
    }

    setIsPending(true)
    try {
      if (!sessionId) {
        sessionId = await createAnonymousSession({
          organizationId,
          metadata: getWidgetMetadata("chat_widget"),
          name: "Anonymous visitor",
        })
        setContactSessionId(sessionId)
      }

      let conversationId: Id<"conversations"> | null = null

      if (createImmediately) {
        const result = await createConversation({
          contactSessionId: sessionId,
          organizationId,
          agentId: agentId ?? undefined,
          metadata: getWidgetMetadata("chat_widget"),
          language,
        })
        conversationId = result.conversationId
        setContactSessionId(result.contactSessionId)
      }

      const trimmedMessage = initialMessage?.trim()
      setPendingStartChat(null)
      setPendingInitialMessage(trimmedMessage ? trimmedMessage : null)
      setChatReturnScreen(returnScreen)
      setConversationId(conversationId)
      setScreen("chat")
    } catch {
      setPendingInitialMessage(null)

      if (captureDetailsInChat) {
        setScreen("error")
        setErrorMessage(null)
        return
      }

      setPendingStartChat({
        initialMessage,
        returnScreen,
      })
      setScreen("auth")
    } finally {
      setIsPending(false)
    }
  }

  return {
    isPending,
    startConversation,
  }
}
