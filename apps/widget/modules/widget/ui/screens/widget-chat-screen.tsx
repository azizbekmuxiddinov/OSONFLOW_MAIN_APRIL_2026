"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { useForm } from "react-hook-form"
import { useThreadMessages, toUIMessages } from "@convex-dev/agent/react"
import { WidgetNotMeButton } from "@/modules/widget/ui/components/widget-not-me-button"
import { WidgetHeader } from "@/modules/widget/ui/components/widget-header"
import { Button } from "@workspace/ui/components/button"
import { useAtomValue, useSetAtom } from "jotai"
import {
  ArrowLeftIcon,
  BookOpenIcon,
  CheckCircle2Icon,
  HistoryIcon,
  ImagePlusIcon,
  PhoneIcon,
  ShoppingBagIcon,
  UserRoundIcon,
  XIcon,
} from "lucide-react"
import {
  activeVoiceProviderAtom,
  agentIdAtom,
  chatReturnScreenAtom,
  hasAnyVoiceAtom,
  hasOpenAIRealtimeVoiceAtom,
  homeScreenAtom,
  workflowOnlyAtom,
  contactSessionIdAtomFamily,
  conversationIdAtom,
  isWidgetVisibleAtom,
  organizationIdAtom,
  pendingDraftMessageAtom,
  pendingInitialMessageAtom,
  screenAtom,
  selectedProductAtom,
  widgetSettingsAtom,
} from "../../atoms/widget-atoms"
import { useAction, useMutation, useQuery } from "convex/react"
import { api } from "@workspace/backend/_generated/api"
import { widgetGreeting } from "@workspace/backend/lib/widgetGreeting"
import type { WidgetWords } from "@workspace/ui/lib/widget-words"
import type { Id } from "@workspace/backend/_generated/dataModel"
import {
  AIConversation,
  AIConversationContent,
} from "@workspace/ui/components/ai/conversation"
import {
  AIInput,
  AIInputSubmit,
  AIInputTextarea,
} from "@workspace/ui/components/ai/input"
import {
  AIAttachmentTray,
  AIMessageAttachments,
  type ChatMessageAttachment,
} from "@workspace/ui/components/ai/attachment"
import { useChatImageAttachments } from "@workspace/ui/hooks/use-chat-image-attachments"
import {
  ATTACHMENT_FILE_INPUT_ACCEPT,
  imageFilesFromDataTransfer,
} from "@workspace/ui/lib/chat-attachments"
import { Form, FormField } from "@workspace/ui/components/form"
import {
  AIMessage,
  AIMessageContent,
  AIMessageTime,
} from "@workspace/ui/components/ai/message"

import { AIResponse } from "@workspace/ui/components/ai/response"
import {
  parseRichMessages,
  richButtonIds,
} from "@workspace/ui/components/ai/rich-message"
import {
  AISuggestion,
  AISuggestions,
} from "@workspace/ui/components/ai/suggestion"
import { useInfiniteScroll } from "@workspace/ui/hooks/use-infinite-scroll"
import { useNotifyOnNewMessages } from "@workspace/ui/hooks/use-notify-on-new-messages"
import { InfiniteScrollTrigger } from "@workspace/ui/components/infinite-scroll-trigger"
import { DicebearAvatar } from "@workspace/ui/components/dicebear-avatar"
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
} from "react"
import { mergeWidgetAppearance } from "@workspace/ui/lib/widget-customization"
import { cn } from "@workspace/ui/lib/utils"
import { WidgetEmailCapture } from "../components/widget-email-capture"
import { WidgetRating } from "../components/widget-rating"
import { useWidgetTheme, useWidgetWords } from "../../hooks/use-widget-words"
import { getWidgetMetadata } from "../../lib/widget-metadata"
import { useHelpTopics } from "../../hooks/use-help-articles"
import { useShopCopy, useWidgetShop } from "../../hooks/use-shop"
import { useMessageReveal } from "../../hooks/use-message-reveal"
import { useEnsureVoiceContactSession } from "../../hooks/use-ensure-voice-contact-session"

// The composer can also be sent with images and no text, so emptiness is
// checked at submit time against the attachment tray rather than by the schema.
const formSchema = z.object({
  message: z.string(),
})

type ChatHistoryMessage = {
  id: string
  role: string
  text: string
  createdAt: number | null
}

type ChatHistoryExport = {
  conversationId: string
  exportedAt: number
  truncated: boolean
  messages: ChatHistoryMessage[]
}

const getUiMessageText = (message: {
  content?: unknown
  parts?: Array<{ type?: string; text?: string }>
}) => {
  if (typeof message.content === "string") {
    return message.content
  }

  return (
    message.parts
      ?.map((part) => (part.type === "text" ? (part.text ?? "") : ""))
      .join("") ?? ""
  )
}

/**
 * Hides a fenced block that has been opened but not yet closed.
 *
 * Cards and carousels arrive as ```osonflow-* fences, and half of one is raw
 * markup — showing it would flash JSON at the visitor for as long as the rest
 * of the block takes to arrive.
 */
const withoutUnclosedFence = (text: string) => {
  const fences = text.split("```").length - 1

  if (fences % 2 === 0) {
    return text
  }

  return text.slice(0, text.lastIndexOf("```")).trimEnd()
}

/**
 * The text of one message, typed into view quickly (a fixed ~350ms however
 * long it is) rather than appearing whole.
 *
 * Two things animate: a reply that is genuinely mid-flight from the model,
 * and one that lands complete while the visitor is watching — a scripted
 * workflow message is written in one go by the server, but arriving as a wall
 * of finished text reads as a page refresh rather than as someone answering.
 *
 * What never animates is history. `revealOnMount` is captured once, when the
 * bubble first mounts, so the transcript the visitor already read renders at
 * once when they reopen the widget.
 */
const MessageText = ({
  isStreaming,
  revealOnMount,
  richActions,
  text,
}: {
  isStreaming: boolean
  revealOnMount: boolean
  richActions?: ComponentProps<typeof AIResponse>["richActions"]
  text: string
}) => {
  const visibleText = useMessageReveal(text, isStreaming || revealOnMount)
  const isRevealing = visibleText.length < text.length
  const shownText = isRevealing
    ? withoutUnclosedFence(visibleText)
    : visibleText

  return (
    <AIResponse
      className={isRevealing ? "owc-streaming" : undefined}
      // Buttons belong to a finished message: a card is not clickable while
      // half of it is still being written.
      richActions={isRevealing ? undefined : richActions}
    >
      {shownText}
    </AIResponse>
  )
}

const DownloadToLineIcon = ({ className }: { className?: string }) => (
  <svg
    aria-hidden="true"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth="2"
    viewBox="0 0 24 24"
  >
    <path d="M12 17V3" />
    <path d="m6 11 6 6 6-6" />
    <path d="M19 21H5" />
  </svg>
)

/** 24.12.2026, 15:04, which reads the same in every language here. */
const formatChatHistoryTimestamp = (timestamp: number | null) => {
  if (!timestamp) {
    return ""
  }

  const date = new Date(timestamp)
  const two = (value: number) => String(value).padStart(2, "0")

  return `${two(date.getDate())}.${two(date.getMonth() + 1)}.${date.getFullYear()}, ${two(date.getHours())}:${two(date.getMinutes())}`
}

