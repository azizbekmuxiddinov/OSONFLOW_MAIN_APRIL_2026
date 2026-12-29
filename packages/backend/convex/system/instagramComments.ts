import { v } from "convex/values"
import { internal } from "../_generated/api"
import type { Doc } from "../_generated/dataModel"
import {
  internalAction,
  internalMutation,
  internalQuery,
  type MutationCtx,
} from "../_generated/server"
import {
  directMessage,
  fitDirect,
  pickRule,
  speechOfComment,
} from "../lib/commentRules"
import {
  NO_ANSWER,
  fetchPost,
  fetchPostPicture,
  sendPrivateReply,
  sendPublicReply,
  subscribeInstagramAccountWebhooks,
} from "../lib/instagramApi"
import { rateLimiter } from "../lib/rateLimits"
import { priceNow } from "../lib/sale"
import { getShopSettings } from "../lib/shopStore"

/**
 * Answers a comment under a shop's Instagram post in the person's Direct.
 *
 * `begin` decides everything in one transaction and writes the comment down
 * before anything leaves; `send` makes the one request Instagram allows for it;
 * `settle` records how it went. No model is asked: the words are the owner's,
 * or the product's own name, price and sizes.
 */

const DAY_MS = 24 * 60 * 60 * 1000
const LOST_AFTER_MS = 2 * 60 * 1000
/** Past this many in a day, somebody is only playing with the shop. */
const MAX_PER_PERSON_A_DAY = 20

const commentValidator = v.object({
  id: v.string(),
  text: v.string(),
  senderId: v.string(),
  username: v.optional(v.string()),
  mediaId: v.optional(v.string()),
  parentId: v.optional(v.string()),
})

const isOwnComment = (
  integration: Doc<"instagramIntegrations">,
  comment: { senderId: string; username?: string }
) =>
  comment.senderId === integration.instagramUserId ||
  (Boolean(integration.username) &&
    comment.username?.toLowerCase() === integration.username?.toLowerCase())

const productOf = async (ctx: MutationCtx, rule: Doc<"commentRules">) => {
  const product = rule.productId ? await ctx.db.get(rule.productId) : null

  return product?.organizationId === rule.organizationId
    ? priceNow(product)
    : null
}

export const begin = internalMutation({
  args: {
    integrationId: v.id("instagramIntegrations"),
    comment: commentValidator,
    /** Set on the second run of a comment that had to wait its turn. */
    hasTurn: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { comment } = args
    const integration = await ctx.db.get(args.integrationId)

    // A reply to a comment is people talking to each other.
    if (
      !integration?.isEnabled ||
      comment.parentId ||
      isOwnComment(integration, comment)
    ) {
      return
    }

    const { organizationId } = integration
    const seen = await ctx.db
      .query("commentReplies")
      .withIndex("by_organization_id_and_comment_id", (q) =>
        q.eq("organizationId", organizationId).eq("commentId", comment.id)
      )
      .first()

    // Instagram repeats its news until it hears back.
    if (seen) {
      return
    }

    const rules = (
      await ctx.db
        .query("commentRules")
        .withIndex("by_organization_id_and_enabled", (q) =>
          q.eq("organizationId", organizationId).eq("isEnabled", true)
        )
        .collect()
    ).map((rule) => ({ ...rule, mediaId: rule.post?.mediaId }))
    const rule = pickRule(rules, comment)

    if (!rule) {
      return
    }

    const now = Date.now()
    const today = await ctx.db
      .query("commentReplies")
      .withIndex("by_organization_id_and_sender_id_and_created_at", (q) =>
        q
          .eq("organizationId", organizationId)
          .eq("senderId", comment.senderId)
          .gt("createdAt", now - DAY_MS)
      )
      .take(MAX_PER_PERSON_A_DAY)

    if (today.length >= MAX_PER_PERSON_A_DAY) {
      return
    }

    const [product, settings, widget] = await Promise.all([
      productOf(ctx, rule),
      getShopSettings(ctx, organizationId),
      ctx.db
        .query("widgetSettings")
        .withIndex("by_organization_id", (q) =>
          q.eq("organizationId", organizationId)
        )
        .first(),
    ])
    const written = directMessage({
      product,
      message: rule.message,
      speech: speechOfComment(comment.text, [
        rule.post?.caption ?? "",
        widget?.greetMessage ?? "",
      ]),
      takesOrders: settings.takesOrders,
    })
    const text = written ? fitDirect(written) : undefined
    const wasAnswered = today.some(
      (reply) =>
        (reply.status === "sending" ||
          reply.status === "sent" ||
          reply.reason === "unsure") &&
        // The same words twice in a day are noise, whichever post they are for.
        (reply.mediaId === comment.mediaId || reply.text === text)
    )
    const row = {
      organizationId,
      integrationId: integration._id,
      ruleId: rule._id,
      commentId: comment.id,
      mediaId: comment.mediaId,
      senderId: comment.senderId,
      recipientId: comment.senderId,
      username: comment.username,
      commentText: comment.text.slice(0, 300),
      caption: product?.isActive
        ? undefined
        : rule.post?.caption?.slice(0, 200),
      createdAt: now,
      updatedAt: now,
    }

    if (wasAnswered || !text) {
      await ctx.db.insert("commentReplies", {
        ...row,
        status: "skipped",
        reason: wasAnswered ? "already_today" : "product_gone",
      })
      return
    }

    if (!args.hasTurn) {
      const turn = await rateLimiter.limit(ctx, "commentReplyByAccount", {
        key: integration._id,
        reserve: true,
      })

      if (!turn.ok) {
        await ctx.db.insert("commentReplies", {
          ...row,
          status: "skipped",
          reason: "too_many",
        })
        return
      }

      if (turn.retryAfter) {
        // Decided again when its turn comes, so the price is still today's.
        await ctx.scheduler.runAfter(
          turn.retryAfter,
          internal.system.instagramComments.begin,
          { integrationId: integration._id, comment, hasTurn: true }
        )
        return
      }
    }

    const replyId = await ctx.db.insert("commentReplies", {
      ...row,
      status: "sending",
      text,
    })

    await ctx.scheduler.runAfter(0, internal.system.instagramComments.send, {
      replyId,
    })
    await ctx.scheduler.runAfter(
      LOST_AFTER_MS,
      internal.system.instagramComments.settle,
      { replyId, sent: false, reason: "unsure" }
    )
  },
})

