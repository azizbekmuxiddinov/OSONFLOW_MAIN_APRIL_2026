import { saveMessage } from "@convex-dev/agent"
import { ConvexError, v } from "convex/values"
import { components, internal } from "../_generated/api"
import {
  internalAction,
  internalMutation,
  internalQuery,
} from "../_generated/server"
import { SESSION_DURATION_MS } from "../constants"
import { supportAgent } from "./ai/agents/supportAgent"
import { SUPPORT_AGENT_PROMPT } from "./ai/constants"
import { generateChannelReply, replyToChannelVoiceNote } from "../lib/chatReply"
import {
  detectOrderUpdateLanguage,
  languageOfCode,
  type OrderUpdateLanguage,
} from "../lib/orderUpdates"
import { widgetGreeting } from "../lib/widgetGreeting"
import { checkRateLimit } from "../lib/rateLimits"
import { carryBroadcastIntoThread } from "../lib/broadcastContext"
import { carryChannelVisit, telegramVisitor } from "../lib/channelHooks"
import {
  VOICE_NOTE_PLACEHOLDER,
  downloadTelegramAudio,
  saveCustomerVoiceNote,
} from "../lib/voiceNotes"
import { splitReplyPhotos } from "../lib/shop"

type TelegramIntegration = {
  _id: any
  organizationId: string
  botToken: string
  botId?: number
  botUsername?: string
  webhookSecret: string
  isEnabled: boolean
}

type TelegramUser = {
  id?: number
  first_name?: string
  last_name?: string
  username?: string
  language_code?: string
}

/** A voice note, or an audio file sent as one. */
type TelegramAudio = {
  file_id?: string
  duration?: number
  mime_type?: string
  file_size?: number
}

type TelegramMessage = {
  message_id?: number
  text?: string
  voice?: TelegramAudio
  audio?: TelegramAudio
  chat?: {
    id?: number | string
    type?: string
    title?: string
  }
  from?: TelegramUser
}

type TelegramUpdate = {
  update_id?: number
  message?: TelegramMessage
  edited_message?: TelegramMessage
}

type TelegramSendMessageResponse = {
  ok: boolean
  description?: string
  result?: {
    message_id?: number
  }
}

const createWebhookSecret = () =>
  `tg_${crypto.randomUUID().replaceAll("-", "")}${crypto
    .randomUUID()
    .replaceAll("-", "")}`

const getDisplayName = (from?: TelegramUser) => {
  const fullName = [from?.first_name, from?.last_name].filter(Boolean).join(" ")
  return fullName || from?.username || "Telegram contact"
}

const getSyntheticEmail = (chatId: string) =>
  `telegram-${chatId}@telegram.local`

/** `TELEGRAM_API_URL` is for a Bot API server of our own, or a test one. */
export const telegramApiUrl = (botToken: string, method: string) =>
  `${process.env.TELEGRAM_API_URL?.trim() || "https://api.telegram.org"}/bot${botToken}/${method}`

/** One Bot API call, answered in Telegram's own words when it is refused. */
export const callTelegram = async <T = unknown>(
  botToken: string,
  method: string,
  body?: Record<string, unknown>
): Promise<{ ok: true; result: T } | { ok: false; description: string }> => {
  try {
    const response = await fetch(telegramApiUrl(botToken, method), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body ?? {}),
    })
    const answer = (await response.json()) as {
      ok?: boolean
      description?: string
      result?: T
    }

    return response.ok && answer.ok
      ? { ok: true, result: answer.result as T }
      : {
          ok: false,
          description: (answer.description || response.statusText).slice(0, 200),
        }
  } catch {
    return { ok: false, description: "Telegram could not be reached" }
  }
}

const createTelegramSessionMetadata = ({
  userId,
  username,
  languageCode,
}: {
  userId?: string
  username?: string
  languageCode?: string
}) => ({
  platform: "Telegram",
  vendor: "Telegram",
  telegramUserId: userId,
  telegramUsername: username,
  telegramLanguageCode: languageCode,
})

const escapeTelegramHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

