import { v } from "convex/values"
import { internal } from "../_generated/api"
import type { Doc } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { supportAgent } from "../system/ai/agents/supportAgent"
import { resolveWidgetSettings } from "../system/widgetSettings"
import { withAgentMessageText } from "./agentMessageText"
import { getContactChannel } from "./conversationChannel"
import {
  pickCustomerLanguage,
  type CustomerLanguage,
  type RatingScore,
} from "./ratingText"

export const ratingScoreValidator = v.union(
  v.literal("bad"),
  v.literal("okay"),
  v.literal("good")
)

export const RATING_COMMENT_MAX_LENGTH = 500

/** How long a customer may change their mind after answering. */
export const RATING_CHANGE_WINDOW_MS = 10 * 60 * 1000

/**
 * Telegram is asked a little after the chat closes: the assistant closes it
 * before writing its goodbye, and a team member may reopen it right away.
 */
const TELEGRAM_ASK_DELAY_MS = 60 * 1000

/** Closing an old chat while tidying the inbox must not message anybody. */
export const TELEGRAM_ASK_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000

export const findRating = async (
  ctx: QueryCtx | MutationCtx,
  conversation: Doc<"conversations">
) =>
  await ctx.db
    .query("conversationRatings")
    .withIndex("by_conversation_id", (q) =>
      q.eq("conversationId", conversation._id)
    )
    .first()

/**
 * Whether this conversation is one a customer is asked about at all: it is
 * finished, they wrote in it, no workflow ran it, and the business asks.
 */
export const isRatable = async (
  ctx: QueryCtx | MutationCtx,
  conversation: Doc<"conversations">
) => {
  if (
    conversation.status !== "resolved" ||
    conversation.source === "workflow" ||
    !conversation.lastCustomerMessageAt
  ) {
    return false
  }

  const settings = await resolveWidgetSettings(ctx, {
    organizationId: conversation.organizationId,
    agentId: conversation.agentId,
  })

  return settings?.appearance?.ratingsEnabled !== false
}

/**
 * The customer wrote again after rating, so the chat was reopened and has now
 * ended a second time. The old answer was about something else.
 */
export const isRatingOutdated = (
  rating: Doc<"conversationRatings">,
  conversation: Doc<"conversations">
) => (conversation.lastCustomerMessageAt ?? 0) > rating.createdAt

/** Plain text, whatever was typed: no control characters, a sane length. */
export const cleanRatingComment = (comment: string) =>
  Array.from(
    comment
      .replace(
        /[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,
        " "
      )
      .replace(/\n{3,}/g, "\n\n")
      .trim()
  )
    .slice(0, RATING_COMMENT_MAX_LENGTH)
    .join("")
    .trim()

/**
 * The one place a rating is written. A conversation has one row: answering
 * again changes it for a few minutes, and replaces it once the chat has been
 * reopened and closed again.
 */
export const saveRating = async (
  ctx: MutationCtx,
  conversation: Doc<"conversations">,
  { score, comment }: { score: RatingScore; comment?: string }
): Promise<"saved" | "too_late" | "not_ratable"> => {
  if (!(await isRatable(ctx, conversation))) {
    return "not_ratable"
  }

  const now = Date.now()
  const existing = await findRating(ctx, conversation)
  const cleaned =
    comment === undefined ? undefined : cleanRatingComment(comment)
  const answeredBy: "assistant" | "team" = conversation.firstHumanResponseAt
    ? "team"
    : "assistant"

  if (!existing) {
    await ctx.db.insert("conversationRatings", {
      organizationId: conversation.organizationId,
      conversationId: conversation._id,
      contactSessionId: conversation.contactSessionId,
      score,
      comment: cleaned || undefined,
      answeredBy,
      channel: getContactChannel(
        await ctx.db.get(conversation.contactSessionId)
      ),
      createdAt: now,
    })

    return "saved"
  }

  if (isRatingOutdated(existing, conversation)) {
    await ctx.db.patch(existing._id, {
      score,
      comment: cleaned || undefined,
      answeredBy,
      createdAt: now,
    })

    return "saved"
  }

  if (now > existing.createdAt + RATING_CHANGE_WINDOW_MS) {
    return "too_late"
  }

  await ctx.db.patch(existing._id, {
    score,
    // Tapping another face keeps the words already sent with the first one.
    comment: cleaned === undefined ? existing.comment : cleaned || undefined,
  })

  return "saved"
}

/** The language to ask in, read from the end of the conversation itself. */
export const getRatingLanguage = async (
  ctx: QueryCtx | MutationCtx,
  conversation: Doc<"conversations">
): Promise<CustomerLanguage> => {
  const [messages, session] = await Promise.all([
    supportAgent.listMessages(ctx, {
      threadId: conversation.threadId,
      excludeToolMessages: true,
      paginationOpts: { numItems: 20, cursor: null },
    }),
    ctx.db.get(conversation.contactSessionId),
  ])
  const textOf = (role: "user" | "assistant") =>
    messages.page
      .filter((message) => message.message?.role === role)
      .map((message) => withAgentMessageText(message).text)
      .join("\n")

  return pickCustomerLanguage({
    customerText: textOf("user"),
    replyText: textOf("assistant"),
    deviceLanguage:
      session?.metadata?.telegramLanguageCode ?? session?.metadata?.language,
  })
}

/**
 * Called whenever a conversation closes. The website asks inside its own chat
 * window; only a Telegram customer has to be written to.
 */
export const scheduleRatingRequest = async (
  ctx: MutationCtx,
  conversation: Doc<"conversations">
) => {
  if (conversation.source === "workflow" || conversation.ratingAskedAt) {
    return
  }

  const contact = await ctx.db
    .query("telegramContacts")
    .withIndex("by_contact_session_id", (q) =>
      q.eq("contactSessionId", conversation.contactSessionId)
    )
    .first()

  if (contact?.activeConversationId !== conversation._id) {
    return
  }

  await ctx.scheduler.runAfter(
    TELEGRAM_ASK_DELAY_MS,
    (internal as any).system.ratings.askOnTelegram,
    { conversationId: conversation._id }
  )
}
