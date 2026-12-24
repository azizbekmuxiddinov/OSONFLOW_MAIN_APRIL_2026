import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { isAnonymousContactSession } from "./contactSessionIdentity"
import { getContactChannel, isRealEmailAddress } from "./conversationChannel"
import {
  contactKey,
  customerPhone,
  customerSearchText,
  phoneKey,
  tagKey,
} from "./customers"
import { belongsToOrganization } from "./organizationIdentity"

/**
 * Keeps one row per person in `customers`.
 *
 * Whose an order is follows from the phone number on it, and whose a contact
 * is from their WhatsApp number, else the number on their latest order, else
 * the contact itself. Every function here works that out from the stored
 * orders and contacts, so running one again changes nothing, and the backfill
 * and the live hooks can overlap freely.
 */

/** While someone is typing, their row is written at most this often. */
const WROTE_AGAIN_MS = 60 * 1000
const HISTORY_CONVERSATIONS = 20

type Customer = Doc<"customers">
type CustomerChange = Partial<
  Omit<
    Customer,
    | "_id"
    | "_creationTime"
    | "organizationId"
    | "lastActiveAt"
    | "stage"
    | "searchText"
    | "updatedAt"
  >
>

export const getCustomerSync = async (
  ctx: QueryCtx | MutationCtx,
  organizationId: string
) =>
  await ctx.db
    .query("customerSync")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .unique()

export const getContactLink = async (
  ctx: QueryCtx | MutationCtx,
  contactSessionId: Id<"contactSessions">
) =>
  await ctx.db
    .query("customerContacts")
    .withIndex("by_contact_session_id", (q) =>
      q.eq("contactSessionId", contactSessionId)
    )
    .unique()

const derive = (
  customer: Pick<Customer, "orderCount" | "firstSeenAt" | "name"> &
    Partial<Customer>
) => ({
  lastActiveAt: customer.lastWroteAt ?? customer.firstSeenAt,
  stage:
    customer.orderCount > 0
      ? ("bought" as const)
      : customer.lastWroteAt !== undefined
        ? ("wrote" as const)
        : ("silent" as const),
  searchText: customerSearchText(customer),
})

/** The only way a customer row changes, so what is worked out never drifts. */
export const saveCustomer = async (
  ctx: MutationCtx,
  customer: Customer,
  change: CustomerChange
): Promise<Customer> => {
  const next: Customer = { ...customer, ...change }
  Object.assign(next, derive(next))

  const patch = Object.fromEntries(
    Object.entries(next).filter(
      ([field, value]) =>
        JSON.stringify(value) !==
        JSON.stringify(customer[field as keyof Customer])
    )
  )

  if (Object.keys(patch).length === 0) {
    return customer
  }

  await ctx.db.patch(customer._id, { ...patch, updatedAt: Date.now() })

  if (
    next.tags.length > 0 &&
    (next.lastActiveAt !== customer.lastActiveAt ||
      next.stage !== customer.stage)
  ) {
    for (const tag of await listTagRows(ctx, customer._id)) {
      await ctx.db.patch(tag._id, {
        lastActiveAt: next.lastActiveAt,
        stage: next.stage,
      })
    }
  }

  return next
}

export const listTagRows = async (
  ctx: QueryCtx | MutationCtx,
  customerId: Id<"customers">
) =>
  await ctx.db
    .query("customerTags")
    .withIndex("by_customer_id", (q) => q.eq("customerId", customerId))
    .collect()

export const addTagRow = async (
  ctx: MutationCtx,
  customer: Customer,
  label: string
) => {
  const key = tagKey(label)

  if (customer.tags.some((tag) => tagKey(tag) === key)) {
    return customer
  }

  await ctx.db.insert("customerTags", {
    organizationId: customer.organizationId,
    customerId: customer._id,
    key,
    label,
    lastActiveAt: customer.lastActiveAt,
    stage: customer.stage,
  })

  return await saveCustomer(ctx, customer, { tags: [...customer.tags, label] })
}

const findByKey = async (
  ctx: MutationCtx,
  organizationId: string,
  key: string
) =>
  await ctx.db
    .query("customers")
    .withIndex("by_organization_id_and_key", (q) =>
      q.eq("organizationId", organizationId).eq("key", key)
    )
    .unique()

/**
 * The row this phone number (or, without one, this contact) stands for. A
 * contact who only wrote so far keeps their row, tags and note when they
 * first leave a number nobody else has.
 */
