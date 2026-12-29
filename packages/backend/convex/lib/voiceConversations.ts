import { saveMessage } from "@convex-dev/agent"
import { components, internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"
import { supportAgent } from "../system/ai/agents/supportAgent"

/** Longer calls keep their newest lines when they are copied into a chat. */
const MAX_COPIED_LINES = 200

/** One record for each customer and provider; a new call continues it. */
export const openVoiceConversation = async (
  ctx: MutationCtx,
  args: Pick<
    Doc<"aiVoiceConversations">,
    "organizationId" | "contactSessionId" | "provider"
  >
): Promise<Id<"aiVoiceConversations">> => {
  const now = Date.now()
  const existing = (
    await ctx.db
      .query("aiVoiceConversations")
      .withIndex("by_contact_session_id", (q) =>
        q.eq("contactSessionId", args.contactSessionId)
      )
      .collect()
  )
    .filter(
      (conversation) =>
        conversation.organizationId === args.organizationId &&
        conversation.provider === args.provider
    )
    .sort((a, b) => b.lastActivityAt - a.lastActivityAt)[0]

  if (existing) {
    await ctx.db.patch(existing._id, {
      lastActivityAt: now,
      endedAt: undefined,
    })

    return existing._id
  }

  return await ctx.db.insert("aiVoiceConversations", {
    ...args,
    status: "unresolved",
    lastActivityAt: now,
    operatorLastReadAt: now,
    unreadForOperatorCount: 0,
  })
}

/**
 * The chat that belongs to a call, made from what was said when there is none
 * yet: somewhere for a person to take over, and for an order to live.
 */
export const ensureLinkedConversation = async (
  ctx: MutationCtx,
  conversation: Doc<"aiVoiceConversations">,
  {
    status,
    since = 0,
    reuseFinished = true,
  }: {
    status: "escalated" | "unresolved"
    /** Copies only what was said after this. */
    since?: number
    /** Whether a chat that is already over may be used again. */
    reuseFinished?: boolean
  }
) => {
  const existing = conversation.linkedConversationId
    ? await ctx.db.get(conversation.linkedConversationId)
    : null

  if (
    existing &&
    (reuseFinished || (existing.status !== "resolved" && !existing.isArchived))
  ) {
    return {
      conversationId: existing._id,
      wasCreated: false,
      previousStatus: existing.status,
      threadId: existing.threadId,
    }
  }

  const { threadId } = await supportAgent.createThread(ctx, {
    userId: conversation.organizationId,
  })

  const lines = await ctx.db
    .query("aiVoiceConversationMessages")
    .withIndex("by_conversation_id", (q) =>
      q.eq("conversationId", conversation._id).gte("_creationTime", since)
    )
    .order("desc")
    .take(MAX_COPIED_LINES)

  for (const line of lines.reverse()) {
    await saveMessage(ctx, components.agent, {
      threadId,
      message: { role: line.role, content: line.text },
    })
  }

  const now = Date.now()
  const conversationId = await ctx.db.insert("conversations", {
    contactSessionId: conversation.contactSessionId,
    status,
    organizationId: conversation.organizationId,
    threadId,
    assignedToId: null,
    assignedToName: null,
    assignedAt: null,
    contactLastReadAt: now,
    lastCustomerMessageAt: null,
    lastOperatorMessageAt: null,
    unreadForContactCount: 0,
    unreadForOperatorCount: 0,
    ...(status === "escalated" ? { escalatedAt: now } : {}),
  })

  await ctx.runMutation(
    (internal as any).system.integrationWebhooks.dispatchEvent,
    {
      organizationId: conversation.organizationId,
      eventType: "conversation.created",
      payload: {
        conversationId,
        threadId,
        contactSessionId: conversation.contactSessionId,
        status,
        source: "ai_voice",
      },
    }
  )

  return {
    conversationId,
    wasCreated: true,
    previousStatus: "unresolved" as const,
    threadId,
  }
}
