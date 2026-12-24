import { v } from "convex/values"
import type { Doc } from "../_generated/dataModel"
import { query, type QueryCtx } from "../_generated/server"
import { isAnonymousContactSession } from "../lib/contactSessionIdentity"
import {
  belongsToOrganization,
  requireOrganizationIdentity,
} from "../lib/organizationIdentity"
import { findRating } from "../lib/ratings"

const DAY_MS = 24 * 60 * 60 * 1000

/** Read newest first and capped, so a busy business stays cheap to report on. */
const SCAN_LIMIT = 2000
const LIST_LENGTH = 6
const BAD_LIST_LENGTH = 12
const BAD_COUNT_LIMIT = 100

/** Under this many answers a percentage says more than anybody knows. */
const MIN_ANSWERS_FOR_SHARE = 10

const ratingsBetween = async (
  ctx: QueryCtx,
  organizationId: string,
  from: number,
  to: number
) =>
  await ctx.db
    .query("conversationRatings")
    .withIndex("by_organization_id_and_created_at", (q) =>
      q
        .eq("organizationId", organizationId)
        .gte("createdAt", from)
        .lt("createdAt", to)
    )
    .order("desc")
    .take(SCAN_LIMIT)

const summarize = (ratings: Doc<"conversationRatings">[]) => {
  const counts = { good: 0, okay: 0, bad: 0 }

  for (const rating of ratings) {
    counts[rating.score] += 1
  }

  return {
    total: ratings.length,
    ...counts,
    /** Share of good answers in percent; null when there are too few. */
    goodShare:
      ratings.length >= MIN_ANSWERS_FOR_SHARE
        ? Math.round((counts.good / ratings.length) * 100)
        : null,
  }
}

/** The answers somebody can open, with the customer's name on them. */
const withCustomer = async (
  ctx: QueryCtx,
  ratings: Doc<"conversationRatings">[]
) => {
  const rows = await Promise.all(
    ratings.map(async (rating) => {
      const conversation = await ctx.db.get(rating.conversationId)
      const session = conversation
        ? await ctx.db.get(conversation.contactSessionId)
        : null

      // The inbox does not open a chat whose customer never gave a name.
      if (!session || isAnonymousContactSession(session)) {
        return null
      }

      return {
        _id: rating._id,
        conversationId: rating.conversationId,
        customerName: session.name,
        score: rating.score,
        comment: rating.comment ?? null,
        answeredBy: rating.answeredBy,
        createdAt: rating.createdAt,
      }
    })
  )

  return rows.filter((row) => row !== null)
}

export const getReport = query({
  args: { windowDays: v.number() },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const windowDays = Math.max(
      1,
      Math.min(Math.round(args.windowDays) || 30, 365)
    )
    const now = Date.now()
    const cutoff = now - windowDays * DAY_MS
    const [current, previous] = await Promise.all([
      ratingsBetween(ctx, orgId, cutoff, Number.MAX_SAFE_INTEGER),
      ratingsBetween(ctx, orgId, cutoff - windowDays * DAY_MS, cutoff),
    ])

    return {
      windowDays,
      all: summarize(current),
      previous: summarize(previous),
      assistant: summarize(
        current.filter((rating) => rating.answeredBy === "assistant")
      ),
      team: summarize(current.filter((rating) => rating.answeredBy === "team")),
      comments: await withCustomer(
        ctx,
        current.filter((rating) => rating.comment).slice(0, LIST_LENGTH)
      ),
      bad: await withCustomer(
        ctx,
        current
          .filter((rating) => rating.score === "bad")
          .slice(0, BAD_LIST_LENGTH)
      ),
    }
  },
})

/** Chats rated badly in the last 7 days, for the one line on Home. */
export const getBadThisWeek = query({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const bad = await ctx.db
      .query("conversationRatings")
      .withIndex("by_organization_id_and_score_and_created_at", (q) =>
        q
          .eq("organizationId", orgId)
          .eq("score", "bad")
          .gte("createdAt", Date.now() - 7 * DAY_MS)
      )
      .order("desc")
      .take(BAD_COUNT_LIMIT)

    return { count: bad.length }
  },
})

/** The customer's answer about this conversation, for its side panel. */
export const getForConversation = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const conversation = belongsToOrganization(
      await ctx.db.get(args.conversationId),
      orgId
    )
    const rating = conversation ? await findRating(ctx, conversation) : null

    return rating
      ? {
          score: rating.score,
          comment: rating.comment ?? null,
          answeredBy: rating.answeredBy,
          createdAt: rating.createdAt,
        }
      : null
  },
})