const customerFor = async (
  ctx: MutationCtx,
  args: {
    organizationId: string
    contactSessionId: Id<"contactSessions">
    phone: string | null
    channel: Customer["channel"]
    firstSeenAt: number
  }
): Promise<Customer> => {
  const ownKey = contactKey(args.contactSessionId)
  const key = args.phone ? phoneKey(args.phone) : ownKey
  const existing = await findByKey(ctx, args.organizationId, key)

  if (existing) {
    return existing
  }

  const own = args.phone
    ? await findByKey(ctx, args.organizationId, ownKey)
    : null

  if (own && args.phone) {
    return await saveCustomer(ctx, own, { key, phone: args.phone })
  }

  const fields = {
    organizationId: args.organizationId,
    key,
    ...(args.phone ? { phone: args.phone } : {}),
    name: "",
    channel: args.channel,
    tags: [],
    orderCount: 0,
    totalSpent: 0,
    firstSeenAt: args.firstSeenAt,
  }
  const customerId = await ctx.db.insert("customers", {
    ...fields,
    ...derive(fields),
    updatedAt: Date.now(),
  })

  return (await ctx.db.get(customerId))!
}

/**
 * A row nothing points to any more: its phone number was corrected, or the
 * person turned out to be someone already known. What the team wrote about
 * them moves along.
 */
const foldIfEmpty = async (
  ctx: MutationCtx,
  fromId: Id<"customers">,
  intoId: Id<"customers">
) => {
  if (fromId === intoId) {
    return
  }

  const [from, into, order, contact] = await Promise.all([
    ctx.db.get(fromId),
    ctx.db.get(intoId),
    ctx.db
      .query("orders")
      .withIndex("by_customer_id", (q) => q.eq("customerId", fromId))
      .first(),
    ctx.db
      .query("customerContacts")
      .withIndex("by_customer_id", (q) => q.eq("customerId", fromId))
      .first(),
  ])

  if (!from || !into || order || contact) {
    return
  }

  let target = await saveCustomer(ctx, into, {
    teamName: into.teamName ?? from.teamName,
    note:
      from.note && into.note && from.note !== into.note
        ? `${into.note}\n${from.note}`
        : (into.note ?? from.note),
    firstSeenAt: Math.min(into.firstSeenAt, from.firstSeenAt),
    lastWroteAt:
      from.lastWroteAt === undefined
        ? into.lastWroteAt
        : Math.max(into.lastWroteAt ?? 0, from.lastWroteAt),
  })

  for (const tag of from.tags) {
    target = await addTagRow(ctx, target, tag)
  }

  for (const tag of await listTagRows(ctx, from._id)) {
    await ctx.db.delete(tag._id)
  }

  await ctx.db.delete(from._id)
}

/* ── contacts ───────────────────────────────────────────────────────────── */

/** Names the channels fill in when they know none. */
const PLACEHOLDER_NAME =
  /^(WhatsApp \+?\d|Instagram contact$|Telegram (user|contact)$)/

const contactName = (session: Doc<"contactSessions">) =>
  isAnonymousContactSession(session) || PLACEHOLDER_NAME.test(session.name)
    ? ""
    : session.name.trim()

const contactDetails = (
  customer: Customer,
  session: Doc<"contactSessions">
): CustomerChange => {
  const name = contactName(session)
  const username =
    session.metadata?.telegramUsername ?? session.metadata?.instagramUsername

  return {
    // The name given for a delivery is the better one.
    ...(name && customer.nameFromOrderAt === undefined ? { name } : {}),
    ...(isRealEmailAddress(session.email) && !isAnonymousContactSession(session)
      ? { email: session.email.trim().toLowerCase() }
      : {}),
    ...(username ? { handle: `@${username.replace(/^@/, "")}` } : {}),
    channel: getContactChannel(session),
    firstSeenAt: Math.min(customer.firstSeenAt, session._creationTime),
  }
}

/** When this contact last wrote or spoke, from the chats already there. */
const lastWroteIn = async (
  ctx: MutationCtx,
  contactSessionId: Id<"contactSessions">
) => {
  const [conversations, calls] = await Promise.all([
    ctx.db
      .query("conversations")
      .withIndex("by_contact_session_id", (q) =>
        q.eq("contactSessionId", contactSessionId)
      )
      .order("desc")
      .take(HISTORY_CONVERSATIONS),
    ctx.db
      .query("aiVoiceConversations")
      .withIndex("by_contact_session_id", (q) =>
        q.eq("contactSessionId", contactSessionId)
      )
      .order("desc")
      .take(HISTORY_CONVERSATIONS),
  ])
  const times = [
    ...conversations.map(
      (conversation) =>
        conversation.lastCustomerMessageAt ??
        conversation.firstCustomerMessageAt ??
        // Chats from before these times were kept.
        (conversation.lastCustomerMessageAt === undefined
          ? conversation._creationTime
          : 0)
    ),
    ...calls.map((call) => (call.lastMessageRole ? call.lastActivityAt : 0)),
  ]
  const last = Math.max(0, ...times)

  return last > 0 ? last : undefined
}

/**
 * Puts a contact with the customer they are. Null for a visitor who has said
 * neither who they are nor what they want to buy.
 */
