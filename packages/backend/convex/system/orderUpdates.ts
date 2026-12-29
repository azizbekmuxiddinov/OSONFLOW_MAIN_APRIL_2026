import { saveMessage } from "@convex-dev/agent"
import { v } from "convex/values"
import { components, internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import {
  internalAction,
  internalMutation,
  type ActionCtx,
  type MutationCtx,
} from "../_generated/server"
import { extractAgentMessageText } from "../lib/agentMessageText"
import { getTellCustomer } from "../lib/courierStore"
import { courierSentence } from "../lib/courierTexts"
import { bonusSentences } from "../lib/chatSentences"
import {
  detectOrderUpdateLanguage,
  languageOfCode,
  renderOrderUpdate,
  type OrderUpdateLanguage,
} from "../lib/orderUpdates"
import {
  getOrderUpdateSettings,
  reachOrderCustomer,
} from "../lib/orderUpdateStore"
import { supportAgent } from "./ai/agents/supportAgent"

/**
 * Tells a customer that their order is on its way, delivered or cancelled.
 *
 * `begin` runs a moment after the team's tap and decides everything in one
 * transaction. On the website that is the whole job. A messaging app needs one
 * request out: `send` makes it once, and `settle` writes down how it went. The
 * scheduler runs an action at most once, so a customer is never told twice.
 */

/** After this a send that never reported back is written off. */
export const LOST_AFTER_MS = 2 * 60 * 1000

/**
 * The customer's own words decide the language, then the assistant's, which
 * answered in the same one; then their phone's or browser's, then the
 * business's greeting. Uzbek when none of them says anything.
 */
export const customerLanguage = async (
  ctx: MutationCtx,
  conversation: Doc<"conversations">,
  session: Doc<"contactSessions">
): Promise<OrderUpdateLanguage> => {
  const messages = await supportAgent.listMessages(ctx, {
    threadId: conversation.threadId,
    excludeToolMessages: true,
    paginationOpts: { numItems: 40, cursor: null },
  })
  const linesOf = (role: string) =>
    messages.page
      .filter((message) => message.message?.role === role)
      .map((message) => extractAgentMessageText(message))
  const written =
    detectOrderUpdateLanguage(linesOf("user")) ??
    detectOrderUpdateLanguage(linesOf("assistant")) ??
    languageOfCode(session.metadata?.telegramLanguageCode) ??
    languageOfCode(session.metadata?.language)

  if (written) {
    return written
  }

  const widget = await ctx.db
    .query("widgetSettings")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", conversation.organizationId)
    )
    .first()

  return detectOrderUpdateLanguage([widget?.greetMessage ?? ""]) ?? "uz"
}

export const writeInChat = async (
  ctx: MutationCtx,
  conversationId: Id<"conversations">,
  text: string
) => {
  const conversation = await ctx.db.get(conversationId)

  if (!conversation) {
    return
  }

  await saveMessage(ctx, components.agent, {
    threadId: conversation.threadId,
    message: { role: "assistant", content: text },
  })
  await ctx.db.patch(conversation._id, {
    unreadForContactCount: (conversation.unreadForContactCount ?? 0) + 1,
  })
}