const buildChatHistoryText = ({
  assistantName,
  exportData,
  words,
}: {
  assistantName: string
  exportData: ChatHistoryExport
  words: WidgetWords
}) => {
  const assistant = assistantName || words.assistant
  const headerLines = [
    `${words.chatHistory}: ${assistant}`,
    `${words.saved}: ${formatChatHistoryTimestamp(exportData.exportedAt)}`,
    ...(exportData.truncated ? [words.onlyNewest] : []),
    `ID: ${exportData.conversationId}`,
    "",
  ]
  const messageLines = exportData.messages.flatMap((message) => [
    `[${formatChatHistoryTimestamp(message.createdAt)}] ${
      message.role === "user" ? words.you : assistant
    }:`,
    message.text,
    "",
  ])

  return `${[...headerLines, ...messageLines].join("\n").trimEnd()}\n`
}

/** A message waiting on the visitor's name and email, images included. */
type HeldMessage = {
  text: string
  attachmentIds: Id<"chatAttachments">[]
  attachments: ChatMessageAttachment[]
}

/**
 * Frees the local previews an optimistic bubble was showing, once the server
 * has echoed the real message back with its hosted image URLs.
 */
const releaseOptimisticPreviews = (attachments: ChatMessageAttachment[]) => {
  for (const attachment of attachments) {
    if (attachment.url.startsWith("blob:")) {
      URL.revokeObjectURL(attachment.url)
    }
  }
}

const releaseHeldPreviews = (messages: HeldMessage[]) => {
  for (const message of messages) {
    releaseOptimisticPreviews(message.attachments)
  }
}

const BUBBLE_CLASS =
  "owc-bubble bg-[var(--widget-bot-bubble)] text-[var(--widget-bot-bubble-foreground)] group-[.is-user]:bg-[var(--widget-user-bubble)] group-[.is-user]:text-[var(--widget-user-bubble-foreground)]"

const AssistantLoadingBubble = ({ logoUrl }: { logoUrl?: string }) => {
  const { words } = useWidgetWords()
  return (
    <AIMessage className="owc-msg" from="assistant">
      <AIMessageContent className={cn(BUBBLE_CLASS, "owc-typing")}>
        <div
          aria-label={words.answering}
          className="flex h-3 items-center gap-1.5"
          role="status"
        >
          <span className="sr-only">{words.answering}</span>
          {[0, 1, 2].map((dot) => (
            <span
              aria-hidden="true"
              className="owc-typing-dot"
              key={dot}
              style={{ animationDelay: `${dot * 0.14}s` }}
            />
          ))}
        </div>
      </AIMessageContent>
      <DicebearAvatar
        className="owc-avatar"
        imageUrl={logoUrl || "/logo.svg"}
        seed="assistant"
        size={28}
      />
    </AIMessage>
  )
}