const formatInlineTelegramHtml = (value: string) => {
  const escaped = escapeTelegramHtml(value)

  return escaped
    .replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>")
    .replace(/__([^_\n]+)__/g, "<b>$1</b>")
    .replace(/`([^`\n]+)`/g, "<code>$1</code>")
}

const toTelegramHtml = (value: string) =>
  value
    .split("\n")
    .map((line) => {
      const bulletMatch = line.match(/^(\s*)[-*]\s+(.+)$/)

      if (bulletMatch) {
        return `${escapeTelegramHtml(bulletMatch[1] || "")}• ${formatInlineTelegramHtml(bulletMatch[2] || "")}`
      }

      return formatInlineTelegramHtml(line)
    })
    .join("\n")

const OPEN_SHOP = {
  uz: "Do'konni ochish",
  ru: "Открыть магазин",
  en: "Open the shop",
} as const

/** A button under a message that opens the shop without leaving Telegram. */
export const shopKeyboard = (
  url: string,
  language: OrderUpdateLanguage | null
) => ({
  inline_keyboard: [
    [{ text: OPEN_SHOP[language ?? "uz"], web_app: { url } }],
  ],
})

const PRICE = /\d\s?(?:so['‘’ʻ`]?m|сум|сўм)(?!\p{L})/iu
/** Mid-order the customer has to answer, not go and look at something else. */
const ORDERING =
  /tasdiqla|qabul qilindi|manzil|telefon|тасдиқла|қабул қилинди|манзил|подтвер|оформля|принят|адрес|телефон|confirm|shall i|accepted|address|phone/iu

/** The assistant has just shown something with a photo or a price. */
export const isProductReply = (reply: { photos: string[]; text: string }) =>
  (reply.photos.length > 0 || PRICE.test(reply.text)) &&
  !ORDERING.test(reply.text)

const sendTelegramMessage = async ({
  botToken,
  chatId,
  text,
  parseMode = "HTML",
  keyboard,
}: {
  botToken: string
  chatId: string
  text: string
  parseMode?: "HTML" | null
  keyboard?: ReturnType<typeof shopKeyboard>
}) => {
  const payload = {
    chat_id: chatId,
    text: parseMode === "HTML" ? toTelegramHtml(text) : text,
    parse_mode: parseMode ?? undefined,
    disable_web_page_preview: true,
    // Left out of the second try, in case the button is what was refused.
    ...(keyboard && parseMode ? { reply_markup: keyboard } : {}),
  }
  const response = await fetch(telegramApiUrl(botToken, "sendMessage"), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  })
  const body = (await response.json()) as TelegramSendMessageResponse

  if (!response.ok || !body.ok) {
    if (parseMode === "HTML") {
      return await sendTelegramMessage({
        botToken,
        chatId,
        text,
        parseMode: null,
      })
    }

    throw new ConvexError({
      code: "BAD_REQUEST",
      message: `Telegram sendMessage failed: ${body.description || response.statusText}`,
    })
  }

  return body.result
}
/**
 * The Bot API method and form field that deliver a file of this type the way
 * the recipient expects: audio as a voice note, a GIF as an animation, and any
 * other image as a photo.
 */
const telegramFileMethodFor = (mediaType: string) => {
  if (mediaType.startsWith("audio/")) {
    return { method: "sendVoice", field: "voice" } as const
  }

  if (mediaType === "image/gif") {
    return { method: "sendAnimation", field: "animation" } as const
  }

  return { method: "sendPhoto", field: "photo" } as const
}

const sendTelegramFile = async ({
  botToken,
  chatId,
  file,
  filename,
  mediaType,
  durationSeconds,
}: {
  botToken: string
  chatId: string
  file: Blob
  filename: string
  mediaType: string
  durationSeconds?: number
}) => {
  const { method, field } = telegramFileMethodFor(mediaType)
  const form = new FormData()

  form.append("chat_id", chatId)
  form.append(field, new Blob([file], { type: mediaType }), filename)

  if (method === "sendVoice" && durationSeconds) {
    form.append("duration", String(Math.round(durationSeconds)))
  }

  const response = await fetch(telegramApiUrl(botToken, method), {
    method: "POST",
    body: form,
  })
  const body = (await response.json()) as TelegramSendMessageResponse

  if (!response.ok || !body.ok) {
    throw new ConvexError({
      code: "BAD_REQUEST",
      message: `Telegram ${method} failed: ${body.description || response.statusText}`,
    })
  }

  return body.result
}

