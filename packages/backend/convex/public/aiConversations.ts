import { ConvexError, v } from "convex/values"
import { mutation, MutationCtx, query, QueryCtx } from "../_generated/server"
import { internal } from "../_generated/api"
import { Id } from "../_generated/dataModel"
import { noteCustomerWrote } from "../lib/customerStore"
import { enforceRateLimit } from "../lib/rateLimits"
import {
  ensureLinkedConversation,
  openVoiceConversation,
} from "../lib/voiceConversations"

const providerValidator = v.union(
  v.literal("openai_realtime"),
  v.literal("gemini_live")
)

const roleValidator = v.union(v.literal("user"), v.literal("assistant"))

const getValidatedContactSession = async (
  ctx: MutationCtx | QueryCtx,
  {
    contactSessionId,
    organizationId,
  }: {
    contactSessionId: Id<"contactSessions">
    organizationId: string
  }
) => {
  const contactSession = await ctx.db.get(contactSessionId)

  if (!contactSession || contactSession.expiresAt < Date.now()) {
    throw new ConvexError({
      code: "UNAUTHORIZED",
      message: "Invalid session",
    })
  }

  if (contactSession.organizationId !== organizationId) {
    throw new ConvexError({
      code: "UNAUTHORIZED",
      message: "Invalid organization",
    })
  }

  return contactSession
}

export const getLatestTranscript = query({
  args: {
    organizationId: v.string(),
    contactSessionId: v.id("contactSessions"),
    provider: providerValidator,
  },
  handler: async (ctx, args) => {
    await getValidatedContactSession(ctx, {
      contactSessionId: args.contactSessionId,
      organizationId: args.organizationId,
    })

    const conversations = await ctx.db
      .query("aiVoiceConversations")
      .withIndex("by_contact_session_id", (q) =>
        q.eq("contactSessionId", args.contactSessionId)
      )
      .collect()

    const conversation = conversations
      .filter(
        (candidate) =>
          candidate.organizationId === args.organizationId &&
          candidate.provider === args.provider
      )
      .sort((a, b) => b.lastActivityAt - a.lastActivityAt)[0]

    if (!conversation) {
      return []
    }

    const messages = await ctx.db
      .query("aiVoiceConversationMessages")
      .withIndex("by_conversation_id", (q) =>
        q.eq("conversationId", conversation._id)
      )
      .collect()

    return messages.map((message) => ({
      role: message.role,
      text: message.text,
      createdAt: message._creationTime,
    }))
  },
})

const getValidatedConversation = async (
  ctx: MutationCtx,
  {
    conversationId,
    contactSessionId,
  }: {
    conversationId: Id<"aiVoiceConversations">
    contactSessionId: Id<"contactSessions">
  }
) => {
  const conversation = await ctx.db.get(conversationId)

  if (!conversation) {
    throw new ConvexError({
      code: "NOT_FOUND",
      message: "AI conversation not found",
    })
  }

  await getValidatedContactSession(ctx, {
    contactSessionId,
    organizationId: conversation.organizationId,
  })

  if (conversation.contactSessionId !== contactSessionId) {
    throw new ConvexError({
      code: "UNAUTHORIZED",
      message: "Invalid session",
    })
  }

  return conversation
}

export const create = mutation({
  args: {
    organizationId: v.string(),
    contactSessionId: v.id("contactSessions"),
    provider: providerValidator,
  },
  handler: async (ctx, args) => {
    await getValidatedContactSession(ctx, {
      contactSessionId: args.contactSessionId,
      organizationId: args.organizationId,
    })

    await enforceRateLimit(ctx, "voiceTokenBySession", {
      key: `${args.organizationId}:${args.contactSessionId}:conversation`,
      message: "Too many voice conversations started. Please wait a moment.",
    })

    await ctx.runMutation(internal.system.contactSessions.refresh, {
      contactSessionId: args.contactSessionId,
    })

    return await openVoiceConversation(ctx, args)
  },
})

