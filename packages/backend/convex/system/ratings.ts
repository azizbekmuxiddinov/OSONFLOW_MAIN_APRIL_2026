import { v } from "convex/values"
import { internal } from "../_generated/api"
import type { Id } from "../_generated/dataModel"
import { internalAction, internalMutation } from "../_generated/server"
import {
  TELEGRAM_ASK_MAX_AGE_MS,
  findRating,
  getRatingLanguage,
  isRatable,
  ratingScoreValidator,
  saveRating,
} from "../lib/ratings"
import {
  RATING_TEXT,
  type CustomerLanguage,
  type RatingScore,
} from "../lib/ratingText"
import { checkRateLimit } from "../lib/rateLimits"
import { reviewAskedAt } from "../lib/reviewAsked"
import { callTeamBot } from "../lib/teamTelegram"

/**
 * Asking a Telegram customer how it went: one message with three buttons, sent
 * by the business's own bot, answered through its existing webhook.
 */

const DAY_MS = 24 * 60 * 60 * 1000
const SCORES: RatingScore[] = ["bad", "okay", "good"]

const ratingButtons = (
  language: CustomerLanguage,
  conversationId: Id<"conversations">,
  chosen?: RatingScore
) => ({
  inline_keyboard: [
    SCORES.map((score) => ({
      text: `${score === chosen ? "✓ " : ""}${RATING_TEXT[language][score]}`,
      callback_data: `rate:${conversationId}:${score}`,
    })),
  ],
})

type TelegramAsk = {
  integrationId: Id<"telegramIntegrations">
  botToken: string
  chatId: string
  language: CustomerLanguage
  /** Set while the bot's webhook does not deliver button taps yet. */
  webhook: { url: string; secret: string } | null
}

/**
 * Decides whether to ask, and marks the conversation as asked in the same
 * step, so that no retry, reopening or double close can ask a second time.
 */
export const claimTelegramRequest = internalMutation({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args): Promise<TelegramAsk | null> => {
    const conversation = await ctx.db.get(args.conversationId)

    if (
      !conversation ||
      conversation.ratingAskedAt ||
      (conversation.lastCustomerMessageAt ?? 0) <
        Date.now() - TELEGRAM_ASK_MAX_AGE_MS ||
      !(await isRatable(ctx, conversation)) ||
      (await findRating(ctx, conversation))
    ) {
      return null
    }

    const contact = await ctx.db
      .query("telegramContacts")
      .withIndex("by_contact_session_id", (q) =>
        q.eq("contactSessionId", conversation.contactSessionId)
      )
      .first()

    // They have already started another chat; do not interrupt it.
    if (!contact || contact.activeConversationId !== conversation._id) {
      return null
    }

    const integration = await ctx.db.get(contact.integrationId)

    if (
      !integration?.isEnabled ||
      (!integration.acceptsTaps && !integration.webhookUrl)
    ) {
      return null
    }

    // They were asked about an order today; one question a day is enough.
    if (await reviewAskedAt(ctx, conversation, Date.now() - DAY_MS)) {
      return null
    }

    await ctx.db.patch(conversation._id, { ratingAskedAt: Date.now() })

    return {
      integrationId: integration._id,
      botToken: integration.botToken,
      chatId: contact.chatId,
      language: await getRatingLanguage(ctx, conversation),
      webhook: integration.acceptsTaps
        ? null
        : { url: integration.webhookUrl!, secret: integration.webhookSecret },
    }
  },
})

export const markAcceptsTaps = internalMutation({
  args: { integrationId: v.id("telegramIntegrations") },
  handler: async (ctx, args) => {
    if (await ctx.db.get(args.integrationId)) {
      await ctx.db.patch(args.integrationId, { acceptsTaps: true })
    }
  },
})