/** A product photo in a reply. Losing one must not lose the answer with it. */
const sendTelegramPhoto = async ({
  botToken,
  chatId,
  photo,
}: {
  botToken: string
  chatId: string
  photo: string
}) => {
  try {
    const response = await fetch(telegramApiUrl(botToken, "sendPhoto"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, photo }),
    })

    if (!response.ok) {
      console.error("Telegram product photo failed", response.status)
    }
  } catch (error) {
    console.error("Telegram product photo failed", error)
  }
}

export const upsertIntegration = internalMutation({
  args: {
    organizationId: v.string(),
    actorId: v.optional(v.string()),
    botToken: v.string(),
    botId: v.number(),
    botUsername: v.optional(v.string()),
    botFirstName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now()
    const existing = await ctx.db
      .query("telegramIntegrations")
      .withIndex("by_organization_id", (q) =>
        q.eq("organizationId", args.organizationId)
      )
      .unique()

    if (existing) {
      await ctx.db.patch(existing._id, {
        botToken: args.botToken,
        botId: args.botId,
        botUsername: args.botUsername,
        botFirstName: args.botFirstName,
        isEnabled: true,
        status: "needs_webhook_url",
        setupError: undefined,
        updatedAt: now,
      })

      return {
        integrationId: existing._id,
        webhookSecret: existing.webhookSecret,
      }
    }

    const webhookSecret = createWebhookSecret()
    const integrationId = await ctx.db.insert("telegramIntegrations", {
      organizationId: args.organizationId,
      botToken: args.botToken,
      botId: args.botId,
      botUsername: args.botUsername,
      botFirstName: args.botFirstName,
      webhookSecret,
      isEnabled: true,
      status: "needs_webhook_url",
      createdBy: args.actorId,
      createdAt: now,
      updatedAt: now,
    })

    return { integrationId, webhookSecret }
  },
})

export const markIntegrationSetup = internalMutation({
  args: {
    integrationId: v.id("telegramIntegrations"),
    organizationId: v.string(),
    status: v.union(
      v.literal("connected"),
      v.literal("needs_webhook_url"),
      v.literal("error")
    ),
    webhookUrl: v.optional(v.string()),
    setupError: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const integration = await ctx.db.get(args.integrationId)

    if (!integration || integration.organizationId !== args.organizationId) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Telegram integration not found",
      })
    }

    await ctx.db.patch(args.integrationId, {
      status: args.status,
      webhookUrl: args.webhookUrl,
      setupError: args.setupError,
      isEnabled: args.status !== "error",
      updatedAt: Date.now(),
    })
  },
})

export const removeIntegration = internalMutation({
  args: {
    integrationId: v.id("telegramIntegrations"),
    organizationId: v.string(),
  },
  handler: async (ctx, args) => {
    const integration = await ctx.db.get(args.integrationId)

    if (!integration || integration.organizationId !== args.organizationId) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Telegram integration not found",
      })
    }

    await ctx.db.delete(args.integrationId)
  },
})

export const getIntegrationByOrganizationId = internalQuery({
  args: {
    organizationId: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("telegramIntegrations")
      .withIndex("by_organization_id", (q) =>
        q.eq("organizationId", args.organizationId)
      )
      .unique()
  },
})

export const getIntegrationById = internalQuery({
  args: {
    integrationId: v.id("telegramIntegrations"),
  },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.integrationId)
  },
})

