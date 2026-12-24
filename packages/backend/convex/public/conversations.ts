import { mutation, type MutationCtx } from "../_generated/server"
import { ConvexError, v } from "convex/values"
import { query } from "../_generated/server"
import { supportAgent } from "../system/ai/agents/supportAgent"
import { MessageDoc, saveMessage } from "@convex-dev/agent"
import { components, internal } from "../_generated/api"
import type { Id } from "../_generated/dataModel"
import { paginationOptsValidator } from "convex/server"
import {
  widgetGreeting,
  type WidgetGreetingLanguage,
} from "../lib/widgetGreeting"
import { enforceRateLimit } from "../lib/rateLimits"
import { getLatestTextAgentMessage } from "../lib/agentMessageText"
import { requireContactSessionConversation } from "../lib/widgetAuth"

const contactSessionMetadataValidator = v.optional(
  v.object({
    userAgent: v.optional(v.string()),
    language: v.optional(v.string()),
    languages: v.optional(v.string()),
    platform: v.optional(v.string()),
    vendor: v.optional(v.string()),
    telegramUserId: v.optional(v.string()),
    telegramUsername: v.optional(v.string()),
    telegramLanguageCode: v.optional(v.string()),
    instagramUserId: v.optional(v.string()),
    instagramUsername: v.optional(v.string()),
    instagramAccountId: v.optional(v.string()),
    whatsappPhoneNumber: v.optional(v.string()),
    whatsappProfileName: v.optional(v.string()),
    whatsappPhoneNumberId: v.optional(v.string()),
    whatsappBusinessAccountId: v.optional(v.string()),
    screenResolution: v.optional(v.string()),
    viewportSize: v.optional(v.string()),
    timezone: v.optional(v.string()),
    timezoneOffset: v.optional(v.number()),
    cookieEnabled: v.optional(v.boolean()),
    referrer: v.optional(v.string()),
    currentUrl: v.optional(v.string()),
    source: v.optional(v.string()),
    visitorId: v.optional(v.string()),
  })
)

export const getMany = query({
  args: {
    contactSessionId: v.id("contactSessions"),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const contactSession = await ctx.db.get(args.contactSessionId)

    if (!contactSession || contactSession.expiresAt < Date.now()) {
      throw new ConvexError({
        code: "UNAUTHORIZED",
        message: "Invalid session",
      })
    }

    const conversations = await ctx.db
      .query("conversations")
      .withIndex("by_contact_session_id", (q) =>
        q.eq("contactSessionId", args.contactSessionId)
      )
      .order("desc")
      .paginate(args.paginationOpts)

    const conversationsWithLastMessage = await Promise.all(
      conversations.page.map(async (conversation) => {
        let lastMessage: MessageDoc | null = null

        const messages = await supportAgent.listMessages(ctx, {
          threadId: conversation.threadId,
          excludeToolMessages: true,
          paginationOpts: { numItems: 20, cursor: null },
        })

        lastMessage = getLatestTextAgentMessage(messages.page)

        return {
          _id: conversation._id,
          _creationTime: conversation._creationTime,
          status: conversation.status,
          organizationId: conversation.organizationId,
          threadId: conversation.threadId,
          contactLastReadAt: conversation.contactLastReadAt ?? null,
          operatorLastReadAt: conversation.operatorLastReadAt ?? null,
          lastCustomerMessageAt: conversation.lastCustomerMessageAt ?? null,
          lastOperatorMessageAt: conversation.lastOperatorMessageAt ?? null,
          unreadForContactCount: conversation.unreadForContactCount ?? 0,
          unreadForOperatorCount: conversation.unreadForOperatorCount ?? 0,
          lastMessage,
        }
      })
    )

    return {
      ...conversations,
      page: conversationsWithLastMessage,
    }
  },
})

export const getOne = query({
  args: {
    conversationId: v.id("conversations"),
    contactSessionId: v.id("contactSessions"),
  },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.contactSessionId)

    if (!session || session.expiresAt < Date.now()) {
      return null
    }

    const conversation = await ctx.db.get(args.conversationId)

    if (!conversation) {
      return null
    }
    if (
      conversation.contactSessionId !== session._id ||
      conversation.organizationId !== session.organizationId
    ) {
      throw new ConvexError({
        code: "UNAUTHORIZED",
        message: "Incorrect session",
      })
    }

    return {
      _id: conversation._id,
      status: conversation.status,
      threadId: conversation.threadId,
      contactLastReadAt: conversation.contactLastReadAt ?? null,
      operatorLastReadAt: conversation.operatorLastReadAt ?? null,
      lastCustomerMessageAt: conversation.lastCustomerMessageAt ?? null,
      lastOperatorMessageAt: conversation.lastOperatorMessageAt ?? null,
      unreadForContactCount: conversation.unreadForContactCount ?? 0,
      unreadForOperatorCount: conversation.unreadForOperatorCount ?? 0,
    }
  },
})

