import { saveMessage } from "@convex-dev/agent"
import { components, internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"

/**
 * Where comments meet the rest of Osonflow: they arrive with Instagram's other
 * news, the person who got an answer turns into a normal chat, and that chat
 * may end in an order.
 */

const DAY_MS = 24 * 60 * 60 * 1000
/** An order this long after they wrote back was not brought by the comment. */
const ORDER_WINDOW_MS = 3 * DAY_MS
/** After this nobody remembers what they commented. */
const CONTEXT_WINDOW_MS = 7 * DAY_MS
const MAX_COMMENTS_PER_WEBHOOK = 50

export type IncomingComment = {
  id: string
  text: string
  senderId: string
  username?: string
  mediaId?: string
  parentId?: string
}

type CommentValue = {
  id?: string
  text?: string
  from?: { id?: string; username?: string }
  media?: { id?: string }
  parent_id?: string
}

type CommentPayload = {
  entry?: Array<{
    id?: string
    field?: string
    value?: CommentValue
    changes?: Array<{ field?: string; value?: CommentValue }>
  }>
}

/** Instagram sends the change on the entry itself or in a list of changes. */
export const extractComments = (payload: unknown) =>
  ((payload as CommentPayload).entry ?? []).flatMap((entry) =>
    [entry, ...(entry.changes ?? [])].flatMap(({ field, value }) =>
      field === "comments" && entry.id && value?.id && value.from?.id
        ? [
            {
              accountId: String(entry.id),
              comment: {
                id: String(value.id),
                text: (value.text ?? "").slice(0, 1000),
                senderId: String(value.from.id),
                username: value.from.username,
                mediaId: value.media?.id ? String(value.media.id) : undefined,
                parentId: value.parent_id ? String(value.parent_id) : undefined,
              } satisfies IncomingComment,
            },
          ]
        : []
    )
  )

const noteDelivery = async (ctx: MutationCtx, organizationId: string) => {
  const now = Date.now()
  const delivery = await ctx.db
    .query("commentDelivery")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .unique()

  if (!delivery) {
    await ctx.db.insert("commentDelivery", {
      organizationId,
      isSubscribed: true,
      checkedAt: now,
      lastCommentAt: now,
    })
  } else if ((delivery.lastCommentAt ?? 0) < now - 60_000) {
    await ctx.db.patch(delivery._id, {
      isSubscribed: true,
      error: undefined,
      lastCommentAt: now,
    })
  }
}

/**
 * Hands each comment on to be answered. Unlike a message, a comment is only
 * taken for the account it names: a guess here would write to a stranger from
 * the wrong shop. `known` is the account a private webhook address belongs to.
 */
export const queueComments = async (
  ctx: MutationCtx,
  payload: unknown,
  known?: Doc<"instagramIntegrations">
) => {
  const comments = extractComments(payload).slice(0, MAX_COMMENTS_PER_WEBHOOK)
  const accounts = new Map<string, Doc<"instagramIntegrations"> | null>()

  for (const { accountId, comment } of comments) {
    if (!accounts.has(accountId)) {
      const found =
        known ??
        (
          await ctx.db
            .query("instagramIntegrations")
            .withIndex("by_instagram_user_id", (q) =>
              q.eq("instagramUserId", accountId)
            )
            .take(5)
        ).find((integration) => integration.isEnabled)
      const rule =
        found &&
        (await ctx.db
          .query("commentRules")
          .withIndex("by_organization_id_and_enabled", (q) =>
            q.eq("organizationId", found.organizationId).eq("isEnabled", true)
          )
          .first())

      if (found) {
        await noteDelivery(ctx, found.organizationId)
      }

      accounts.set(accountId, found && rule ? found : null)
    }

    const integration = accounts.get(accountId)

    if (integration) {
      await ctx.scheduler.runAfter(
        0,
        internal.system.instagramComments.begin,
        { integrationId: integration._id, comment }
      )
    }
  }

  return comments.length
}

/**
 * The first answer to a Direct that began with a comment. What they commented
 * and what they were told go into the chat ahead of it, so the assistant, and
 * the team reading along, know what "M, please" is about.
 */
export const carryCommentsIntoThread = async (
  ctx: MutationCtx,
  {
    integrationId,
    senderId,
    contactSessionId,
    threadId,
  }: {
    integrationId: Id<"instagramIntegrations">
    senderId: string
    contactSessionId: Id<"contactSessions">
    threadId: string
  }
) => {
  const waiting = (
    await ctx.db
      .query("commentReplies")
      .withIndex("by_integration_id_and_recipient_id_and_wrote_back_at", (q) =>
        q
          .eq("integrationId", integrationId)
          .eq("recipientId", senderId)
          .eq("wroteBackAt", undefined)
      )
      .order("desc")
      .take(10)
  ).filter((reply) => reply.status !== "sending")
  const now = Date.now()
  // An answer proves that a message nobody confirmed did arrive.
  const reached = waiting.filter(
    (reply) =>
      reply.text && (reply.status === "sent" || reply.reason === "unsure")
  )

  for (const reply of waiting) {
    await ctx.db.patch(reply._id, {
      wroteBackAt: now,
      contactSessionId,
      ...(reached.includes(reply)
        ? { status: "sent" as const, reason: undefined, error: undefined }
        : {}),
    })
  }

  for (const reply of reached
    .filter((item) => item.createdAt > now - CONTEXT_WINDOW_MS)
    .slice(0, 3)
    .reverse()) {
    await saveMessage(ctx, components.agent, {
      threadId,
      message: {
        role: "user",
        content: [
          reply.commentText,
          reply.caption ? `(Instagram: «${reply.caption}»)` : "",
        ]
          .filter(Boolean)
          .join("\n"),
      },
    })
    await saveMessage(ctx, components.agent, {
      threadId,
      message: { role: "assistant", content: reply.text! },
    })
  }

  for (const ruleId of new Set(reached.map((reply) => reply.ruleId))) {
    const rule = await ctx.db.get(ruleId)

    if (rule) {
      await ctx.db.patch(ruleId, {
        wroteBackCount: rule.wroteBackCount + 1,
        answeredCount:
          rule.answeredCount +
          reached.filter(
            (reply) => reply.ruleId === ruleId && reply.status !== "sent"
          ).length,
      })
    }
  }
}

/** Called in the transaction that places an order. Must never throw. */
export const commentOrderPlaced = async (
  ctx: MutationCtx,
  order: Doc<"orders">
) => {
  if (order.broughtBy || order.channel !== "instagram") {
    return
  }

  try {
    const reply = await ctx.db
      .query("commentReplies")
      .withIndex("by_contact_session_id_and_wrote_back_at", (q) =>
        q
          .eq("contactSessionId", order.contactSessionId)
          .gte("wroteBackAt", Date.now() - ORDER_WINDOW_MS)
      )
      .order("desc")
      .filter((q) => q.eq(q.field("status"), "sent"))
      .first()

    if (!reply || reply.organizationId !== order.organizationId) {
      return
    }

    await ctx.db.patch(order._id, { broughtBy: "comment" })
    await ctx.db.patch(reply._id, { orderId: order._id })

    const rule = await ctx.db.get(reply.ruleId)

    if (rule) {
      await ctx.db.patch(rule._id, { orderCount: rule.orderCount + 1 })
    }
  } catch (error) {
    console.error("A comment could not be linked to its order", error)
  }
}
