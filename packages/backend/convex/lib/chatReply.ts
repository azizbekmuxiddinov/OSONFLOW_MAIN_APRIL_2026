import { answerInLanguage } from "./orderUpdates"
import { saveMessage } from "@convex-dev/agent"
import { generateText } from "ai"
import { components, internal } from "../_generated/api"
import type { Id } from "../_generated/dataModel"
import { supportAgent } from "../system/ai/agents/supportAgent"
import { isSelfContainedQuestion } from "../system/ai/replyCache"
import { escalateConversation } from "../system/ai/tools/escalateConversation"
import { resolveConversation } from "../system/ai/tools/resolveConversation"
import { search } from "../system/ai/tools/search"
import {
  RESTOCK_TOOL_NAMES,
  buildRestockGuidance,
  buildRestockTools,
  loadCanWait,
  restockFingerprint,
} from "../system/ai/tools/autopilotTools"
import {
  BOOKING_TOOL_NAMES,
  bookingFingerprint,
  buildBookingGuidance,
  buildBookingTools,
  loadBookingChatContext,
} from "../system/ai/tools/bookingTools"
import {
  SHOP_TOOL_NAMES,
  isPersonalToShopper,
  buildShopGuidance,
  buildShopTools,
  loadShopChatContext,
  shopFingerprint,
} from "../system/ai/tools/shopTools"
import {
  buildChatToolsFingerprint,
  buildToolAwareSystemPrompt,
  filterAssistantToolsByIds,
  getEnabledChatTools,
  getLiveChatToolNames,
  resolveChatToolsForWidget,
} from "../system/assistantTools/getChatTools"
import {
  extractAgentMessageText,
  getLatestTextAgentMessage,
} from "./agentMessageText"
import { OPENAI_CHAT_MODEL, getOpenAIChatModelFromSecretValue } from "./openai"

/**
 * A turn can still end with no text of its own: every step spent on tools, or a
 * generation that failed outright. The widget has to render something, but the
 * canned English sentence that used to be written here landed verbatim in front
 * of visitors of an assistant configured to speak Uzbek — which reads as a bug
 * dropped into the middle of an otherwise fluent conversation, and is not
 * something a merchant can edit away.
 *
 * So the sentence is written by the model instead, on this rare path only: a
 * handful of tokens in and one short sentence out. English is used only if that
 * call fails too.
 *
 * The language is taken from the assistant's own previous message, not from the
 * visitor's. The turns that land here are confirmations — "ha togri", "ok",
 * "dushnabda 15000" — and two words of romanised Uzbek are too thin a signal:
 * asked to match the visitor, the model answered one of them in Russian. The
 * assistant's last message is a full fluent sentence already in the right
 * language, so it identifies it reliably.
 */
export const writeFallbackReply = async ({
  model,
  languageSample,
  visitorMessage,
  kind,
}: {
  model: any
  languageSample?: string | null
  visitorMessage: string
  kind: "acknowledge" | "lost" | "unheard"
}): Promise<string> => {
  const englishFallback =
    kind === "acknowledge"
      ? "Thanks — that's been taken care of. Anything else I can help with?"
      : kind === "unheard"
        ? "Sorry, I couldn't make out that voice message. Could you type it instead?"
        : "Sorry, something went wrong on my side and I lost that reply. Could you send it again?"

  const anchor = languageSample?.trim() || visitorMessage.trim()

  if (!anchor) {
    return englishFallback
  }

  const intent =
    kind === "acknowledge"
      ? "Confirm warmly that what they asked for has been done, then ask whether there is anything else you can help with."
      : kind === "unheard"
        ? "Apologise briefly that you could not make out their voice message, and ask them to write it as text."
        : "Apologise briefly that the reply was lost on your side, and ask them to send the message again."

  try {
    const response = await generateText({
      model,
      maxOutputTokens: 80,
      system:
        "You write one short sentence to send next in a customer support chat. Write it in the same language as the assistant's previous message. Output only that sentence: no quotes, no preamble, no translation, no explanation, and never quote or repeat the visitor's own words.",
      prompt: `The assistant's previous message (match this language):\n${anchor}\n\nThe visitor's last message:\n${visitorMessage.trim() || "(a voice message)"}\n\nWhat to say: ${intent}`,
    })

    return response.text?.trim() || englishFallback
  } catch {
    return englishFallback
  }
}

export const getLatestAssistantMessage = async (
  ctx: any,
  threadId: string
) => {
  const messages = await supportAgent.listMessages(ctx, {
    threadId,
    excludeToolMessages: true,
    paginationOpts: { numItems: 20, cursor: null },
  })
  const message = getLatestTextAgentMessage(
    messages.page.filter((item: any) => item?.message?.role === "assistant")
  )

  if (!message) {
    return null
  }

  return {
    id: String(message._id ?? message.id ?? message.order ?? ""),
    text: extractAgentMessageText(message),
  }
}

