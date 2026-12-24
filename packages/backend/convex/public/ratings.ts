import { ConvexError, v } from "convex/values"
import { mutation, query } from "../_generated/server"
import { enforceRateLimit } from "../lib/rateLimits"
import {
  RATING_CHANGE_WINDOW_MS,
  RATING_COMMENT_MAX_LENGTH,
  findRating,
  getRatingLanguage,
  isRatable,
  isRatingOutdated,
  ratingScoreValidator,
  saveRating,
} from "../lib/ratings"
import { RATING_TEXT } from "../lib/ratingText"
import { requireContactSessionConversation } from "../lib/widgetAuth"

const visitorArgs = {
  conversationId: v.id("conversations"),
  contactSessionId: v.id("contactSessions"),
}

/** What the chat window shows under a finished chat, or null for nothing. */
export const getForConversation = query({
  args: visitorArgs,
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.contactSessionId)
    const conversation = await ctx.db.get(args.conversationId)

    // Nothing to show rather than an error: a session can run out while the
    // chat window is still open, and that must not take the chat down with it.
    if (
      !session ||
      session.expiresAt < Date.now() ||
      !conversation ||
      conversation.contactSessionId !== session._id ||
      conversation.organizationId !== session.organizationId ||
      !(await isRatable(ctx, conversation))
    ) {
      return null
    }

    const rating = await findRating(ctx, conversation)
    const current =
      rating && !isRatingOutdated(rating, conversation) ? rating : null
    const language = await getRatingLanguage(ctx, conversation)

    return {
      language,
      text: RATING_TEXT[language],
      commentMaxLength: RATING_COMMENT_MAX_LENGTH,
      answer: current
        ? {
            score: current.score,
            comment: current.comment ?? null,
            changeUntil: current.createdAt + RATING_CHANGE_WINDOW_MS,
          }
        : null,
    }
  },
})

export const rate = mutation({
  args: {
    ...visitorArgs,
    score: ratingScoreValidator,
    comment: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { conversation, contactSession } =
      await requireContactSessionConversation(ctx, args)

    await enforceRateLimit(ctx, "conversationRatingBySession", {
      key: `${conversation.organizationId}:${contactSession._id}`,
    })

    const outcome = await saveRating(ctx, conversation, args)

    if (outcome === "too_late") {
      throw new ConvexError({
        code: "TOO_LATE",
        message: "This answer can no longer be changed.",
      })
    }

    if (outcome === "not_ratable") {
      throw new ConvexError({
        code: "BAD_REQUEST",
        message: "This conversation cannot be rated.",
      })
    }
  },
})