export const appendMessage = mutation({
  args: {
    conversationId: v.id("aiVoiceConversations"),
    contactSessionId: v.id("contactSessions"),
    role: roleValidator,
    text: v.string(),
  },
  handler: async (ctx, args) => {
    const text = args.text.trim()

    if (!text) {
      throw new ConvexError({
        code: "BAD_REQUEST",
        message: "Message text is required",
      })
    }

    const conversation = await getValidatedConversation(ctx, {
      conversationId: args.conversationId,
      contactSessionId: args.contactSessionId,
    })

    if (args.role === "user") {
      await enforceRateLimit(ctx, "voiceTranscriptBySession", {
        key: `${conversation.organizationId}:${args.contactSessionId}`,
        message:
          "Voice messages are arriving too quickly. Please wait a moment.",
      })
    }

    await ctx.runMutation(internal.system.contactSessions.refresh, {
      contactSessionId: args.contactSessionId,
    })

    const now = Date.now()

    const messageId = await ctx.db.insert("aiVoiceConversationMessages", {
      conversationId: args.conversationId,
      role: args.role,
      text,
    })

    await ctx.db.patch(args.conversationId, {
      lastActivityAt: now,
      endedAt: undefined,
      lastMessagePreview: text.slice(0, 240),
      lastMessageRole: args.role,
      unreadForOperatorCount:
        args.role === "user"
          ? (conversation.unreadForOperatorCount ?? 0) + 1
          : (conversation.unreadForOperatorCount ?? 0),
    })

    if (args.role === "user") {
      await noteCustomerWrote(ctx, conversation, now)
    }

    await ctx.scheduler.runAfter(
      0,
      (internal as any).system.intelligence.analyzeVoiceConversation,
      {
        conversationId: args.conversationId,
      }
    )

    return messageId
  },
})

export const escalateToHuman = mutation({
  args: {
    conversationId: v.id("aiVoiceConversations"),
    contactSessionId: v.id("contactSessions"),
  },
  handler: async (ctx, args) => {
    const conversation = await getValidatedConversation(ctx, args)

    await ctx.runMutation(internal.system.contactSessions.refresh, {
      contactSessionId: args.contactSessionId,
    })

    const now = Date.now()
    const previousVoiceStatus = conversation.status ?? "unresolved"
    const linkedConversation = await ensureLinkedConversation(
      ctx,
      conversation,
      { status: "escalated" }
    )

    if (
      !linkedConversation.wasCreated &&
      linkedConversation.previousStatus === "unresolved"
    ) {
      await ctx.db.patch(linkedConversation.conversationId, {
        status: "escalated",
      })
    }

    await ctx.db.patch(args.conversationId, {
      status: "escalated",
      linkedConversationId: linkedConversation.conversationId,
      lastActivityAt: now,
      endedAt: conversation.endedAt ?? now,
      escalatedAt: conversation.escalatedAt ?? now,
      lastMessagePreview:
        conversation.lastMessagePreview ??
        "Escalated to a human operator from realtime voice.",
    })

    if (
      linkedConversation.wasCreated ||
      linkedConversation.previousStatus === "unresolved"
    ) {
      await ctx.runMutation(
        (internal as any).system.integrationWebhooks.dispatchEvent,
        {
          organizationId: conversation.organizationId,
          eventType: "conversation.status_changed",
          payload: {
            conversationId: linkedConversation.conversationId,
            threadId: linkedConversation.threadId,
            previousStatus: linkedConversation.previousStatus,
            status: "escalated",
            source: "ai_voice",
          },
        }
      )
    }

    await ctx.scheduler.runAfter(
      0,
      (internal as any).system.intelligence.analyzeVoiceConversation,
      {
        conversationId: args.conversationId,
      }
    )

    return {
      conversationId: linkedConversation.conversationId,
      previousStatus: previousVoiceStatus,
      status: "escalated" as const,
    }
  },
})

export const resolve = mutation({
  args: {
    conversationId: v.id("aiVoiceConversations"),
    contactSessionId: v.id("contactSessions"),
  },
  handler: async (ctx, args) => {
    const conversation = await getValidatedConversation(ctx, args)

    await ctx.runMutation(internal.system.contactSessions.refresh, {
      contactSessionId: args.contactSessionId,
    })

    const now = Date.now()
    const previousStatus = conversation.status ?? "unresolved"

    await ctx.db.patch(args.conversationId, {
      status: "resolved",
      lastActivityAt: now,
      endedAt: conversation.endedAt ?? now,
      resolvedAt: conversation.resolvedAt ?? now,
      resolutionSource: "voice_ai",
      lastMessagePreview:
        conversation.lastMessagePreview ?? "Conversation resolved.",
    })

    await ctx.scheduler.runAfter(
      0,
      (internal as any).system.intelligence.analyzeVoiceConversation,
      {
        conversationId: args.conversationId,
      }
    )

    return {
      previousStatus,
      status: "resolved" as const,
    }
  },
})

export const finish = mutation({
  args: {
    conversationId: v.id("aiVoiceConversations"),
    contactSessionId: v.id("contactSessions"),
  },
  handler: async (ctx, args) => {
    const conversation = await getValidatedConversation(ctx, {
      conversationId: args.conversationId,
      contactSessionId: args.contactSessionId,
    })

    const now = Date.now()

    await ctx.db.patch(args.conversationId, {
      lastActivityAt: now,
      endedAt: conversation.endedAt ?? now,
    })

    await ctx.scheduler.runAfter(
      0,
      (internal as any).system.intelligence.analyzeVoiceConversation,
      {
        conversationId: args.conversationId,
      }
    )
  },
})