export const receiveWebhook = internalMutation({
  args: {
    webhookSecret: v.string(),
    headerSecret: v.optional(v.string()),
    update: v.any(),
  },
  handler: async (ctx, args) => {
    const integration = await ctx.db
      .query("telegramIntegrations")
      .withIndex("by_webhook_secret", (q) =>
        q.eq("webhookSecret", args.webhookSecret)
      )
      .unique()

    if (!integration || !integration.isEnabled) {
      return { queued: false, reason: "integration_not_found" }
    }

    if (args.headerSecret && args.headerSecret !== integration.webhookSecret) {
      return { queued: false, reason: "invalid_secret" }
    }

    await ctx.db.patch(integration._id, {
      lastWebhookAt: Date.now(),
      updatedAt: Date.now(),
    })

    // A tapped button, not a message: the rating question and reviews have them.
    if (args.update?.callback_query) {
      await ctx.scheduler.runAfter(
        0,
        String(args.update.callback_query.data).startsWith("star:")
          ? internal.system.reviews.handleTelegramTap
          : (internal as any).system.ratings.handleTelegramTap,
        { integrationId: integration._id, tap: args.update.callback_query }
      )

      return { queued: true }
    }

    await ctx.scheduler.runAfter(
      0,
      (internal as any).system.telegram.handleIncomingUpdate,
      {
        integrationId: integration._id,
        update: args.update,
      }
    )

    return { queued: true }
  },
})

export const getOrCreateTelegramConversation = internalMutation({
  args: {
    integrationId: v.id("telegramIntegrations"),
    chatId: v.string(),
    userId: v.optional(v.string()),
    username: v.optional(v.string()),
    languageCode: v.optional(v.string()),
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const integration = await ctx.db.get(args.integrationId)

    if (!integration || !integration.isEnabled) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Telegram integration not found",
      })
    }

    const now = Date.now()
    let telegramContact = await ctx.db
      .query("telegramContacts")
      .withIndex("by_integration_id_and_chat_id", (q) =>
        q.eq("integrationId", args.integrationId).eq("chatId", args.chatId)
      )
      .unique()

    let contactSessionId = telegramContact?.contactSessionId

    if (!telegramContact) {
      contactSessionId = await ctx.db.insert("contactSessions", {
        organizationId: integration.organizationId,
        name: getDisplayName({
          first_name: args.firstName,
          last_name: args.lastName,
          username: args.username,
        }),
        email: getSyntheticEmail(args.chatId),
        expiresAt: now + SESSION_DURATION_MS,
        metadata: createTelegramSessionMetadata({
          userId: args.userId,
          username: args.username,
          languageCode: args.languageCode,
        }),
      })

      const telegramContactId = await ctx.db.insert("telegramContacts", {
        organizationId: integration.organizationId,
        integrationId: args.integrationId,
        chatId: args.chatId,
        userId: args.userId,
        username: args.username,
        firstName: args.firstName,
        lastName: args.lastName,
        contactSessionId,
        lastMessageAt: now,
        createdAt: now,
        updatedAt: now,
      })

      telegramContact = await ctx.db.get(telegramContactId)
    } else {
      await ctx.db.patch(telegramContact._id, {
        userId: args.userId ?? telegramContact.userId,
        username: args.username ?? telegramContact.username,
        firstName: args.firstName ?? telegramContact.firstName,
        lastName: args.lastName ?? telegramContact.lastName,
        lastMessageAt: now,
        updatedAt: now,
      })

      const contactSession = await ctx.db.get(telegramContact.contactSessionId)

      if (contactSession) {
        await ctx.db.patch(contactSession._id, {
          metadata: {
            ...contactSession.metadata,
            ...createTelegramSessionMetadata({
              userId: args.userId ?? telegramContact.userId,
              username: args.username ?? telegramContact.username,
              languageCode:
                args.languageCode ??
                contactSession.metadata?.telegramLanguageCode,
            }),
          },
        })
      }
    }

    if (!telegramContact || !contactSessionId) {
      throw new ConvexError({
        code: "BAD_REQUEST",
        message: "Unable to create Telegram contact",
      })
    }

    const activeConversation = telegramContact.activeConversationId
      ? await ctx.db.get(telegramContact.activeConversationId)
      : null

    if (activeConversation && activeConversation.status !== "resolved") {
      return {
        integration,
        contactSessionId,
        conversationId: activeConversation._id,
        threadId: activeConversation.threadId,
        status: activeConversation.status,
      }
    }

    const { threadId } = await supportAgent.createThread(ctx, {
      userId: integration.organizationId,
      title: `Telegram ${args.chatId}`,
    })

    const conversationId = await ctx.db.insert("conversations", {
      contactSessionId,
      status: "unresolved",
      organizationId: integration.organizationId,
      threadId,
      assignedToId: null,
      assignedToName: null,
      assignedAt: null,
      contactLastReadAt: now,
      lastCustomerMessageAt: null,
      lastOperatorMessageAt: null,
      unreadForContactCount: 0,
      unreadForOperatorCount: 0,
    })

    await carryBroadcastIntoThread(ctx, { contactSessionId, threadId })
    await carryChannelVisit(ctx, {
      organizationId: integration.organizationId,
      visitor: telegramVisitor(args.integrationId, args.chatId),
      threadId,
    })

    await ctx.db.patch(telegramContact._id, {
      activeConversationId: conversationId,
      updatedAt: now,
    })

    await ctx.runMutation(
      (internal as any).system.integrationWebhooks.dispatchEvent,
      {
        organizationId: integration.organizationId,
        eventType: "conversation.created",
        payload: {
          conversationId,
          threadId,
          contactSessionId,
          status: "unresolved",
          source: "telegram",
          telegramChatId: args.chatId,
          telegramUsername: args.username,
        },
      }
    )

    return {
      integration,
      contactSessionId,
      conversationId,
      threadId,
      status: "unresolved",
    }
  },
})