export const begin = internalMutation({
  args: { updateId: v.id("orderUpdates"), attempt: v.number() },
  handler: async (ctx, args) => {
    const update = await ctx.db.get(args.updateId)

    if (update?.status !== "waiting" || update.attempt !== args.attempt) {
      return
    }

    const order = await ctx.db.get(update.orderId)
    const settings = await getOrderUpdateSettings(ctx, update.organizationId)

    // Undone, moved on, taken back by the customer, or switched off meanwhile:
    // there is nothing to say, and nothing to remember.
    if (
      !order ||
      order.status !== update.kind ||
      (order.status === "cancelled" && order.cancelledBy !== "team") ||
      !settings[update.kind].enabled
    ) {
      await ctx.db.delete(update._id)
      return
    }

    const now = Date.now()
    const reach = await reachOrderCustomer(ctx, order, now)

    if ("reason" in reach) {
      await ctx.db.patch(update._id, {
        status: "skipped",
        reason: reach.reason,
        updatedAt: now,
      })
      return
    }

    const { conversation, session, channelContactId } = reach
    const language = await customerLanguage(ctx, conversation, session)
    const message = renderOrderUpdate(
      settings[update.kind].texts[language],
      order
    )
    const courier =
      update.kind === "sent" &&
      order.courierId &&
      (await getTellCustomer(ctx, order.organizationId))
        ? await ctx.db.get(order.courierId)
        : null
    const text = courier
      ? `${message} ${courierSentence(language, courier)}`
      : update.kind === "delivered" && order.bonusEarned
        ? `${message} ${bonusSentences({ language, isCyrillicUzbek: false }).earned(order.bonusEarned)}`
        : message

    if (!channelContactId) {
      await writeInChat(ctx, conversation._id, text)
      await ctx.db.patch(update._id, { status: "sent", text, updatedAt: now })
      return
    }

    await ctx.db.patch(update._id, { status: "sending", text, updatedAt: now })

    const functions = (internal as any).system.orderUpdates
    await ctx.scheduler.runAfter(0, functions.send, {
      updateId: update._id,
      conversationId: conversation._id,
      channel: order.channel,
      channelContactId,
      text,
    })
    await ctx.scheduler.runAfter(LOST_AFTER_MS, functions.settle, {
      updateId: update._id,
      conversationId: conversation._id,
      sent: false,
      reason: "unsure",
    })
  },
})

export type SendOutcome = {
  sent: boolean
  reason?: "blocked" | "refused"
  error?: string
}

/** One request to a messaging app, and in our words how it went. */
export const sendOnChannel = async (
  ctx: ActionCtx,
  args: {
    channel: "telegram" | "instagram" | "whatsapp"
    channelContactId: string
    text: string
  }
): Promise<SendOutcome> => {
  const contactField = {
    telegram: "telegramContactId",
    instagram: "instagramContactId",
    whatsapp: "whatsappContactId",
  }[args.channel]
  const result: { sent: boolean; error?: string } = await ctx
    .runAction((internal as any).system[args.channel].sendToContact, {
      [contactField]: args.channelContactId,
      text: args.text,
    })
    .catch((error: unknown) => ({
      sent: false,
      error: error instanceof Error ? error.message : "Send failed",
    }))

  return result.sent
    ? { sent: true }
    : {
        sent: false,
        reason: /blocked by the user|user is deactivated/i.test(
          result.error ?? ""
        )
          ? "blocked"
          : "refused",
        error: result.error?.slice(0, 300),
      }
}

export const send = internalAction({
  args: {
    updateId: v.id("orderUpdates"),
    conversationId: v.id("conversations"),
    channel: v.union(
      v.literal("telegram"),
      v.literal("instagram"),
      v.literal("whatsapp")
    ),
    channelContactId: v.string(),
    text: v.string(),
  },
  handler: async (ctx, args) => {
    const outcome = await sendOnChannel(ctx, args)

    await ctx.runMutation((internal as any).system.orderUpdates.settle, {
      updateId: args.updateId,
      conversationId: args.conversationId,
      ...outcome,
    })
  },
})

export const settle = internalMutation({
  args: {
    updateId: v.id("orderUpdates"),
    conversationId: v.id("conversations"),
    sent: v.boolean(),
    reason: v.optional(
      v.union(v.literal("blocked"), v.literal("refused"), v.literal("unsure"))
    ),
    error: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const update = await ctx.db.get(args.updateId)

    if (update?.status !== "sending") {
      return
    }

    if (args.sent && update.text) {
      await writeInChat(ctx, args.conversationId, update.text)
    }

    await ctx.db.patch(update._id, {
      status: args.sent ? "sent" : "failed",
      reason: args.sent ? undefined : (args.reason ?? "refused"),
      error: args.error,
      updatedAt: Date.now(),
    })
  },
})