export const getUnreadSummary = query({
  args: {
    contactSessionId: v.id("contactSessions"),
    // The conversation the visitor currently has open, excluded so that the
    // widget only chimes for threads they are not already reading.
    excludeConversationId: v.optional(v.id("conversations")),
  },
  returns: v.object({
    unreadConversationCount: v.number(),
    unreadMessageCount: v.number(),
  }),
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.contactSessionId)

    if (!session || session.expiresAt < Date.now()) {
      throw new ConvexError({
        code: "UNAUTHORIZED",
        message: "Invalid session",
      })
    }

    const conversations = await ctx.db
      .query("conversations")
      .withIndex("by_contact_session_id", (q) =>
        q.eq("contactSessionId", args.contactSessionId)
      )
      .collect()

    const unreadConversations = conversations.filter(
      (conversation) =>
        (conversation.unreadForContactCount ?? 0) > 0 &&
        conversation._id !== args.excludeConversationId
    )

    return {
      unreadConversationCount: unreadConversations.length,
      unreadMessageCount: unreadConversations.reduce(
        (total, conversation) =>
          total + (conversation.unreadForContactCount ?? 0),
        0
      ),
    }
  },
})

export const markAsRead = mutation({
  args: {
    conversationId: v.id("conversations"),
    contactSessionId: v.id("contactSessions"),
  },
  handler: async (ctx, args) => {
    await requireContactSessionConversation(ctx, {
      conversationId: args.conversationId,
      contactSessionId: args.contactSessionId,
    })

    await ctx.runMutation(internal.system.contactSessions.refresh, {
      contactSessionId: args.contactSessionId,
    })

    await ctx.runMutation(internal.system.conversations.markContactRead, {
      conversationId: args.conversationId,
    })
  },
})

/**
 * The widget's "Talk to a person" button. It goes through the same escalation
 * the assistant uses, so the team alert, webhooks and inbox status all match;
 * a conversation that is already with a teammate or finished is left alone.
 */
export const requestHuman = mutation({
  args: {
    conversationId: v.id("conversations"),
    contactSessionId: v.id("contactSessions"),
  },
  handler: async (ctx, args) => {
    const { conversation } = await requireContactSessionConversation(ctx, {
      conversationId: args.conversationId,
      contactSessionId: args.contactSessionId,
    })

    if (conversation.status !== "unresolved") {
      return { status: conversation.status }
    }

    await ctx.runMutation(internal.system.conversations.escalate, {
      threadId: conversation.threadId,
      source: "visitor",
    })

    return { status: "escalated" as const }
  },
})

type CreatedConversation = {
  conversationId: Id<"conversations">
  contactSessionId: Id<"contactSessions">
  threadId: string
  source: "workflow" | "widget"
}

/**
 * The contact's still-open conversation on the same surface, if there is one
 * a new chat should continue instead of starting over. Without this a visitor
 * who presses "Start chat" again lands in the operator inbox once per restart.
 *
 * A resolved or archived conversation is finished, so the next chat is a new
 * one. So is a conversation from a different assistant or surface, or a
 * workflow conversation whose flow has ended or that ran a workflow no longer
 * live — resuming it would drop the visitor into a dead flow.
 */
const findReusableConversation = async (
  ctx: MutationCtx,
  {
    contactSessionId,
    agentId,
    activeWorkflowId,
  }: {
    contactSessionId: Id<"contactSessions">
    agentId: string
    activeWorkflowId: Id<"workflows"> | null
  }
) => {
  const source = activeWorkflowId ? "workflow" : "widget"
  const recent = await ctx.db
    .query("conversations")
    .withIndex("by_contact_session_id", (q) =>
      q.eq("contactSessionId", contactSessionId)
    )
    .order("desc")
    .take(20)

  const candidate = recent.find(
    (conversation) =>
      conversation.status !== "resolved" &&
      !conversation.isArchived &&
      (conversation.agentId ?? "default") === agentId &&
      (conversation.source ?? "widget") === source
  )

  if (!candidate) return null
  if (!activeWorkflowId) return candidate
  if (candidate.workflowId !== activeWorkflowId) return null

  const workflowSession = await ctx.db
    .query("workflowSessions")
    .withIndex("by_conversation_id", (q) =>
      q.eq("conversationId", candidate._id)
    )
    .unique()

  return workflowSession && workflowSession.status !== "ended"
    ? candidate
    : null
}

/**
 * Opens a conversation for a contact. Called once the contact has a real
 * message to send — never merely because a chat window was opened.
 *
 * Shared by the widget and the developer API. The API is held to its own
 * configured limits rather than the widget's per-visitor one, and may leave
 * the greeting out of the transcript when its own interface shows none. The
 * widget passes `reuseOpenConversation` so a visitor keeps one open chat.
 */