export const getTelegramContactByConversationId = internalQuery({
  args: {
    conversationId: v.id("conversations"),
  },
  handler: async (ctx, args) => {
    const conversation = await ctx.db.get(args.conversationId)

    if (!conversation) {
      return null
    }

    return await ctx.db
      .query("telegramContacts")
      .withIndex("by_contact_session_id", (q) =>
        q.eq("contactSessionId", conversation.contactSessionId)
      )
      .filter((q) => q.eq(q.field("activeConversationId"), args.conversationId))
      .unique()
  },
})

export const handleIncomingUpdate: any = internalAction({
  args: {
    integrationId: v.id("telegramIntegrations"),
    update: v.any(),
  },
  handler: async (ctx, args) => {
    const update = args.update as TelegramUpdate

    // An answer to "a few words about it?" belongs to the review.
    if (
      args.update.message?.reply_to_message &&
      (await ctx.runAction(internal.system.reviews.takeTelegramWords, {
        integrationId: args.integrationId,
        message: args.update.message,
      }))
    ) {
      return { handled: true }
    }

    const message = update.message ?? update.edited_message
    const text = message?.text?.trim()
    // An edited voice note is not a new message, so only fresh ones count.
    const voiceNote = text
      ? undefined
      : (update.message?.voice ?? update.message?.audio)
    const chatId = message?.chat?.id

    if (chatId === undefined || (!text && !voiceNote?.file_id)) {
      return { handled: false }
    }

    const integrationForUpdate = (await ctx.runQuery(
      (internal as any).system.telegram.getIntegrationById,
      {
        integrationId: args.integrationId,
      }
    )) as TelegramIntegration | null

    if (!integrationForUpdate?.isEnabled) {
      return { handled: false, reason: "integration_disabled" }
    }

    const chatIdString = String(chatId)
    /** Null while the shop is not switched on here; groups refuse the button. */
    const shopButton = async (language: OrderUpdateLanguage | null) => {
      const url: string | null =
        message?.chat?.type === "private"
          ? await ctx.runQuery(
              internal.system.shopCheckout.getTelegramShopUrl,
              { organizationId: integrationForUpdate.organizationId }
            )
          : null

      return url ? shopKeyboard(url, language) : undefined
    }

    // The button under a post in the shop's channel: straight to the product.
    if (text?.startsWith("/start p_")) {
      const card = await ctx.runMutation(
        internal.system.channelPosts.openInChat,
        {
          organizationId: integrationForUpdate.organizationId,
          integrationId: args.integrationId,
          chatId: chatIdString,
          start: text.slice("/start ".length).trim(),
          languageCode: message?.from?.language_code,
        }
      )

      if (card) {
        if (card.photo) {
          await sendTelegramPhoto({
            botToken: integrationForUpdate.botToken,
            chatId: chatIdString,
            photo: card.photo,
          })
        }

        await sendTelegramMessage({
          botToken: integrationForUpdate.botToken,
          chatId: chatIdString,
          text: card.text,
        })

        return { handled: true }
      }
    }

    if (text?.startsWith("/start")) {
      const widgetSettings = await ctx.runQuery(
        internal.system.widgetSettings.getByOrganizationId,
        {
          organizationId: integrationForUpdate.organizationId,
        }
      )
      const greetMessage = widgetGreeting(
        widgetSettings?.greetMessage,
        languageOfCode(message?.from?.language_code) ?? undefined
      )

      await sendTelegramMessage({
        botToken: integrationForUpdate.botToken,
        chatId: chatIdString,
        text: greetMessage,
        keyboard: await shopButton(
          languageOfCode(message?.from?.language_code) ??
            detectOrderUpdateLanguage([greetMessage])
        ),
      })

      return { handled: true }
    }

    const from = message?.from

    if (
      integrationForUpdate.botId !== undefined &&
      from?.id === integrationForUpdate.botId
    ) {
      return { handled: false, reason: "bot_message" }
    }
    const chatLimit = await checkRateLimit(ctx, "telegramMessageByChat", {
      key: `${integrationForUpdate.organizationId}:${chatIdString}`,
    })
    const orgLimit = await checkRateLimit(ctx, "telegramMessageByOrg", {
      key: integrationForUpdate.organizationId,
    })

    if (!chatLimit.ok || !orgLimit.ok) {
      return { handled: false, reason: "rate_limited" }
    }

    const { integration, contactSessionId, conversationId, threadId, status } =
      (await ctx.runMutation(
        (internal as any).system.telegram.getOrCreateTelegramConversation,
        {
          integrationId: args.integrationId,
          chatId: chatIdString,
          userId: from?.id === undefined ? undefined : String(from.id),
          username: from?.username,
          languageCode: from?.language_code,
          firstName: from?.first_name,
          lastName: from?.last_name,
        }
      )) as {
        integration: TelegramIntegration
        contactSessionId: any
        conversationId: any
        threadId: string
        status: "unresolved" | "escalated" | "resolved"
      }

    const now = Date.now()
    const subscription = await ctx.runQuery(
      internal.system.subscriptions.getByOrganizationId,
      {
        organizationId: integration.organizationId,
      }
    )
    const widgetSettings = await ctx.runQuery(
      internal.system.widgetSettings.getByOrganizationId,
      {
        organizationId: integration.organizationId,
      }
    )
    const systemPrompt =
      widgetSettings?.systemPrompt?.trim() || SUPPORT_AGENT_PROMPT
    const enabledToolIds = widgetSettings?.enabledToolIds

    let replyText: string | null = null
    let customerText = text ?? ""

    if (voiceNote?.file_id) {
      const audio = await downloadTelegramAudio({
        botToken: integration.botToken,
        fileId: voiceNote.file_id,
        mediaType: voiceNote.mime_type,
        durationSeconds: voiceNote.duration,
      })
      const { messageId, transcript } = await saveCustomerVoiceNote(ctx, {
        organizationId: integration.organizationId,
        conversationId,
        threadId,
        contactSessionId,
        audio,
        transcribe: subscription?.status === "active",
      })

      customerText = transcript ?? VOICE_NOTE_PLACEHOLDER

      if (status === "unresolved" && subscription?.status === "active") {
        replyText = await replyToChannelVoiceNote(ctx, {
          organizationId: integration.organizationId,
          threadId,
          promptMessageId: messageId,
          transcript,
          systemPrompt,
          conversationStatus: status,
          enabledToolIds,
          greetMessage: widgetSettings?.greetMessage,
        })
      } else if (status === "unresolved") {
        replyText =
          "Rahmat, xabaringiz qabul qilindi. Operator tez orada javob beradi."
      }
    } else if (status === "unresolved" && subscription?.status === "active") {
      replyText =
        (await generateChannelReply(ctx, {
          organizationId: integration.organizationId,
          threadId,
          text: customerText,
          systemPrompt,
          conversationStatus: status,
          enabledToolIds,
        })) || replyText
    } else {
      await saveMessage(ctx, components.agent, {
        threadId,
        prompt: customerText,
      })

      if (status === "unresolved") {
        replyText =
          "Rahmat, xabaringiz qabul qilindi. Operator tez orada javob beradi."
      }
    }

    await ctx.runMutation(internal.system.conversations.touchCustomerMessage, {
      conversationId,
      timestamp: now,
    })

    await ctx.runMutation(
      (internal as any).system.integrationWebhooks.dispatchEvent,
      {
        organizationId: integration.organizationId,
        eventType: "message.received",
        payload: {
          conversationId,
          threadId,
          contactSessionId,
          prompt: customerText,
          source: "telegram",
          telegramChatId: chatIdString,
          telegramUsername: from?.username,
        },
      }
    )

    await ctx.scheduler.runAfter(
      0,
      (internal as any).system.intelligence.analyzeChatConversation,
      {
        conversationId,
      }
    )

    if (replyText) {
      const reply = splitReplyPhotos(replyText)

      for (const photo of reply.photos) {
        await sendTelegramPhoto({
          botToken: integration.botToken,
          chatId: chatIdString,
          photo,
        })
      }

      if (reply.text) {
        await sendTelegramMessage({
          botToken: integration.botToken,
          chatId: chatIdString,
          text: reply.text,
          keyboard: isProductReply(reply)
            ? await shopButton(
                detectOrderUpdateLanguage([reply.text, customerText])
              )
            : undefined,
        })
      }
    }

    return { handled: true }
  },
})