export const assignContact = async (
  ctx: MutationCtx,
  session: Doc<"contactSessions">
): Promise<Customer | null> => {
  const latestOrder = await ctx.db
    .query("orders")
    .withIndex("by_contact_session_id", (q) =>
      q.eq("contactSessionId", session._id)
    )
    .order("desc")
    .first()

  if (isAnonymousContactSession(session) && !latestOrder) {
    return null
  }

  const link = await getContactLink(ctx, session._id)
  let customer = await customerFor(ctx, {
    organizationId: session.organizationId,
    contactSessionId: session._id,
    phone:
      customerPhone(session.metadata?.whatsappPhoneNumber) ??
      customerPhone(latestOrder?.phone),
    channel: getContactChannel(session),
    firstSeenAt: session._creationTime,
  })
  const wroteAt = link ? undefined : await lastWroteIn(ctx, session._id)

  customer = await saveCustomer(ctx, customer, {
    ...contactDetails(customer, session),
    ...(wroteAt
      ? { lastWroteAt: Math.max(customer.lastWroteAt ?? 0, wroteAt) }
      : {}),
  })

  if (!link) {
    await ctx.db.insert("customerContacts", {
      organizationId: session.organizationId,
      customerId: customer._id,
      contactSessionId: session._id,
    })
  } else if (link.customerId !== customer._id) {
    await ctx.db.patch(link._id, { customerId: customer._id })
    await foldIfEmpty(ctx, link.customerId, customer._id)
  }

  return customer
}

/* ── orders ─────────────────────────────────────────────────────────────── */

/**
 * Puts an order with the customer it belongs to and counts it once: the order
 * remembers what it added to whose total, and only the difference is applied.
 */
export const assignOrder = async (ctx: MutationCtx, order: Doc<"orders">) => {
  const session = belongsToOrganization(
    await ctx.db.get(order.contactSessionId),
    order.organizationId
  )
  const customer = await customerFor(ctx, {
    organizationId: order.organizationId,
    contactSessionId: order.contactSessionId,
    phone:
      customerPhone(order.phone) ??
      customerPhone(session?.metadata?.whatsappPhoneNumber),
    channel: order.channel,
    firstSeenAt: order.createdAt,
  })
  const previousId = order.customerId
  const counts = order.status !== "cancelled"

  if (previousId && order.customerCounted !== undefined) {
    const previous =
      previousId === customer._id ? customer : await ctx.db.get(previousId)

    if (previous) {
      await saveCustomer(ctx, previous, {
        orderCount: previous.orderCount - 1,
        totalSpent: previous.totalSpent - order.customerCounted,
      })
    }
  }

  const current = (await ctx.db.get(customer._id))!
  const name = order.customerName.trim()

  await saveCustomer(ctx, current, {
    orderCount: current.orderCount + (counts ? 1 : 0),
    totalSpent: current.totalSpent + (counts ? order.total : 0),
    firstSeenAt: Math.min(current.firstSeenAt, order.createdAt),
    // An order is always asked for in a chat.
    lastWroteAt: Math.max(current.lastWroteAt ?? 0, order.createdAt),
    ...(name && order.createdAt >= (current.nameFromOrderAt ?? 0)
      ? { name, nameFromOrderAt: order.createdAt }
      : {}),
  })
  await ctx.db.patch(order._id, {
    customerId: customer._id,
    customerCounted: counts ? order.total : undefined,
  })

  if (session) {
    await assignContact(ctx, session)
  }

  if (previousId) {
    await foldIfEmpty(ctx, previousId, customer._id)
  }
}

/* ── hooks ──────────────────────────────────────────────────────────────── */

/**
 * Called after anything about an order changes. Like the two below, it costs
 * one lookup for a business that has never opened Customers.
 */
export const syncOrderCustomer = async (
  ctx: MutationCtx,
  orderId: Id<"orders">
) => {
  const order = await ctx.db.get(orderId)

  if (order && (await getCustomerSync(ctx, order.organizationId))) {
    await assignOrder(ctx, order)
  }
}

/** Called after a contact's name or email is saved. */
export const syncContactCustomer = async (
  ctx: MutationCtx,
  contactSessionId: Id<"contactSessions">
) => {
  const session = await ctx.db.get(contactSessionId)

  if (session && (await getCustomerSync(ctx, session.organizationId))) {
    await assignContact(ctx, session)
  }
}

/** Called when a customer writes or speaks. */
export const noteCustomerWrote = async (
  ctx: MutationCtx,
  contact: {
    organizationId: string
    contactSessionId: Id<"contactSessions">
  },
  at: number
) => {
  if (!(await getCustomerSync(ctx, contact.organizationId))) {
    return
  }

  const link = await getContactLink(ctx, contact.contactSessionId)
  const customer = link ? await ctx.db.get(link.customerId) : null

  if (customer?.lastWroteAt && at - customer.lastWroteAt < WROTE_AGAIN_MS) {
    return
  }

  const session = belongsToOrganization(
    await ctx.db.get(contact.contactSessionId),
    contact.organizationId
  )

  if (!session) {
    return
  }

  if (!customer) {
    await assignContact(ctx, session)
    return
  }

  await saveCustomer(ctx, customer, {
    ...contactDetails(customer, session),
    lastWroteAt: at,
  })
}
