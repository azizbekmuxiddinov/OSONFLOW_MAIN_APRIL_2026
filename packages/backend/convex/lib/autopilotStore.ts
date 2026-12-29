import { saveMessage } from "@convex-dev/agent"
import { components, internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import {
  ONE_MESSAGE_PER_MS,
  reminderTime,
  WON_WITHIN_MS,
} from "./autopilotRules"
import {
  AUTOPILOT_LANGUAGES,
  DEFAULT_AUTOPILOT_TEXTS,
  DEFAULT_DELAY_HOURS,
  DEFAULT_QUIET_DAYS,
  type AutopilotKind,
  type AutopilotTexts,
} from "./autopilotTexts"
import { isAnonymousContactSession } from "./contactSessionIdentity"
import { getContactLink } from "./customerStore"
import { customerPhone, phoneKey } from "./customers"
import { reviewAskedAt } from "./reviewAsked"
import { listContactOrders } from "./shopStore"

/** Autopilot's settings, and whom it has written to lately. */

type Ctx = QueryCtx | MutationCtx

export const findAutopilotRow = async (ctx: Ctx, organizationId: string) =>
  await ctx.db
    .query("autopilotSettings")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .unique()

const textsOf = (
  kind: AutopilotKind,
  own: Partial<AutopilotTexts> | undefined
) =>
  Object.fromEntries(
    AUTOPILOT_LANGUAGES.map((language) => [
      language,
      own?.[language] ?? DEFAULT_AUTOPILOT_TEXTS[kind][language],
    ])
  ) as AutopilotTexts

/** The settings with Osonflow's own words wherever the owner wrote none. */
export const autopilotSettingsOf = (row: Doc<"autopilotSettings"> | null) => ({
  unfinished: {
    enabled: row?.unfinished?.enabled ?? false,
    texts: textsOf("unfinished", row?.unfinished?.texts),
    delayHours: row?.unfinished?.delayHours ?? DEFAULT_DELAY_HOURS,
    promoCodeId: row?.unfinished?.promoCodeId,
  },
  back_in_stock: {
    enabled: row?.back_in_stock?.enabled ?? false,
    texts: textsOf("back_in_stock", row?.back_in_stock?.texts),
  },
  win_back: {
    enabled: row?.win_back?.enabled ?? false,
    texts: textsOf("win_back", row?.win_back?.texts),
    quietDays: row?.win_back?.quietDays ?? DEFAULT_QUIET_DAYS,
    promoCodeId: row?.win_back?.promoCodeId,
  },
})

/* ── who the customer is ────────────────────────────────────────────────── */

/** Names the channels fill in when they know none. */
const PLACEHOLDER_NAME =
  /^(WhatsApp \+?\d|Instagram contact$|Telegram (user|contact)$)/

/** What to call them, and the phone number that tells them apart. */
export const describeContact = async (
  ctx: Ctx,
  session: Doc<"contactSessions">
) => {
  const [order] = await listContactOrders(ctx, session._id, 1)
  const link = await getContactLink(ctx, session._id)
  const customer = link ? await ctx.db.get(link.customerId) : null

  return {
    name:
      order?.customerName.trim() ||
      customer?.name.trim() ||
      (isAnonymousContactSession(session) || PLACEHOLDER_NAME.test(session.name)
        ? ""
        : session.name.trim()),
    phone:
      customerPhone(order?.phone) ??
      customer?.phone ??
      customerPhone(session.metadata?.whatsappPhoneNumber) ??
      undefined,
  }
}

/** Their latest orders, wherever the same phone number placed them. */
export const listOrdersOfPerson = async (
  ctx: Ctx,
  person: {
    organizationId: string
    contactSessionId: Id<"contactSessions">
    phone?: string
  }
) => {
  const own = await listContactOrders(ctx, person.contactSessionId, 5)
  const { phone } = person
  const customer = phone
    ? await ctx.db
        .query("customers")
        .withIndex("by_organization_id_and_key", (q) =>
          q
            .eq("organizationId", person.organizationId)
            .eq("key", phoneKey(phone))
        )
        .unique()
    : null
  const others = customer
    ? await ctx.db
        .query("orders")
        .withIndex("by_customer_id", (q) => q.eq("customerId", customer._id))
        .order("desc")
        .take(5)
    : []

  return [
    ...own,
    ...others.filter((order) => !own.some((item) => item._id === order._id)),
  ]
}

/* ── what they were already sent ────────────────────────────────────────── */

type Message = Doc<"autopilotMessages">

/** Newest first, from this contact or from the same phone number elsewhere. */
export const listRecentMessages = async (
  ctx: Ctx,
  person: {
    organizationId: string
    contactSessionId: Id<"contactSessions">
    phone?: string
  },
  since: number
): Promise<Message[]> => {
  const { organizationId, contactSessionId, phone } = person
  const [own, byPhone] = await Promise.all([
    ctx.db
      .query("autopilotMessages")
      .withIndex("by_contact_session_id_and_at", (q) =>
        q.eq("contactSessionId", contactSessionId).gt("at", since)
      )
      .order("desc")
      .take(10),
    phone
      ? ctx.db
          .query("autopilotMessages")
          .withIndex("by_organization_id_and_phone_and_at", (q) =>
            q
              .eq("organizationId", organizationId)
              .eq("phone", phone)
              .gt("at", since)
          )
          .order("desc")
          .take(10)
      : [],
  ])

  return [
    ...own,
    ...byPhone.filter((row) => !own.some((item) => item._id === row._id)),
  ].sort((left, right) => right.at - left.at)
}

/** One that may have arrived counts; one that surely did not does not. */
const mayHaveArrived = (message: Message) =>
  message.status === "sent" ||
  message.status === "sending" ||
  message.reason === "unsure"

export const wroteRecently = async (
  ctx: Ctx,
  person: Parameters<typeof listRecentMessages>[1],
  now: number
) =>
  (await listRecentMessages(ctx, person, now - ONE_MESSAGE_PER_MS)).some(
    mayHaveArrived
  ) || (await reviewAskedAt(ctx, person, now - ONE_MESSAGE_PER_MS)) !== null

/** The message an order answers, when there is one. */
export const findWinningMessage = async (
  ctx: Ctx,
  order: Doc<"orders">
): Promise<Message | null> =>
  (
    await listRecentMessages(
      ctx,
      {
        organizationId: order.organizationId,
        contactSessionId: order.contactSessionId,
        phone: customerPhone(order.phone) ?? undefined,
      },
      order.createdAt - WON_WITHIN_MS
    )
  ).find(
    (message) =>
      message.status === "sent" &&
      message.organizationId === order.organizationId &&
      message.orderId === undefined &&
      message.at <= order.createdAt &&
      (message.kind !== "back_in_stock" ||
        order.items.some((item) => item.productId === message.productId))
  ) ?? null

/**
 * Opens a new chat with the Autopilot message the customer is answering, so
 * the assistant knows what their "yes" is about. Each one is carried once.
 */
export const carryAutopilotIntoThread = async (
  ctx: MutationCtx,
  {
    contactSessionId,
    threadId,
  }: { contactSessionId: Id<"contactSessions">; threadId: string }
) => {
  const latest = await ctx.db
    .query("autopilotMessages")
    .withIndex("by_contact_session_id_and_at", (q) =>
      q
        .eq("contactSessionId", contactSessionId)
        .gt("at", Date.now() - WON_WITHIN_MS)
    )
    .order("desc")
    .first()

  if (latest?.status !== "sent" || !latest.text || latest.carriedAt) {
    return
  }

  await saveMessage(ctx, components.agent, {
    threadId,
    message: { role: "assistant", content: latest.text },
  })
  await ctx.db.patch(latest._id, { carriedAt: Date.now() })
}

/* ── planning a reminder ────────────────────────────────────────────────── */

/** Plans the reminder of an open quote; an older plan no longer counts. */
export const planReminder = async (
  ctx: MutationCtx,
  quote: Doc<"autopilotQuotes">,
  delayHours: number,
  quietSince: number
) => {
  const remindAt = Math.max(Date.now(), reminderTime(quietSince, delayHours))
  const attempt = quote.attempt + 1

  await ctx.db.patch(quote._id, { remindAt, attempt })
  await ctx.scheduler.runAt(
    remindAt,
    (internal as any).system.autopilot.remind,
    { quoteId: quote._id, attempt }
  )
}