export const sendConversationMessage: any = internalAction({
  args: {
    conversationId: v.id("conversations"),
    text: v.string(),
    /** Files the operator sent with the message: images and voice notes. */
    attachmentIds: v.optional(v.array(v.id("chatAttachments"))),
  },
  handler: async (ctx, args) => {
    const telegramContact = await ctx.runQuery(
      (internal as any).system.telegram.getTelegramContactByConversationId,
      {
        conversationId: args.conversationId,
      }
    )

    if (!telegramContact) {
      return { sent: false, reason: "not_telegram_conversation" }
    }

    const integration = (await ctx.runQuery(
      (internal as any).system.telegram.getIntegrationById,
      {
        integrationId: telegramContact.integrationId,
      }
    )) as TelegramIntegration | null

    if (!integration?.isEnabled) {
      return { sent: false, reason: "integration_disabled" }
    }

    // A voice note or picture on its own is a whole message, and Telegram
    // rejects an empty text send.
    if (args.text.trim()) {
      await sendTelegramMessage({
        botToken: integration.botToken,
        chatId: telegramContact.chatId,
        text: args.text,
      })
    }

    const attachments = args.attachmentIds?.length
      ? await ctx.runQuery(internal.system.chatAttachments.getForDelivery, {
          conversationId: args.conversationId,
          attachmentIds: args.attachmentIds,
        })
      : []

    for (const attachment of attachments) {
      const file = await ctx.storage.get(attachment.storageId)

      if (!file) {
        continue
      }

      await sendTelegramFile({
        botToken: integration.botToken,
        chatId: telegramContact.chatId,
        file,
        filename: attachment.filename,
        mediaType: attachment.mediaType,
        durationSeconds: attachment.durationSeconds,
      })
    }

    return { sent: true }
  },
})