/** Names of every tool the generation actually invoked, across all its steps. */
export const getCalledToolNames = (result: any): string[] => {
  const names: string[] = []

  const collect = (calls: any) => {
    if (!Array.isArray(calls)) {
      return
    }

    for (const call of calls) {
      const name = call?.toolName ?? call?.name

      if (typeof name === "string") {
        names.push(name)
      }
    }
  }

  collect(result?.toolCalls)

  if (Array.isArray(result?.steps)) {
    for (const step of result.steps) {
      collect(step?.toolCalls)
    }
  }

  return names
}

/**
 * Answers one inbound message on a messaging channel — WhatsApp, Telegram or
 * Instagram — which all reach the assistant the same way.
 *
 * The reply cache is consulted first, so a question the organization has
 * already answered costs nothing: no generation, and not even the queries that
 * assemble the tool set. Only answers produced without a live integration are
 * stored, so a booking or a spreadsheet lookup is always run for real.
 *
 * Returns null when the model produced nothing, leaving the caller's own
 * fallback in place.
 */
export const generateChannelReply = async (
  ctx: any,
  args: {
    organizationId: string
    threadId: string
    text: string
    systemPrompt: string
    /** Conversation status before the turn; a turn that changes it is not cached. */
    conversationStatus: string
    enabledToolIds?: Id<"assistantTools">[]
    /**
     * The customer's message when it is already in the thread — a voice note,
     * saved with its audio attached. The reply is then generated against it
     * instead of writing `text` into the thread a second time.
     */
    promptMessageId?: string
    /** What the model reads in place of `text`, for this turn only. */
    modelPrompt?: string
  }
): Promise<string | null> => {
  const configuredTools = await ctx.runQuery(
    internal.system.assistantTools.listEnabledForOrganization,
    {
      organizationId: args.organizationId,
      channel: "chat",
    }
  )

  const activeTools = filterAssistantToolsByIds(
    configuredTools,
    args.enabledToolIds
  )
  const shop = await loadShopChatContext(ctx, {
    organizationId: args.organizationId,
    threadId: args.threadId,
    enabledToolIds: args.enabledToolIds,
  })
  const canWait = await loadCanWait(ctx, args.organizationId, shop)
  const booking = await loadBookingChatContext(ctx, {
    organizationId: args.organizationId,
    threadId: args.threadId,
    enabledToolIds: args.enabledToolIds,
  })
  const toolsFingerprint =
    buildChatToolsFingerprint(activeTools) +
    shopFingerprint(shop) +
    restockFingerprint(canWait) +
    bookingFingerprint(booking)
  const liveToolNames = [
    ...getLiveChatToolNames(activeTools),
    ...SHOP_TOOL_NAMES,
    ...RESTOCK_TOOL_NAMES,
    ...BOOKING_TOOL_NAMES,
  ]

  // A message that only means something next to the one before it is always
  // answered live, since the cache is keyed on the words alone. So is anything
  // from a customer with an order or a booking: "where is my order" and "when
  // is my appointment" have their own answer.
  const canUseReplyCache =
    isSelfContainedQuestion(args.text) &&
    !isPersonalToShopper(shop, args.text) &&
    !booking?.hasBookings

  if (canUseReplyCache) {
    const cachedReply = await ctx.runQuery(
      (internal as any).system.ai.replyCache.find,
      {
        organizationId: args.organizationId,
        prompt: args.text,
        model: OPENAI_CHAT_MODEL,
        systemPrompt: args.systemPrompt,
        toolsFingerprint,
      }
    )

    if (cachedReply?.answer) {
      // The generate call below is what normally writes the visitor's message
      // into the thread, so on a hit it has to be written here instead.
      if (!args.promptMessageId) {
        await saveMessage(ctx, components.agent, {
          threadId: args.threadId,
          prompt: args.text,
        })
      }
      await saveMessage(ctx, components.agent, {
        threadId: args.threadId,
        message: {
          role: "assistant",
          content: cachedReply.answer,
        },
      })
      await ctx.runMutation((internal as any).system.ai.replyCache.markHit, {
        cacheId: cachedReply._id,
      })

      return cachedReply.answer
    }
  }

  const openAIPlugin = await ctx.runQuery(
    internal.system.plugins.getByOrganizationIdAndService,
    {
      organizationId: args.organizationId,
      service: "openai_realtime",
    }
  )
  const previousAssistantMessage = await getLatestAssistantMessage(
    ctx,
    args.threadId
  )
  const dynamicTools = await getEnabledChatTools(
    ctx,
    args.organizationId,
    args.enabledToolIds
  )
  const legacyTools = {
    escalateConversationTool: escalateConversation,
    resolveConversationTool: resolveConversation,
    searchTool: search,
  }
  const chatTools = resolveChatToolsForWidget(
    dynamicTools,
    args.enabledToolIds,
    legacyTools
  )
  const toolAwareSystemPrompt = [
    buildToolAwareSystemPrompt(args.systemPrompt, activeTools),
    shop ? buildShopGuidance(shop, Date.now()) : null,
    canWait ? buildRestockGuidance() : null,
    booking ? buildBookingGuidance(booking, Date.now()) : null,
    answerInLanguage(args.text),
  ]
    .filter(Boolean)
    .join("\n\n")

  const result = await supportAgent.generateText(
    ctx,
    { threadId: args.threadId },
    {
      model: getOpenAIChatModelFromSecretValue(openAIPlugin?.secretValue),
      system: toolAwareSystemPrompt,
      ...(args.promptMessageId
        ? {
            promptMessageId: args.promptMessageId,
            ...(args.modelPrompt ? { prompt: args.modelPrompt } : {}),
          }
        : { prompt: args.modelPrompt ?? args.text }),
      tools: {
        ...chatTools,
        ...(shop ? buildShopTools(args.organizationId, shop) : {}),
        ...(canWait ? buildRestockTools(args.organizationId) : {}),
        ...(booking ? buildBookingTools(args.organizationId, booking) : {}),
      },
    },
    {
      contextOptions: {
        excludeToolMessages: true,
      },
    }
  )

  const latestAssistantMessage = await getLatestAssistantMessage(
    ctx,
    args.threadId
  )
  const replyText =
    result.text?.trim() ||
    (latestAssistantMessage &&
    latestAssistantMessage.id !== previousAssistantMessage?.id
      ? latestAssistantMessage.text
      : null)

  if (replyText && canUseReplyCache) {
    const updatedConversation = await ctx.runQuery(
      internal.system.conversations.getByThreadId,
      { threadId: args.threadId }
    )

    // An answer that came out of a spreadsheet, a calendar or someone's API was
    // true for that one moment, and a turn that escalated or resolved the
    // conversation is not an answer to repeat either.
    const usedLiveTool = getCalledToolNames(result).some((name) =>
      liveToolNames.includes(name)
    )

    if (
      !usedLiveTool &&
      updatedConversation?.status === args.conversationStatus
    ) {
      await ctx.runMutation((internal as any).system.ai.replyCache.upsert, {
        organizationId: args.organizationId,
        prompt: args.text,
        answer: replyText,
        model: OPENAI_CHAT_MODEL,
        systemPrompt: args.systemPrompt,
        toolsFingerprint,
        sourceThreadId: args.threadId,
      })
    }
  }

  return replyText ?? null
}