export const WidgetChatScreen = () => {
  const setScreen = useSetAtom(screenAtom)
  const setConversationId = useSetAtom(conversationIdAtom)
  const setPendingInitialMessage = useSetAtom(pendingInitialMessageAtom)
  const chatReturnScreen = useAtomValue(chatReturnScreenAtom)
  const setChatReturnScreen = useSetAtom(chatReturnScreenAtom)
  const workflowOnly = useAtomValue(workflowOnlyAtom)
  const conversationId = useAtomValue(conversationIdAtom)
  const pendingInitialMessage = useAtomValue(pendingInitialMessageAtom)
  const widgetSettings = useAtomValue(widgetSettingsAtom)
  const theme = useWidgetTheme()
  const appearance = mergeWidgetAppearance(widgetSettings?.appearance)
  const { language, words, copy } = useWidgetWords()
  const canDownloadChatHistory = appearance.showChatHistoryDownload
  const organizationId = useAtomValue(organizationIdAtom)
  const agentId = useAtomValue(agentIdAtom)
  const contactSessionId = useAtomValue(
    contactSessionIdAtomFamily(organizationId || "")
  )
  const setContactSessionId = useSetAtom(
    contactSessionIdAtomFamily(organizationId || "")
  )
  // A new chat opens as a draft: the greeting is shown locally and the
  // conversation is only created once the visitor actually sends something, so
  // opening a chat and walking away records nothing.
  const isDraft = conversationId === null

  const contactSessionDetails = useQuery(
    api.public.contactSessions.getDetails,
    contactSessionId && organizationId
      ? {
          contactSessionId,
          organizationId,
        }
      : "skip"
  )
  // undefined = still loading; hold messages until we know the session is identified.
  //
  // A published workflow asks for whatever it needs through its own steps, so
  // the widget never puts its own name-and-email gate in front of the visitor
  // there. Otherwise a booking flow that has just asked for a full name is
  // interrupted by a form asking for it again.
  const needsEmail = workflowOnly
    ? false
    : contactSessionDetails === undefined
      ? undefined
      : contactSessionDetails === null
        ? false
        : contactSessionDetails.isAnonymous

  const onBack = () => {
    setConversationId(null)
    setScreen(chatReturnScreen)
  }

  // On an ask-first widget the chat is home, so there is nothing behind it
  // unless the visitor came here from their history or the help centre.
  const homeScreen = useAtomValue(homeScreenAtom)
  const showBackButton =
    !workflowOnly &&
    (homeScreen === "selection" || chatReturnScreen !== "selection")
  const helpTopics = useHelpTopics()
  const canOpenHelp = !workflowOnly && helpTopics.length > 0
  const canOpenProducts = useWidgetShop() !== null
  const { copy: shopCopy } = useShopCopy()
  const setSelectedProduct = useSetAtom(selectedProductAtom)
  const pendingDraftMessage = useAtomValue(pendingDraftMessageAtom)
  const setPendingDraftMessage = useSetAtom(pendingDraftMessageAtom)
  const hasAnyVoice = useAtomValue(hasAnyVoiceAtom)
  const hasOpenAIRealtimeVoice = useAtomValue(hasOpenAIRealtimeVoiceAtom)
  const setActiveVoiceProvider = useSetAtom(activeVoiceProviderAtom)
  const { ensureSession } = useEnsureVoiceContactSession()
  const canStartCall = hasAnyVoice && !workflowOnly
  const requestHuman = useMutation(api.public.conversations.requestHuman)
  const [isRequestingHuman, setIsRequestingHuman] = useState(false)

  const closeWidget = () => {
    window.parent?.postMessage({ type: "close" }, "*")
  }

  const openHistory = () => {
    setChatReturnScreen("selection")
    setScreen("inbox")
  }

  const openHelp = () => {
    setScreen("help")
  }

  const openProducts = () => {
    setSelectedProduct(null)
    setScreen("products")
  }

  const startCall = () => {
    void ensureSession().then((sessionId) => {
      if (!sessionId) {
        return
      }

      setActiveVoiceProvider(hasOpenAIRealtimeVoice ? "openai" : "gemini")
      setScreen("voice")
    })
  }

  const suggestions = useMemo(() => {
    if (!widgetSettings) {
      return []
    }

    return Object.keys(widgetSettings.defaultSuggestions).map((key) => {
      return widgetSettings.defaultSuggestions[
        key as keyof typeof widgetSettings.defaultSuggestions
      ]
    })
  }, [widgetSettings])

  const conversation = useQuery(
    api.public.conversations.getOne,
    conversationId && contactSessionId
      ? {
          conversationId,
          contactSessionId,
        }
      : "skip"
  )
  const conversationAttachments = useQuery(
    api.public.attachments.getForConversation,
    conversationId && contactSessionId
      ? {
          conversationId,
          contactSessionId,
        }
      : "skip"
  )
  const chatHistoryExport = useQuery(
    api.public.messages.getConversationExport,
    canDownloadChatHistory && conversationId && contactSessionId
      ? {
          conversationId,
          contactSessionId,
        }
      : "skip"
  ) as ChatHistoryExport | undefined
  const workflowChoices = useQuery(
    api.public.workflows.getPendingChoices,
    conversationId && contactSessionId
      ? {
          conversationId,
          contactSessionId,
        }
      : "skip"
  ) as
    | {
        pendingNodeId: string | null
        buttons: Array<{ id: string; label: string }>
        waitingMode: "buttons" | "capture" | "choice" | "ai_turn" | null
        pendingPrompt: string | null
      }
    | null
    | undefined

  const messages = useThreadMessages(
    api.public.messages.getMany,

    conversation?.threadId && contactSessionId
      ? {
          threadId: conversation.threadId,
          contactSessionId,
        }
      : "skip",
    // Deltas of a reply that is still being written arrive alongside the page,
    // so the answer can be read as it is produced.
    { initialNumItems: 10, stream: true }
  )
  // Tool calls and their results are dropped before grouping. The server
  // already leaves them out of the saved page, but a reply that is still
  // streaming carries them, and a bubble takes its key from the first message
  // in its group — so with them left in, a reply that searched first is keyed
  // on the tool call while it streams and on its text once it is saved, and the
  // bubble remounts and types itself out a second time.
  const uiMessages = useMemo(
    () =>
      toUIMessages((messages.results ?? []).filter((message) => !message.tool)),
    [messages.results]
  )
  const attachmentsByMessageId = useMemo(() => {
    const grouped = new Map<string, ChatMessageAttachment[]>()

    for (const attachment of conversationAttachments ?? []) {
      if (!attachment.messageId) {
        continue
      }

      const existing = grouped.get(attachment.messageId)

      if (existing) {
        existing.push(attachment)
      } else {
        grouped.set(attachment.messageId, [attachment])
      }
    }

    // Oldest first, so a batch sent together keeps the order it was picked in.
    for (const group of grouped.values()) {
      group.sort(
        (left, right) => (left.createdAt ?? 0) - (right.createdAt ?? 0)
      )
    }

    return grouped
  }, [conversationAttachments])
  // A message carrying only images has no text, so emptiness alone no longer
  // means there is nothing to show.
  // Set once a draft is turned into a real conversation, so the local greeting
  // stays up until the server's copy of it has loaded instead of blinking out.
  const [createdFromDraft, setCreatedFromDraft] = useState(false)
  const draftGreetingText = widgetGreeting(
    widgetSettings?.greetMessage,
    language
  )
  const visibleMessages = useMemo(() => {
    const threadMessages = uiMessages.filter(
      (message) =>
        getUiMessageText(message).trim().length > 0 ||
        attachmentsByMessageId.has(message.id)
    )

    if (threadMessages.length > 0 || !(isDraft || createdFromDraft)) {
      return threadMessages
    }

    const draftGreeting: (typeof uiMessages)[number] = {
      id: "draft-greeting",
      key: "draft-greeting",
      role: "assistant",
      parts: [{ type: "text", text: draftGreetingText }],
      text: draftGreetingText,
      order: -1,
      stepOrder: 0,
      status: "success",
      _creationTime: 0,
    }

    return [draftGreeting]
  }, [
    attachmentsByMessageId,
    createdFromDraft,
    draftGreetingText,
    isDraft,
    uiMessages,
  ])

  // Card and Carousel steps render their own buttons, so the choice row below
  // the thread must not repeat them.
  const latestAssistantMessage = useMemo(
    () =>
      [...visibleMessages]
        .reverse()
        .find((message) => message.role === "assistant") ?? null,
    [visibleMessages]
  )

  const cardButtonIds = useMemo(
    () =>
      latestAssistantMessage
        ? richButtonIds(
            parseRichMessages(getUiMessageText(latestAssistantMessage))
          )
        : new Set<string>(),
    [latestAssistantMessage]
  )

  // Operator replies are stored with the assistant role, so the sound is only
  // enabled once the thread is escalated to a human. While the conversation is
  // still unresolved the assistant messages are AI replies to something the
  // visitor just typed, which should not chime.
  const isWidgetVisible = useAtomValue(isWidgetVisibleAtom)
  // While the widget is closed the launcher's unread count chimes for this
  // thread instead, so staying quiet here avoids a double chime.
  useNotifyOnNewMessages(visibleMessages, {
    notifyForRole: "assistant",
    enabled:
      isWidgetVisible &&
      conversation?.status === "escalated" &&
      appearance.notificationSoundEnabled,
  })
  const assistantMessageCount = useMemo(
    () =>
      visibleMessages.filter((message) => message.role === "assistant").length,
    [visibleMessages]
  )
  const userMessageCount = useMemo(
    () => visibleMessages.filter((message) => message.role === "user").length,
    [visibleMessages]
  )
  // The thread is read through a sliding pagination window (`initialNumItems`
  // below), and a turn adds one user and one assistant message at a time — so
  // once the thread is longer than the window, one old user message drops off
  // the front for every new one that arrives and `userMessageCount` stops
  // growing. Anything that waits for the server to "echo" a send therefore has
  // to compare `order`, which the server assigns per turn and never reuses,
  // rather than how many messages happen to be loaded right now.
  const latestUserOrder = useMemo(
    () =>
      visibleMessages.reduce(
        (latest, message) =>
          message.role === "user" ? Math.max(latest, message.order) : latest,
        -1
      ),
    [visibleMessages]
  )
  const [pendingAssistantMessageCount, setPendingAssistantMessageCount] =
    useState<number | null>(null)
  const [optimisticUserMessage, setOptimisticUserMessage] = useState<{
    text: string
    baseOrder: number
    attachments: ChatMessageAttachment[]
  } | null>(null)
  const showOptimisticUserMessage =
    optimisticUserMessage !== null &&
    latestUserOrder <= optimisticUserMessage.baseOrder
  const submittedInitialMessageRef = useRef<string | null>(null)
  // Messages composed before the visitor shares their email; sent once
  // identified. Images are held with their text rather than being sent ahead of
  // it, so an attachment cannot slip past the email gate.
  const [heldMessages, setHeldMessages] = useState<{
    baseOrder: number
    messages: HeldMessage[]
  } | null>(null)
  const [receivedDetails, setReceivedDetails] = useState<{
    name: string
    email: string
  } | null>(null)
  const isFlushingHeldMessagesRef = useRef(false)
  // Sends that have left the composer but whose action has not returned yet.
  //
  // The action only resolves once the whole turn is written, so this is both
  // the duplicate guard — a second Enter press re-reads the composer before
  // react-hook-form's async validation has cleared it, and would send the same
  // text twice — and the signal that nothing more is coming for a turn that
  // produced no visible reply.
  const inFlightSendsRef = useRef(new Set<string>())

  const sendKeyFor = (prompt: string, attachmentIds: string[]) =>
    `${prompt}\u0000${attachmentIds.join(",")}`

  const beginSend = (sendKey: string) => {
    if (inFlightSendsRef.current.has(sendKey)) {
      return false
    }

    inFlightSendsRef.current.add(sendKey)
    return true
  }

  // Suggestion chips and workflow choices are one-shot: picking one spends
  // the whole row. Checked synchronously, because two quick taps on different
  // chips both land before React re-renders and hides the row, and their
  // different texts slip past the per-message duplicate guard above.
  const choiceLockRef = useRef(false)

  const pickChoice = async (send: () => Promise<void>) => {
    if (choiceLockRef.current) {
      return
    }

    choiceLockRef.current = true
    try {
      await send()
    } finally {
      choiceLockRef.current = false
    }
  }

  const finishSend = (sendKey: string) => {
    inFlightSendsRef.current.delete(sendKey)

    if (inFlightSendsRef.current.size === 0) {
      // Counting assistant messages cannot tell "still thinking" from "the
      // turn ended without anything to show", which left the composer
      // spinning until the 90 second backstop.
      setPendingAssistantMessageCount(null)
    }
  }
  // How many of the held messages the server has taken delivery of, counted by
  // order so a full pagination window cannot stall the reconciliation.
  const confirmedHeldCount = useMemo(() => {
    if (!heldMessages) {
      return 0
    }

    return visibleMessages.filter(
      (message) =>
        message.role === "user" && message.order > heldMessages.baseOrder
    ).length
  }, [heldMessages, visibleMessages])
  const visibleHeldMessages = useMemo(() => {
    if (!heldMessages) {
      return []
    }

    // Hide held bubbles as the server confirms them to avoid duplicates.
    return heldMessages.messages.slice(confirmedHeldCount)
  }, [confirmedHeldCount, heldMessages])
  const showEmailCapture =
    (needsEmail === true &&
      (visibleHeldMessages.length > 0 || userMessageCount > 0)) ||
    receivedDetails !== null
  // After the first message, block the composer until a valid email is submitted.
  const isInputLockedForEmail =
    needsEmail === true &&
    ((heldMessages?.messages.length ?? 0) > 0 || userMessageCount > 0)
  const isAwaitingResponse =
    conversation?.status !== "resolved" &&
    pendingAssistantMessageCount !== null &&
    assistantMessageCount < pendingAssistantMessageCount

  const isConversationResolved = conversation?.status === "resolved"
  const isComposerDisabled = isConversationResolved || isInputLockedForEmail

  // Fallback mark when the merchant has not uploaded a logo.
  const assistantInitials = useMemo(() => {
    const parts = theme.assistantName.trim().split(/\s+/).filter(Boolean)

    if (parts.length >= 2) {
      return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase()
    }

    return (parts[0] ?? "AI").slice(0, 2).toUpperCase()
  }, [theme.assistantName])

  // Says who is actually on the other end right now, not a fixed slogan.
  const presenceLabel = isConversationResolved
    ? words.resolvedStatus
    : conversation?.status === "escalated"
      ? words.teammate
      : isAwaitingResponse
        ? words.typing
        : copy.onlineLabel

  // A resolved conversation is called out in the note above the composer, so the
  // placeholder does not say it a second time inside the disabled input.
  const composerPlaceholder = isInputLockedForEmail
    ? words.enterDetailsAbove
    : workflowChoices?.waitingMode === "capture"
      ? words.typeReply
      : workflowChoices?.waitingMode === "choice"
        ? words.chooseOrType
        : copy.inputPlaceholder

  useEffect(() => {
    if (pendingAssistantMessageCount === null) {
      return
    }

    if (
      assistantMessageCount >= pendingAssistantMessageCount ||
      workflowChoices?.buttons?.length
    ) {
      setPendingAssistantMessageCount(null)
    }
  }, [
    assistantMessageCount,
    pendingAssistantMessageCount,
    workflowChoices?.buttons?.length,
  ])

  useEffect(() => {
    if (pendingAssistantMessageCount === null) {
      return
    }

    const timeoutId = window.setTimeout(() => {
      setPendingAssistantMessageCount(null)
    }, 90_000)

    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [pendingAssistantMessageCount])

  useEffect(() => {
    if (
      optimisticUserMessage !== null &&
      latestUserOrder > optimisticUserMessage.baseOrder
    ) {
      releaseOptimisticPreviews(optimisticUserMessage.attachments)
      setOptimisticUserMessage(null)
    }
  }, [latestUserOrder, optimisticUserMessage])

  /**
   * Creation time of the newest message that was already in the thread when
   * the widget opened. Anything stamped after it is new to this visitor and
   * is typed into view.
   *
   * A watermark rather than "mounted after we finished loading", because
   * scrolling up loads older messages that also mount late — they must not
   * re-type themselves — and because a workflow that sends a message and a
   * carousel together mounts both in one commit, so both should animate.
   * Both sides of the comparison are server timestamps, so a skewed client
   * clock cannot misclassify the transcript.
   */
  const [liveFromCreationTime, setLiveFromCreationTime] = useState<
    number | null
  >(null)

  useEffect(() => {
    // Not until the real thread is loaded: a draft's local greeting would
    // otherwise pin the watermark at zero and replay the server's copy of it.
    if (
      liveFromCreationTime !== null ||
      !conversation?.threadId ||
      messages.status === "LoadingFirstPage"
    ) {
      return
    }

    const newest = visibleMessages.reduce(
      (latest, message) => Math.max(latest, message._creationTime),
      0
    )

    // A tick, so the opening transcript mounts before the watermark lands.
    const timeoutId = window.setTimeout(
      () => setLiveFromCreationTime(newest),
      0
    )

    return () => window.clearTimeout(timeoutId)
  }, [
    conversation?.threadId,
    liveFromCreationTime,
    messages.status,
    visibleMessages,
  ])

  const { topElementRef, handleLoadMore, canLoadMore, isLoadingMore } =
    useInfiniteScroll({
      status: messages.status,
      loadMore: messages.loadMore,
      loadSize: 10,
    })

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      message: "",
    },
  })

  const createMessage = useAction(api.public.messages.create)
  const generateAttachmentUploadUrl = useMutation(
    api.public.attachments.generateUploadUrl
  )
  const attachUploadedImage = useAction(api.public.attachments.attach)
  const removeAttachment = useMutation(api.public.attachments.remove)
  const identifyContactSession = useAction(api.public.contactSessions.identify)
  const markConversationAsRead = useMutation(
    api.public.conversations.markAsRead
  )
  const createConversation = useMutation(api.public.conversations.create)

  // The create call for a draft, shared so that everything sent while it is in
  // flight — a double Enter, held messages, an image — lands in one
  // conversation rather than each starting its own.
  const draftCreationRef = useRef<Promise<{
    conversationId: Id<"conversations">
    threadId: string
  }> | null>(null)

  // Whether a send has somewhere to go: a loaded conversation, a draft that
  // will be created on demand, or one just created that is still loading.
  const canResolveConversation = Boolean(
    contactSessionId && (conversation?.threadId || isDraft || createdFromDraft)
  )

  /**
   * The conversation the next message belongs to, creating it first when the
   * chat is still a draft. This is the only place the widget creates a chat
   * conversation, so none exists until the visitor sends something.
   */
  const resolveConversation = useCallback(async () => {
    if (conversationId && conversation?.threadId) {
      return { conversationId, threadId: conversation.threadId }
    }

    if (draftCreationRef.current) {
      return await draftCreationRef.current
    }

    if (!isDraft || !contactSessionId || !organizationId) {
      throw new Error("Conversation is not ready")
    }

    const creation = createConversation({
      contactSessionId,
      organizationId,
      agentId: agentId ?? undefined,
      metadata: getWidgetMetadata("chat_widget"),
      language,
    }).then((result) => {
      setCreatedFromDraft(true)
      setContactSessionId(result.contactSessionId)
      setConversationId(result.conversationId)

      return {
        conversationId: result.conversationId,
        threadId: result.threadId,
      }
    })

    draftCreationRef.current = creation
    // A failed create must not wedge the draft: the next send tries again.
    creation.catch(() => {
      if (draftCreationRef.current === creation) {
        draftCreationRef.current = null
      }
    })

    return await creation
  }, [
    agentId,
    contactSessionId,
    conversation?.threadId,
    conversationId,
    createConversation,
    isDraft,
    language,
    organizationId,
    setContactSessionId,
    setConversationId,
  ])

  const [attachmentNotice, setAttachmentNotice] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  // `isComposerDisabled` covers the email lock too, so paste and drag-and-drop
  // cannot add images while the composer is waiting on the visitor's details.
  const canAttachImages =
    appearance.imageUploadsEnabled &&
    !isComposerDisabled &&
    canResolveConversation

  const attachments = useChatImageAttachments({
    enabled: canAttachImages,
    maxPerMessage: appearance.imageUploadMaxPerMessage,
    maxSizeBytes: appearance.imageUploadMaxSizeMb * 1024 * 1024,
    onError: setAttachmentNotice,
    describeProblem: words.attachment,
    // An upload has to belong to a conversation, so picking an image in a
    // draft is what creates it.
    requestUploadUrl: async () => {
      if (!contactSessionId) {
        throw new Error("Missing session")
      }

      const { conversationId } = await resolveConversation()

      return await generateAttachmentUploadUrl({
        conversationId,
        contactSessionId,
      })
    },
    attachUpload: async ({ storageId, filename, width, height }) => {
      if (!contactSessionId) {
        throw new Error("Missing session")
      }

      const { conversationId } = await resolveConversation()

      return await attachUploadedImage({
        conversationId,
        contactSessionId,
        storageId: storageId as Id<"_storage">,
        filename,
        width,
        height,
      })
    },
    discardUpload: async (attachmentId) => {
      if (!contactSessionId) {
        return
      }

      await removeAttachment({
        attachmentId: attachmentId as Id<"chatAttachments">,
        contactSessionId,
      })
    },
  })

  const pickImages = () => {
    setAttachmentNotice(null)
    fileInputRef.current?.click()
  }

  const acceptDroppedImages = (files: File[]) => {
    if (!canAttachImages || files.length === 0) {
      return
    }

    setAttachmentNotice(null)
    void attachments.addFiles(files)
  }

  // An image on its own is a message, so the send button no longer depends on
  // the text field alone — but it does wait for every upload to be accepted.
  const draftMessage = form.watch("message")
  const canSendMessage =
    !isComposerDisabled &&
    !attachments.isUploading &&
    (draftMessage.trim().length > 0 ||
      attachments.readyAttachmentIds.length > 0)

  const holdMessage = (message: HeldMessage) => {
    setHeldMessages((previous) =>
      previous
        ? { ...previous, messages: [...previous.messages, message] }
        : { baseOrder: latestUserOrder, messages: [message] }
    )
  }

  const onSubmitDetails = async ({
    name,
    email,
  }: {
    name: string
    email: string
  }) => {
    if (!contactSessionId || !organizationId) {
      throw new Error("Missing session")
    }

    const result = await identifyContactSession({
      contactSessionId,
      organizationId,
      email,
      name,
    })

    setReceivedDetails({ name: result.name, email: result.email })
  }

  // Once the visitor is identified, deliver any messages typed beforehand.
  useEffect(() => {
    if (
      needsEmail !== false ||
      !heldMessages ||
      heldMessages.messages.length === 0 ||
      !canResolveConversation ||
      !contactSessionId ||
      isFlushingHeldMessagesRef.current
    ) {
      return
    }

    isFlushingHeldMessagesRef.current = true
    setPendingAssistantMessageCount(assistantMessageCount + 1)

    const batch = heldMessages.messages
    const sendKey = sendKeyFor(
      batch.map((held) => held.text).join("\u0000"),
      batch.flatMap((held) => held.attachmentIds)
    )
    beginSend(sendKey)

    const flush = async () => {
      const { threadId } = await resolveConversation()

      for (const held of batch) {
        await createMessage({
          threadId,
          prompt: held.text,
          contactSessionId,
          ...(held.attachmentIds.length > 0
            ? { attachmentIds: held.attachmentIds }
            : {}),
        })
      }
    }

    void flush()
      .then(() => {
        // Dropped as soon as the server has them. Waiting for the echo count
        // to catch up instead let this effect run again — it re-runs on every
        // assistant reply — with the batch still queued, which delivered the
        // same message a second time.
        releaseHeldPreviews(batch)
        setHeldMessages(null)
      })
      .catch(() => {
        releaseHeldPreviews(batch)
        setHeldMessages(null)
        setAttachmentNotice(words.notSentMany)
      })
      .finally(() => {
        finishSend(sendKey)
        isFlushingHeldMessagesRef.current = false
      })
  }, [
    assistantMessageCount,
    canResolveConversation,
    contactSessionId,
    createMessage,
    heldMessages,
    needsEmail,
    resolveConversation,
  ])

  // Drop held state once every held message is confirmed by the server.
  useEffect(() => {
    if (heldMessages && confirmedHeldCount >= heldMessages.messages.length) {
      releaseHeldPreviews(heldMessages.messages)
      setHeldMessages(null)
    }
  }, [confirmedHeldCount, heldMessages])

  useEffect(() => {
    const prompt = pendingInitialMessage?.trim()
    if (!prompt || !canResolveConversation || !contactSessionId) {
      return
    }

    // An open chat has to show what was said in it first: an order from the
    // Products screen is only recognised as sent when it follows that.
    if (conversationId && messages.status === "LoadingFirstPage") {
      return
    }

    if (submittedInitialMessageRef.current === prompt) {
      return
    }

    submittedInitialMessageRef.current = prompt
    setPendingInitialMessage(null)

    if (needsEmail !== false) {
      if (!isInputLockedForEmail) {
        holdMessage({ text: prompt, attachmentIds: [], attachments: [] })
      } else {
        form.setValue("message", prompt)
      }
      return
    }

    const sendKey = sendKeyFor(prompt, [])

    if (!beginSend(sendKey)) {
      return
    }

    setOptimisticUserMessage({
      text: prompt,
      baseOrder: latestUserOrder,
      attachments: [],
    })
    setPendingAssistantMessageCount(assistantMessageCount + 1)

    void resolveConversation()
      .then(({ threadId }) =>
        createMessage({
          threadId,
          prompt,
          contactSessionId,
        })
      )
      .catch(() => {
        setOptimisticUserMessage(null)
        form.setValue("message", prompt, {
          shouldValidate: true,
          shouldDirty: true,
          shouldTouch: true,
        })
      })
      .finally(() => {
        finishSend(sendKey)
      })
  }, [
    assistantMessageCount,
    canResolveConversation,
    latestUserOrder,
    contactSessionId,
    conversationId,
    createMessage,
    form,
    isInputLockedForEmail,
    messages.status,
    needsEmail,
    pendingInitialMessage,
    resolveConversation,
    setPendingInitialMessage,
  ])

  // Written for the visitor by a shop page's order link; sending is theirs.
  useEffect(() => {
    if (!pendingDraftMessage) {
      return
    }

    setPendingDraftMessage(null)

    if (!form.getValues("message").trim()) {
      form.setValue("message", pendingDraftMessage, { shouldDirty: true })
    }
  }, [form, pendingDraftMessage, setPendingDraftMessage])

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    if (!canResolveConversation || !contactSessionId) {
      return
    }

    const prompt = values.message.trim()
    const sentDrafts = attachments.drafts.filter(
      (draft) => draft.status === "ready" && draft.attachmentId
    )
    const attachmentIds = sentDrafts.map(
      (draft) => draft.attachmentId as Id<"chatAttachments">
    )

    if (!prompt && attachmentIds.length === 0) {
      return
    }

    if (attachments.isUploading || isInputLockedForEmail) {
      return
    }

    // Two Enter presses in the time zod validation takes both read the same
    // composer value, so the identical text would be delivered twice.
    const sendKey = sendKeyFor(prompt, attachmentIds)

    if (!beginSend(sendKey)) {
      return
    }

    form.reset()
    setAttachmentNotice(null)

    // The previews keep showing from local memory until the server echoes the
    // message back with its hosted URLs, so an image send never blinks.
    const optimisticAttachments: ChatMessageAttachment[] = sentDrafts.map(
      (draft) => ({
        id: draft.attachmentId as string,
        url: draft.previewUrl,
        mediaType: "image/*",
        filename: draft.filename,
        size: draft.size,
        width: draft.width,
        height: draft.height,
      })
    )

    attachments.clearAfterSend()

    // Not identified yet: the whole message waits, images included. The uploads
    // are only bound to a message once it is actually delivered, so nothing
    // reaches the operator before the visitor gives their name and email.
    if (needsEmail !== false) {
      holdMessage({
        text: prompt,
        attachmentIds,
        attachments: optimisticAttachments,
      })
      finishSend(sendKey)
      return
    }

    setOptimisticUserMessage({
      text: prompt,
      baseOrder: latestUserOrder,
      attachments: optimisticAttachments,
    })
    setPendingAssistantMessageCount(assistantMessageCount + 1)

    try {
      const { threadId } = await resolveConversation()

      await createMessage({
        threadId,
        prompt,
        contactSessionId,
        ...(attachmentIds.length > 0 ? { attachmentIds } : {}),
      })
    } catch {
      // The tray was emptied so the bubble could show the previews; put it back
      // so a failed send does not cost the visitor their pictures.
      setOptimisticUserMessage(null)
      attachments.restoreDrafts(sentDrafts)
      form.setValue("message", prompt, {
        shouldValidate: true,
        shouldDirty: true,
        shouldTouch: true,
      })
      setAttachmentNotice(attachmentIds.length > 0 ? words.notSent : null)
    } finally {
      finishSend(sendKey)
    }
  }

  const submitWorkflowChoice = (button: { id: string; label: string }) =>
    pickChoice(() => sendWorkflowChoice(button))

  const sendWorkflowChoice = async (button: { id: string; label: string }) => {
    const threadId = conversation?.threadId
    if (!threadId || !contactSessionId) {
      return
    }

    // A double-tapped choice button is the same duplicate as a double Enter.
    const sendKey = sendKeyFor(button.label, [button.id])

    if (!beginSend(sendKey)) {
      return
    }

    setOptimisticUserMessage({
      text: button.label,
      baseOrder: latestUserOrder,
      attachments: [],
    })
    setPendingAssistantMessageCount(assistantMessageCount + 1)

    try {
      await createMessage({
        threadId,
        prompt: button.label,
        contactSessionId,
        workflowButtonId: button.id,
      })
    } catch {
      setOptimisticUserMessage(null)
    } finally {
      finishSend(sendKey)
    }
  }

  // Anything the cards already offer is dropped from the row, so a carousel
  // shows one set of buttons rather than one per card plus a full row.
  const choiceRowButtons = (workflowChoices?.buttons ?? []).filter(
    (button) => !cardButtonIds.has(button.id)
  )

  const onDownloadChatHistory = () => {
    if (
      !canDownloadChatHistory ||
      !chatHistoryExport ||
      chatHistoryExport.messages.length === 0
    ) {
      return
    }

    const fileContent = buildChatHistoryText({
      words,
      assistantName: theme.assistantName,
      exportData: chatHistoryExport,
    })
    const blob = new Blob([fileContent], {
      type: "text/plain;charset=utf-8",
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    const safeConversationId = chatHistoryExport.conversationId.replace(
      /[^a-zA-Z0-9_-]/g,
      ""
    )

    link.href = url
    link.download = `chat-history-${safeConversationId}-${new Date()
      .toISOString()
      .slice(0, 10)}.txt`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  useEffect(() => {
    // Not while the embed has the widget closed: the visitor has not seen
    // the reply, and it must stay unread so the launcher can count it.
    if (!isWidgetVisible) {
      return
    }

    if (!conversationId || !contactSessionId || !conversation) {
      return
    }

    if ((conversation.unreadForContactCount ?? 0) === 0) {
      return
    }

    void markConversationAsRead({
      conversationId,
      contactSessionId,
    })
  }, [
    contactSessionId,
    conversation,
    conversationId,
    isWidgetVisible,
    markConversationAsRead,
  ])

  // A way to a person stays in reach once the assistant has had its turn.
  // Before the first message there is no conversation to hand over, and a
  // workflow decides for itself when a person takes over.
  const showHandoff =
    !workflowOnly &&
    !isDraft &&
    conversation?.status === "unresolved" &&
    userMessageCount > 0 &&
    !isAwaitingResponse &&
    !isInputLockedForEmail &&
    !showOptimisticUserMessage &&
    choiceRowButtons.length === 0

  const onRequestHuman = async () => {
    if (!conversationId || !contactSessionId || isRequestingHuman) {
      return
    }

    setIsRequestingHuman(true)
    try {
      await requestHuman({ conversationId, contactSessionId })
    } finally {
      setIsRequestingHuman(false)
    }
  }

  // The first screen of an ask-first widget: who the visitor is talking to,
  // then the greeting and a few ways to start.
  const showIntro =
    isDraft &&
    !workflowOnly &&
    visibleMessages.length === 1 &&
    visibleHeldMessages.length === 0 &&
    !showOptimisticUserMessage

  return (
    <>
      <WidgetHeader className="owc-header relative z-10 flex shrink-0 items-center justify-between gap-2 px-3 py-3">
        <div className="flex min-w-0 items-center gap-2">
          {showBackButton ? (
            <Button
              className="owc-header-action size-8 shrink-0"
              onClick={onBack}
              size="icon"
              variant="transparent"
            >
              <ArrowLeftIcon className="size-4" />
              <span className="sr-only">{words.back}</span>
            </Button>
          ) : null}

          <span aria-hidden className="owc-header-avatar shrink-0">
            {theme.logoUrl ? (
              <img
                alt=""
                className="owc-protected-image"
                draggable={false}
                src={theme.logoUrl}
              />
            ) : (
              assistantInitials
            )}
          </span>

          <div className="min-w-0">
            <p className="owc-header-name truncate">{theme.assistantName}</p>
            <p className="owc-header-status">
              <span aria-hidden className="owc-header-status-dot" />
              <span className="truncate">{presenceLabel}</span>
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center">
          {workflowOnly ? (
            <WidgetNotMeButton className="owc-header-action size-8" />
          ) : null}
          {workflowOnly ? null : (
            <Button
              aria-label={words.pastChats}
              className="owc-header-action size-8"
              onClick={openHistory}
              size="icon"
              title={words.pastChats}
              variant="transparent"
            >
              <HistoryIcon className="size-4" />
            </Button>
          )}
          {canOpenProducts ? (
            <Button
              aria-label={shopCopy.products}
              className="owc-header-action size-8"
              onClick={openProducts}
              size="icon"
              title={shopCopy.products}
              variant="transparent"
            >
              <ShoppingBagIcon className="size-4" />
            </Button>
          ) : null}
          {canOpenHelp ? (
            <Button
              aria-label={words.help}
              className="owc-header-action size-8"
              onClick={openHelp}
              size="icon"
              title={words.help}
              variant="transparent"
            >
              <BookOpenIcon className="size-4" />
            </Button>
          ) : null}
          {canDownloadChatHistory ? (
            <Button
              aria-label={words.downloadChat}
              className="owc-header-action size-8"
              disabled={
                !chatHistoryExport || chatHistoryExport.messages.length === 0
              }
              onClick={onDownloadChatHistory}
              size="icon"
              title={words.downloadChat}
              variant="transparent"
            >
              <DownloadToLineIcon className="size-4" />
            </Button>
          ) : null}
          <Button
            aria-label={words.close}
            className="owc-header-action size-8"
            onClick={closeWidget}
            size="icon"
            variant="transparent"
          >
            <XIcon className="size-4" />
          </Button>
        </div>
      </WidgetHeader>
      <AIConversation
        className="owc-thread"
        onDragOver={(event) => {
          if (canAttachImages) {
            event.preventDefault()
          }
        }}
        onDrop={(event) => {
          if (!canAttachImages) {
            return
          }

          const files = imageFilesFromDataTransfer(event.dataTransfer)

          if (files.length > 0) {
            event.preventDefault()
            acceptDroppedImages(files)
          }
        }}
      >
        <AIConversationContent className="owc-thread-content">
          {/* A brand-new chat has nothing above it to load. */}
          {showIntro ? null : (
            <InfiniteScrollTrigger
              ref={topElementRef}
              onLoadMore={handleLoadMore}
              canLoadMore={canLoadMore}
              isLoadingMore={isLoadingMore}
              loadingText={words.loading}
              loadMoreText={words.loadMore}
              noMoreText={words.beginning}
            />
          )}
          {showIntro ? (
            <div className="owc-intro">
              <span aria-hidden className="owc-intro-avatar">
                {theme.logoUrl ? (
                  <img
                    alt=""
                    className="owc-protected-image"
                    draggable={false}
                    src={theme.logoUrl}
                  />
                ) : (
                  assistantInitials
                )}
              </span>
              <p className="owc-intro-name">{theme.assistantName}</p>
              <p className="owc-intro-status">
                <span aria-hidden className="owc-intro-status-dot" />
                {copy.onlineLabel}
              </p>
            </div>
          ) : null}
          {visibleMessages.map((message) => {
            const messageAttachments = attachmentsByMessageId.get(message.id)
            const messageText = getUiMessageText(message)

            return (
              <AIMessage
                className="owc-msg"
                from={message.role === "user" ? "user" : "assistant"}
                // Keyed by thread position, not by id: a streaming reply is
                // given a real message id once it finishes, and keying on that
                // would remount the bubble mid-animation and snap it to the
                // finished text.
                key={message.key}
              >
                {/* The draft greeting has not been sent yet, so it has no time. */}
                {message._creationTime > 0 ? (
                  <AIMessageTime
                    className="owc-time"
                    timestamp={message._creationTime}
                  />
                ) : null}
                <AIMessageContent
                  className={cn(
                    BUBBLE_CLASS,
                    messageAttachments &&
                      !messageText.trim() &&
                      "owc-bubble-media"
                  )}
                >
                  {messageText.trim() ? (
                    <MessageText
                      isStreaming={message.status === "streaming"}
                      revealOnMount={
                        liveFromCreationTime !== null &&
                        message.role === "assistant" &&
                        message._creationTime > liveFromCreationTime
                      }
                      richActions={
                        message.id === latestAssistantMessage?.id
                          ? {
                              onButtonClick: submitWorkflowChoice,
                              disabled: !workflowChoices?.buttons?.length,
                            }
                          : undefined
                      }
                      text={messageText}
                    />
                  ) : null}
                  {messageAttachments ? (
                    <AIMessageAttachments attachments={messageAttachments} />
                  ) : null}
                </AIMessageContent>
                {message.role === "assistant" && (
                  <DicebearAvatar
                    className="owc-avatar"
                    imageUrl={theme.logoUrl || "/logo.svg"}
                    seed="assistant"
                    size={28}
                  />
                )}
              </AIMessage>
            )
          })}
          {showOptimisticUserMessage && optimisticUserMessage && (
            <AIMessage
              className="owc-msg"
              from="user"
              key="optimistic-user-message"
            >
              <AIMessageContent
                className={cn(
                  BUBBLE_CLASS,
                  !optimisticUserMessage.text &&
                    optimisticUserMessage.attachments.length > 0 &&
                    "owc-bubble-media"
                )}
              >
                {optimisticUserMessage.text ? (
                  <AIResponse>{optimisticUserMessage.text}</AIResponse>
                ) : null}
                {optimisticUserMessage.attachments.length > 0 ? (
                  <AIMessageAttachments
                    attachments={optimisticUserMessage.attachments}
                  />
                ) : null}
              </AIMessageContent>
            </AIMessage>
          )}
          {visibleHeldMessages.map((heldMessage, index) => (
            <AIMessage
              className="owc-msg"
              from="user"
              key={`held-message-${index}`}
            >
              <AIMessageContent
                className={cn(
                  BUBBLE_CLASS,
                  !heldMessage.text &&
                    heldMessage.attachments.length > 0 &&
                    "owc-bubble-media"
                )}
              >
                {heldMessage.text ? (
                  <AIResponse>{heldMessage.text}</AIResponse>
                ) : null}
                {heldMessage.attachments.length > 0 ? (
                  <AIMessageAttachments attachments={heldMessage.attachments} />
                ) : null}
              </AIMessageContent>
            </AIMessage>
          ))}
          {showEmailCapture ? (
            <WidgetEmailCapture
              onSubmitDetails={onSubmitDetails}
              receivedDetails={receivedDetails}
            />
          ) : null}
          {isAwaitingResponse && (
            <AssistantLoadingBubble logoUrl={theme.logoUrl} />
          )}
        </AIConversationContent>
      </AIConversation>
      {/* Both rows step aside while a pick is on its way, so the spent
          choices cannot be tapped again before the reply arrives. */}
      {choiceRowButtons.length > 0 && !showOptimisticUserMessage ? (
        <AISuggestions className="owc-suggestions">
          {choiceRowButtons.map((button) => (
            <AISuggestion
              className="owc-suggestion"
              key={button.id}
              onClick={() => submitWorkflowChoice(button)}
              suggestion={button.label}
            />
          ))}
        </AISuggestions>
      ) : !workflowChoices?.buttons?.length &&
        !showOptimisticUserMessage &&
        visibleMessages.length === 1 &&
        visibleHeldMessages.length === 0 ? (
        <AISuggestions className="owc-suggestions">
          {suggestions.map((suggestion) => {
            if (!suggestion) {
              return null
            }

            return (
              <AISuggestion
                className="owc-suggestion"
                key={suggestion}
                onClick={() =>
                  void pickChoice(async () => {
                    form.setValue("message", suggestion, {
                      shouldValidate: true,
                      shouldDirty: true,
                      shouldTouch: true,
                    })
                    await form.handleSubmit(onSubmit)()
                  })
                }
                suggestion={suggestion}
              />
            )
          })}
        </AISuggestions>
      ) : showHandoff ? (
        <AISuggestions className="owc-suggestions">
          <AISuggestion
            className="owc-suggestion owc-handoff"
            disabled={isRequestingHuman}
            onClick={() => void onRequestHuman()}
            suggestion={copy.talkToHumanLabel}
          >
            <UserRoundIcon className="size-3.5" />
            {copy.talkToHumanLabel}
          </AISuggestion>
        </AISuggestions>
      ) : null}

      {/* After the goodbye has been written out, not on top of it. */}
      {isConversationResolved &&
      appearance.ratingsEnabled &&
      !workflowOnly &&
      latestAssistantMessage?.status !== "streaming" &&
      conversationId &&
      contactSessionId ? (
        <WidgetRating
          contactSessionId={contactSessionId}
          conversationId={conversationId}
          key={conversationId}
        />
      ) : null}

      <Form {...form}>
        <AIInput
          className="owc-composer"
          onSubmit={form.handleSubmit(onSubmit)}
        >
          {isConversationResolved ? (
            <p className="owc-composer-note">
              <CheckCircle2Icon className="size-3.5" />
              {words.resolvedNote}
            </p>
          ) : null}

          {attachmentNotice ? (
            <p className="owc-composer-alert" role="status">
              {attachmentNotice}
            </p>
          ) : null}

          <AIAttachmentTray
            className="owc-attachment-tray"
            drafts={attachments.drafts}
            onRemove={attachments.removeDraft}
          />

          {/* One row, so the composer reads as a single control rather than a
              stacked field with a detached toolbar. */}
          <div
            className="owc-composer-row"
            onDragOver={(event) => {
              if (canAttachImages) {
                event.preventDefault()
              }
            }}
            onDrop={(event) => {
              if (!canAttachImages) {
                return
              }

              const files = imageFilesFromDataTransfer(event.dataTransfer)

              if (files.length > 0) {
                event.preventDefault()
                acceptDroppedImages(files)
              }
            }}
          >
            {appearance.imageUploadsEnabled ? (
              <>
                <input
                  accept={ATTACHMENT_FILE_INPUT_ACCEPT}
                  className="sr-only"
                  multiple
                  onChange={(event) => {
                    acceptDroppedImages(Array.from(event.target.files ?? []))
                    // Reset so picking the same file twice still fires.
                    event.target.value = ""
                  }}
                  ref={fileInputRef}
                  tabIndex={-1}
                  type="file"
                />
                <Button
                  aria-label={words.attachImage}
                  className="owc-composer-attach"
                  disabled={isComposerDisabled || !attachments.canAttachMore}
                  onClick={pickImages}
                  size="icon"
                  title={
                    attachments.canAttachMore
                      ? words.attachImage
                      : words.imagesPerMessage(
                          appearance.imageUploadMaxPerMessage
                        )
                  }
                  type="button"
                  variant="transparent"
                >
                  <ImagePlusIcon className="size-4" />
                </Button>
              </>
            ) : null}

            <FormField
              control={form.control}
              disabled={isComposerDisabled}
              name="message"
              render={({ field }) => (
                <AIInputTextarea
                  className="owc-composer-input"
                  disabled={isComposerDisabled}
                  minHeight={36}
                  maxHeight={128}
                  onChange={field.onChange}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault()

                      // Key autorepeat fires keydown over and over; without
                      // the same gate the send button has, a held Enter sends
                      // the composer's text several times.
                      if (e.repeat || !canSendMessage) {
                        return
                      }

                      form.handleSubmit(onSubmit)()
                    }
                  }}
                  onPaste={(event) => {
                    if (!canAttachImages) {
                      return
                    }

                    const files = imageFilesFromDataTransfer(
                      event.clipboardData
                    )

                    if (files.length > 0) {
                      event.preventDefault()
                      acceptDroppedImages(files)
                    }
                  }}
                  placeholder={composerPlaceholder}
                  value={field.value}
                />
              )}
            />
            {canStartCall ? (
              <Button
                aria-label={words.startCall}
                className="owc-composer-attach"
                onClick={startCall}
                size="icon"
                title={words.startCall}
                type="button"
                variant="transparent"
              >
                <PhoneIcon className="size-4" />
              </Button>
            ) : null}
            <AIInputSubmit
              aria-label={words.send}
              className="owc-composer-send"
              disabled={!canSendMessage}
              status={
                isAwaitingResponse || attachments.isUploading
                  ? "submitted"
                  : "ready"
              }
              type="submit"
            />
          </div>
        </AIInput>
      </Form>
    </>
  )
}