export const createConversationForContact = async (
  ctx: MutationCtx,
  args: {
    organizationId: string
    agentId?: string
    contactSessionId: Id<"contactSessions">
    language?: WidgetGreetingLanguage
  },
  {
    enforceWidgetRateLimit,
    includeGreeting = true,
    reuseOpenConversation = false,
  }: {
    enforceWidgetRateLimit: boolean
    includeGreeting?: boolean
    reuseOpenConversation?: boolean
  }
): Promise<CreatedConversation> => {
  const activeWorkflow = await ctx.db
    .query("workflows")
    .withIndex("by_organization_id_and_active", (q) =>
      q.eq("organizationId", args.organizationId).eq("isActive", true)
    )
    .first()
  const hasActiveWorkflow = Boolean(activeWorkflow?.publishedDefinition)
  const contactSessionId = args.contactSessionId

  const session = await ctx.db.get(contactSessionId)

  if (!session || session.expiresAt < Date.now()) {
    throw new ConvexError({
      code: "UNAUTHORIZED",
      message: "Invalid session",
    })
  }

  if (session.organizationId !== args.organizationId) {
    throw new ConvexError({
      code: "UNAUTHORIZED",
      message: "Invalid organization",
    })
  }

  const agentId = args.agentId?.trim() || "default"

  if (reuseOpenConversation) {
    const open = await findReusableConversation(ctx, {
      contactSessionId,
      agentId,
      activeWorkflowId: hasActiveWorkflow
        ? (activeWorkflow?._id ?? null)
        : null,
    })

    if (open) {
      // Continuing a chat creates nothing, so it is not rate limited.
      await ctx.runMutation(internal.system.contactSessions.refresh, {
        contactSessionId,
      })

      return {
        conversationId: open._id,
        contactSessionId: session._id,
        threadId: open.threadId,
        source: open.source ?? "widget",
      }
    }
  }

  if (enforceWidgetRateLimit) {
    await enforceRateLimit(ctx, "widgetConversationCreateBySession", {
      key: `${args.organizationId}:${contactSessionId}`,
      message:
        "Too many conversations started. Please wait before starting another chat.",
    })
  }

  // This refreshes the user's session if they are within the threshold
  await ctx.runMutation(internal.system.contactSessions.refresh, {
    contactSessionId,
  })

  const widgetSettings = await ctx.db
    .query("widgetSettings")
    .withIndex("by_organization_id_and_agent_id", (q) =>
      q.eq("organizationId", args.organizationId).eq("agentId", agentId)
    )
    .unique()
    .then(async (settings) => {
      if (settings || agentId !== "default") return settings

      const organizationSettings = await ctx.db
        .query("widgetSettings")
        .withIndex("by_organization_id", (q) =>
          q.eq("organizationId", args.organizationId)
        )
        .collect()

      return (
        organizationSettings.find((item) => item.isDefault) ??
        organizationSettings.find((item) => !item.agentId) ??
        organizationSettings[0] ??
        null
      )
    })

  const { threadId } = await supportAgent.createThread(ctx, {
    userId: args.organizationId,
  })

  if (!hasActiveWorkflow && includeGreeting) {
    await saveMessage(ctx, components.agent, {
      threadId,
      message: {
        role: "assistant",
        content: widgetGreeting(widgetSettings?.greetMessage, args.language),
      },
    })
  }

  const conversationId: Id<"conversations"> = await ctx.db.insert(
    "conversations",
    {
      contactSessionId: session._id,
      status: "unresolved",
      organizationId: args.organizationId,
      agentId,
      threadId,
      assignedToId: null,
      assignedToName: null,
      assignedAt: null,
      contactLastReadAt: Date.now(),
      lastCustomerMessageAt: null,
      lastOperatorMessageAt: null,
      unreadForContactCount: 0,
      unreadForOperatorCount: 0,
      // Recorded on the row, not just derived: the inbox filters on it and
      // the reply path uses it to keep assistant tools out.
      source: hasActiveWorkflow ? "workflow" : "widget",
      workflowId: hasActiveWorkflow ? activeWorkflow?._id : undefined,
    }
  )

  await ctx.runMutation(
    (internal as any).system.integrationWebhooks.dispatchEvent,
    {
      organizationId: args.organizationId,
      eventType: "conversation.created",
      payload: {
        conversationId,
        threadId,
        contactSessionId: session._id,
        status: "unresolved",
        source: hasActiveWorkflow ? "workflow" : "widget",
        workflowId: hasActiveWorkflow ? activeWorkflow?._id : undefined,
      },
    }
  )

  if (hasActiveWorkflow) {
    await ctx.runMutation(
      (internal as any).system.workflowRuntime.startForConversation,
      {
        conversationId,
      }
    )
  }

  return {
    conversationId,
    contactSessionId: session._id,
    threadId,
    source: hasActiveWorkflow ? ("workflow" as const) : ("widget" as const),
  }
}

export const create = mutation({
  args: {
    organizationId: v.string(),
    agentId: v.optional(v.string()),
    contactSessionId: v.id("contactSessions"),
    metadata: contactSessionMetadataValidator,
    /** What the widget is speaking, for a greeting nobody has rewritten. */
    language: v.optional(
      v.union(v.literal("en"), v.literal("uz"), v.literal("ru"))
    ),
  },
  handler: async (ctx, args): Promise<CreatedConversation> =>
    await createConversationForContact(ctx, args, {
      enforceWidgetRateLimit: true,
      reuseOpenConversation: true,
    }),
})