export const askOnTelegram = internalAction({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args): Promise<{ asked: boolean }> => {
    const ask: TelegramAsk | null = await ctx.runMutation(
      (internal as any).system.ratings.claimTelegramRequest,
      args
    )

    if (!ask) {
      return { asked: false }
    }

    // Bots connected before ratings existed only told Telegram to deliver
    // messages. Without this their buttons would do nothing when tapped.
    if (ask.webhook) {
      const updated = await callTeamBot(ask.botToken, "setWebhook", {
        url: ask.webhook.url,
        secret_token: ask.webhook.secret,
        allowed_updates: ["message", "edited_message", "callback_query"],
      })

      if (!updated.ok) {
        console.warn("Telegram did not accept button taps", updated.description)
        return { asked: false }
      }

      await ctx.runMutation((internal as any).system.ratings.markAcceptsTaps, {
        integrationId: ask.integrationId,
      })
    }

    const sent = await callTeamBot(ask.botToken, "sendMessage", {
      chat_id: ask.chatId,
      text: RATING_TEXT[ask.language].question,
      disable_notification: true,
      reply_markup: ratingButtons(ask.language, args.conversationId),
    })

    if (!sent.ok) {
      console.warn("Telegram rating request failed", sent.description)
    }

    return { asked: sent.ok }
  },
})

type TelegramTap = {
  id?: string
  data?: string
  message?: { message_id?: number; chat?: { id?: number | string } }
}

/** Saves a tap, if the button belongs to a conversation held in that chat. */
export const recordTelegramTap = internalMutation({
  args: {
    integrationId: v.id("telegramIntegrations"),
    chatId: v.string(),
    conversationId: v.string(),
    score: ratingScoreValidator,
  },
  handler: async (ctx, args) => {
    const conversationId = ctx.db.normalizeId(
      "conversations",
      args.conversationId
    )
    const conversation = conversationId
      ? await ctx.db.get(conversationId)
      : null
    const contact = await ctx.db
      .query("telegramContacts")
      .withIndex("by_integration_id_and_chat_id", (q) =>
        q.eq("integrationId", args.integrationId).eq("chatId", args.chatId)
      )
      .unique()

    if (
      !conversation ||
      !contact ||
      conversation.contactSessionId !== contact.contactSessionId ||
      conversation.organizationId !== contact.organizationId
    ) {
      return null
    }

    const limit = await checkRateLimit(ctx, "conversationRatingBySession", {
      key: `${conversation.organizationId}:${contact.contactSessionId}`,
    })

    if (!limit.ok) {
      return null
    }

    const outcome =
      conversation.status === "resolved"
        ? await saveRating(ctx, conversation, { score: args.score })
        : ("still_open" as const)

    return {
      outcome,
      conversationId: conversation._id,
      language: await getRatingLanguage(ctx, conversation),
    }
  },
})

/** Anybody can send a webhook a tap that is not ours; those do nothing. */
const parseTap = (data?: string) => {
  const match = data?.match(/^rate:([a-z0-9]{1,64}):(bad|okay|good)$/)

  return match
    ? { conversationId: match[1]!, score: match[2] as RatingScore }
    : null
}

export const handleTelegramTap = internalAction({
  args: { integrationId: v.id("telegramIntegrations"), tap: v.any() },
  handler: async (ctx, args) => {
    const tap = args.tap as TelegramTap
    const chosen = parseTap(tap.data)
    const chatId = tap.message?.chat?.id
    const integration = await ctx.runQuery(
      (internal as any).system.telegram.getIntegrationById,
      { integrationId: args.integrationId }
    )

    if (!integration?.isEnabled || !tap.id) {
      return
    }

    const result: {
      outcome: "saved" | "too_late" | "not_ratable" | "still_open"
      conversationId: Id<"conversations">
      language: CustomerLanguage
    } | null =
      chosen && chatId !== undefined
        ? await ctx.runMutation(
            (internal as any).system.ratings.recordTelegramTap,
            {
              integrationId: args.integrationId,
              chatId: String(chatId),
              ...chosen,
            }
          )
        : null
    const text = result ? RATING_TEXT[result.language] : null
    const thanks = chosen?.score === "bad" ? text?.thanksBad : text?.thanks

    // Always answered, or the button keeps spinning on the customer's screen.
    await callTeamBot(integration.botToken, "answerCallbackQuery", {
      callback_query_id: tap.id,
      ...(text && result?.outcome === "too_late" ? { text: text.tooLate } : {}),
      ...(text && result?.outcome === "still_open"
        ? { text: text.stillOpen }
        : {}),
    })

    if (!result || !chosen || result.outcome !== "saved") {
      return
    }

    await callTeamBot(integration.botToken, "editMessageText", {
      chat_id: chatId,
      message_id: tap.message?.message_id,
      text: thanks,
      reply_markup: ratingButtons(
        result.language,
        result.conversationId,
        chosen.score
      ),
    })
  },
})