export const getToSend = internalQuery({
  args: { replyId: v.id("commentReplies") },
  handler: async (ctx, args) => {
    const reply = await ctx.db.get(args.replyId)

    if (reply?.status !== "sending" || !reply.text) {
      return null
    }

    return {
      reply: { ...reply, text: reply.text },
      rule: await ctx.db.get(reply.ruleId),
      integration: await ctx.db.get(reply.integrationId),
    }
  },
})

const reasonOf = (code?: number) => {
  switch (code) {
    case NO_ANSWER:
      return "unsure" as const
    case 190:
      return "reconnect" as const
    case 3:
    case 10:
    case 200:
      return "no_permission" as const
    case 4:
    case 17:
    case 32:
    case 613:
      return "too_many" as const
    default:
      return "refused" as const
  }
}

export const send = internalAction({
  args: { replyId: v.id("commentReplies") },
  handler: async (ctx, args): Promise<void> => {
    const found = await ctx.runQuery(
      internal.system.instagramComments.getToSend,
      args
    )

    if (!found) {
      return
    }

    const { reply, rule, integration } = found

    if (!integration?.isEnabled) {
      await ctx.runMutation(internal.system.instagramComments.settle, {
        ...args,
        sent: false,
        reason: "reconnect",
      })
      return
    }

    const { accessToken, instagramUserId } = integration
    const result = await sendPrivateReply({
      accessToken,
      instagramUserId,
      commentId: reply.commentId,
      text: reply.text,
    })

    await ctx.runMutation(
      internal.system.instagramComments.settle,
      "error" in result
        ? {
            ...args,
            sent: false,
            reason: reasonOf(result.error.code),
            error: result.error.message.slice(0, 300),
          }
        : { ...args, sent: true, recipientId: result.body.recipient_id }
    )

    // "We wrote to you in Direct" is only said once it is true.
    if ("error" in result) {
      return
    }

    const publicReply = rule?.publicReply
      ? await sendPublicReply({
          accessToken,
          commentId: reply.commentId,
          text: rule.publicReply,
        })
      : null
    const post =
      !reply.caption && !rule?.productId && reply.mediaId
        ? await fetchPost({ accessToken, mediaId: reply.mediaId })
        : null

    if (publicReply || post?.caption) {
      await ctx.runMutation(internal.system.instagramComments.addDetails, {
        ...args,
        publicReplyStatus: publicReply
          ? "error" in publicReply
            ? "failed"
            : "sent"
          : undefined,
        caption: post?.caption?.slice(0, 200),
      })
    }
  },
})

