import { internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import {
  DEFAULT_ORDER_UPDATES,
  ORDER_UPDATE_KINDS,
  ORDER_UPDATE_LANGUAGES,
  type OrderUpdateKind,
  type OrderUpdateSettings,
} from "./orderUpdates"

/** Telling a customer about their order: when to, and whether they can be. */

/**
 * How long a status has to stand before the customer hears of it. Longer than
 * the "Undo" that follows the tap, so a slip never leaves the building.
 */
export const ORDER_UPDATE_DELAY_MS = 10_000

/** Instagram and WhatsApp refuse a free message 24h after the customer's last. */
const MESSAGING_WINDOW_MS = 23.5 * 60 * 60 * 1000

type Ctx = QueryCtx | MutationCtx

export type UnreachableReason = NonNullable<Doc<"orderUpdates">["reason"]>

export const getOrderUpdateSettings = async (
  ctx: Ctx,
  organizationId: string
): Promise<OrderUpdateSettings> => {
  const row = await ctx.db
    .query("orderUpdateSettings")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .unique()

  return Object.fromEntries(
    ORDER_UPDATE_KINDS.map((kind) => {
      const preset = DEFAULT_ORDER_UPDATES[kind]

      return [
        kind,
        {
          enabled: row?.[kind].enabled ?? preset.enabled,
          texts: Object.fromEntries(
            ORDER_UPDATE_LANGUAGES.map((language) => [
              language,
              row?.[kind].texts[language] ?? preset.texts[language],
            ])
          ),
        },
      ]
    })
  ) as OrderUpdateSettings
}

/** The moves worth telling a customer about; going back or undoing is not one. */
const isNews = (
  from: Doc<"orders">["status"],
  to: Doc<"orders">["status"]
): to is OrderUpdateKind =>
  (to === "sent" && from === "new") ||
  (to === "delivered" && (from === "new" || from === "sent")) ||
  (to === "cancelled" && from !== "cancelled")

/**
 * Called by the dashboard right after the team moves an order, with the order
 * as it was before. There is one row per order and update for good: once it has
 * gone out, or was tried, no amount of tapping back and forth sends it again.
 */
export const scheduleOrderUpdate = async (
  ctx: MutationCtx,
  order: Doc<"orders">,
  status: Doc<"orders">["status"],
  extraDelayMs = 0
) => {
  if (!isNews(order.status, status)) {
    return
  }

  const settings = await getOrderUpdateSettings(ctx, order.organizationId)

  if (!settings[status].enabled) {
    return
  }

  const existing = await ctx.db
    .query("orderUpdates")
    .withIndex("by_order_id_and_kind", (q) =>
      q.eq("orderId", order._id).eq("kind", status)
    )
    .unique()

  if (
    existing &&
    existing.status !== "waiting" &&
    existing.status !== "skipped"
  ) {
    return
  }

  // A new attempt number makes an older scheduled run a no-op, so the wait
  // starts over from the last tap.
  const attempt = (existing?.attempt ?? 0) + 1
  const fields = {
    status: "waiting" as const,
    attempt,
    reason: undefined,
    updatedAt: Date.now(),
  }
  let updateId: Id<"orderUpdates">

  if (existing) {
    updateId = existing._id
    await ctx.db.patch(existing._id, fields)
  } else {
    updateId = await ctx.db.insert("orderUpdates", {
      organizationId: order.organizationId,
      orderId: order._id,
      kind: status,
      channel: order.channel,
      ...fields,
    })
  }

  await ctx.scheduler.runAfter(
    ORDER_UPDATE_DELAY_MS + extraDelayMs,
    (internal as any).system.orderUpdates.begin,
    { updateId, attempt }
  )
}

const CONTACT_TABLE = {
  telegram: "telegramContacts",
  instagram: "instagramContacts",
  whatsapp: "whatsappContacts",
} as const

/** The parts of an order or a booking that say whose it is. */
export type CustomerOf = Pick<
  Doc<"orders">,
  "organizationId" | "contactSessionId" | "channel"
> & { conversationId?: Id<"conversations"> }

const usableConversation = async (
  ctx: Ctx,
  order: CustomerOf,
  conversationId: Id<"conversations"> | undefined
) => {
  const conversation = conversationId ? await ctx.db.get(conversationId) : null

  // A published workflow owns its conversations; nothing else writes in them.
  return conversation &&
    conversation.organizationId === order.organizationId &&
    conversation.contactSessionId === order.contactSessionId &&
    conversation.source !== "workflow"
    ? conversation
    : null
}

export type OrderReach =
  | { reason: UnreachableReason }
  | {
      session: Doc<"contactSessions">
      /** Where the message is written down. */
      conversation: Doc<"conversations">
      /** Set when it also has to be carried to a messaging app. */
      channelContactId?: string
    }

/**
 * Whether the customer of an order or a booking can be written to right now,
 * under their channel's own rules, and where.
 */
export const reachOrderCustomer = async (
  ctx: Ctx,
  order: CustomerOf,
  now: number
): Promise<OrderReach> => {
  const session = await ctx.db.get(order.contactSessionId)
  const ordered = await usableConversation(ctx, order, order.conversationId)

  if (!session || session.organizationId !== order.organizationId) {
    return { reason: "left" }
  }

  if (order.channel === "widget") {
    // The website forgets a visitor a day after they were last there, and a
    // message in a chat nobody can open again tells nobody anything.
    return ordered && session.expiresAt > now
      ? { session, conversation: ordered }
      : { reason: "left" }
  }

  const contact = (await (ctx.db.query(CONTACT_TABLE[order.channel]) as any)
    .withIndex("by_contact_session_id", (q: any) =>
      q.eq("contactSessionId", order.contactSessionId)
    )
    .first()) as
    | Doc<"telegramContacts">
    | Doc<"instagramContacts">
    | Doc<"whatsappContacts">
    | null

  if (!contact || contact.organizationId !== order.organizationId) {
    return { reason: "not_connected" }
  }

  const integration = await ctx.db.get(contact.integrationId)

  if (!integration?.isEnabled) {
    return { reason: "not_connected" }
  }

  if (
    order.channel !== "telegram" &&
    contact.lastMessageAt < now - MESSAGING_WINDOW_MS
  ) {
    return { reason: "window_closed" }
  }

  // The app is one endless chat, but the inbox cuts it into conversations: use
  // the one still open, or the one they ordered in.
  const active = await usableConversation(
    ctx,
    order,
    contact.activeConversationId
  )
  const conversation =
    active && active.status !== "resolved" ? active : (ordered ?? active)

  return conversation
    ? { session, conversation, channelContactId: contact._id }
    : { reason: "left" }
}