/**
 * Tells the model the customer spoke rather than typed, so a word the
 * transcription got slightly wrong is read generously instead of being
 * questioned. Only the model sees it; the thread keeps the plain transcript.
 */
const VOICE_NOTE_MODEL_NOTICE =
  "[The customer sent a voice message. This is an automatic transcript and may contain small mistakes.]"

/**
 * Answers a voice note on a messaging channel. The note is already in the
 * thread with its audio attached (`saveCustomerVoiceNote`); this decides what
 * to say back. A note that could not be transcribed gets a short request to
 * type it instead, written by the model in the conversation's language — the
 * merchant's own greeting anchors that language when there is no earlier
 * reply to go by.
 */
export const replyToChannelVoiceNote = async (
  ctx: any,
  args: {
    organizationId: string
    threadId: string
    promptMessageId: string
    transcript: string | null
    systemPrompt: string
    conversationStatus: string
    enabledToolIds?: Id<"assistantTools">[]
    greetMessage?: string
  }
): Promise<string | null> => {
  if (args.transcript) {
    return await generateChannelReply(ctx, {
      organizationId: args.organizationId,
      threadId: args.threadId,
      text: args.transcript,
      systemPrompt: args.systemPrompt,
      conversationStatus: args.conversationStatus,
      enabledToolIds: args.enabledToolIds,
      promptMessageId: args.promptMessageId,
      modelPrompt: `${VOICE_NOTE_MODEL_NOTICE}\n\n${args.transcript}`,
    })
  }

  const openAIPlugin = await ctx.runQuery(
    internal.system.plugins.getByOrganizationIdAndService,
    {
      organizationId: args.organizationId,
      service: "openai_realtime",
    }
  )
  const previousAssistantMessage = await getLatestAssistantMessage(
    ctx,
    args.threadId
  )
  const reply = await writeFallbackReply({
    model: getOpenAIChatModelFromSecretValue(openAIPlugin?.secretValue),
    languageSample: previousAssistantMessage?.text || args.greetMessage,
    visitorMessage: "",
    kind: "unheard",
  })

  await saveMessage(ctx, components.agent, {
    threadId: args.threadId,
    message: {
      role: "assistant",
      content: reply,
    },
  })

  return reply
}