export const getContactById = internalQuery({
  args: { telegramContactId: v.id("telegramContacts") },
  handler: async (ctx, args) => await ctx.db.get(args.telegramContactId),
})

/**
 * Writes to a Telegram contact outside any conversation — a broadcast. A bot
 * may message anyone who has started it, which is everyone in this table.
 */
export const sendToContact: any = internalAction({
  args: {
    telegramContactId: v.id("telegramContacts"),
    text: v.string(),
  },
  handler: async (ctx, args): Promise<{ sent: boolean; error?: string }> => {
    const contact = await ctx.runQuery(
      (internal as any).system.telegram.getContactById,
      { telegramContactId: args.telegramContactId }
    )
    const integration = contact
      ? ((await ctx.runQuery(
          (internal as any).system.telegram.getIntegrationById,
          { integrationId: contact.integrationId }
        )) as TelegramIntegration | null)
      : null

    if (!contact || !integration?.isEnabled) {
      return { sent: false, error: "Telegram is not connected" }
    }

    try {
      await sendTelegramMessage({
        botToken: integration.botToken,
        chatId: contact.chatId,
        text: args.text,
      })

      return { sent: true }
    } catch (error) {
      return {
        sent: false,
        error: error instanceof Error ? error.message : "Send failed",
      }
    }
  },
})