export const settle = internalMutation({
  args: {
    replyId: v.id("commentReplies"),
    sent: v.boolean(),
    recipientId: v.optional(v.string()),
    reason: v.optional(
      v.union(
        v.literal("too_many"),
        v.literal("reconnect"),
        v.literal("no_permission"),
        v.literal("refused"),
        v.literal("unsure")
      )
    ),
    error: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const reply = await ctx.db.get(args.replyId)

    if (reply?.status !== "sending") {
      return
    }

    await ctx.db.patch(reply._id, {
      status: args.sent ? "sent" : "failed",
      recipientId: args.recipientId ?? reply.recipientId,
      reason: args.sent ? undefined : args.reason,
      error: args.error,
      updatedAt: Date.now(),
    })

    const rule = args.sent ? await ctx.db.get(reply.ruleId) : null

    if (rule) {
      await ctx.db.patch(rule._id, { answeredCount: rule.answeredCount + 1 })
    }
  },
})

export const addDetails = internalMutation({
  args: {
    replyId: v.id("commentReplies"),
    publicReplyStatus: v.optional(
      v.union(v.literal("sent"), v.literal("failed"))
    ),
    caption: v.optional(v.string()),
  },
  handler: async (ctx, { replyId, ...details }) => {
    if (await ctx.db.get(replyId)) {
      await ctx.db.patch(replyId, details)
    }
  },
})

/* ── whether comments reach us ──────────────────────────────────────────── */

export const noteSubscription = internalMutation({
  args: {
    organizationId: v.string(),
    isSubscribed: v.boolean(),
    error: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query("commentDelivery")
      .withIndex("by_organization_id", (q) =>
        q.eq("organizationId", args.organizationId)
      )
      .unique()
    const fields = {
      isSubscribed: args.isSubscribed,
      error: args.error?.slice(0, 300),
      checkedAt: Date.now(),
    }

    if (row) {
      await ctx.db.patch(row._id, fields)
    } else {
      await ctx.db.insert("commentDelivery", {
        organizationId: args.organizationId,
        ...fields,
      })
    }
  },
})

/** Asks Instagram to tell us about comments too. Messages keep working either way. */
export const subscribe = internalAction({
  args: { organizationId: v.string() },
  handler: async (ctx, args): Promise<{ isSubscribed: boolean }> => {
    const integration: Doc<"instagramIntegrations"> | null = await ctx.runQuery(
      internal.system.instagram.getIntegrationByOrganizationId,
      args
    )

    if (!integration?.isEnabled) {
      return { isSubscribed: false }
    }

    const result = await subscribeInstagramAccountWebhooks(
      integration.accessToken
    ).catch((error: unknown) => ({
      hasComments: false,
      commentsError: error instanceof Error ? error.message : "No answer",
    }))

    await ctx.runMutation(internal.system.instagramComments.noteSubscription, {
      ...args,
      isSubscribed: result.hasComments,
      error: result.commentsError,
    })

    return { isSubscribed: result.hasComments }
  },
})

/* ── the picture of a post ──────────────────────────────────────────────── */

export const getRuleWithToken = internalQuery({
  args: { ruleId: v.id("commentRules") },
  handler: async (ctx, args) => {
    const rule = await ctx.db.get(args.ruleId)
    const integration = rule
      ? await ctx.db
          .query("instagramIntegrations")
          .withIndex("by_organization_id", (q) =>
            q.eq("organizationId", rule.organizationId)
          )
          .unique()
      : null

    return rule?.post && !rule.post.imageStorageId && integration
      ? { mediaId: rule.post.mediaId, accessToken: integration.accessToken }
      : null
  },
})

export const keepPostPicture = internalAction({
  args: { ruleId: v.id("commentRules") },
  handler: async (ctx, args): Promise<void> => {
    const found = await ctx.runQuery(
      internal.system.instagramComments.getRuleWithToken,
      args
    )
    const post = found && (await fetchPost(found))
    const picture = post?.imageUrl && (await fetchPostPicture(post.imageUrl))

    if (!found || !picture) {
      return
    }

    await ctx.runMutation(internal.system.instagramComments.savePostPicture, {
      ...args,
      mediaId: found.mediaId,
      storageId: await ctx.storage.store(picture),
    })
  },
})

export const savePostPicture = internalMutation({
  args: {
    ruleId: v.id("commentRules"),
    mediaId: v.string(),
    storageId: v.id("_storage"),
  },
  handler: async (ctx, args) => {
    const rule = await ctx.db.get(args.ruleId)

    // Deleted, or moved to another post, while the picture was on its way.
    if (rule?.post?.mediaId !== args.mediaId || rule.post.imageStorageId) {
      await ctx.storage.delete(args.storageId)
      return
    }

    await ctx.db.insert("storageObjects", {
      storageId: args.storageId,
      organizationId: rule.organizationId,
      purpose: "comment_post",
      createdAt: Date.now(),
    })
    await ctx.db.patch(rule._id, {
      post: { ...rule.post, imageStorageId: args.storageId },
    })
  },
})
