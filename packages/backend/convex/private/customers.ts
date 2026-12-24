import { paginationOptsValidator } from "convex/server"
import { ConvexError, v } from "convex/values"
import type { Doc, Id } from "../_generated/dataModel"
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server"
import { getLatestTextAgentMessage } from "../lib/agentMessageText"
import { listContactBookings } from "../lib/bookingStore"
import { getContactChannel } from "../lib/conversationChannel"
import {
  MAX_CUSTOMER_NAME_LENGTH,
  MAX_CUSTOMER_TAGS,
  MAX_NOTE_LENGTH,
  MAX_ORGANIZATION_TAGS,
  MAX_TAG_LENGTH,
  cleanTag,
  matchesWords,
  searchWords,
  tagKey,
} from "../lib/customers"
import {
  addTagRow,
  getContactLink,
  getCustomerSync,
  listTagRows,
  saveCustomer,
} from "../lib/customerStore"
import {
  belongsToOrganization,
  requireOrganizationIdentity,
} from "../lib/organizationIdentity"
import { paginateArray } from "../lib/paginateArray"
import { supportAgent } from "../system/ai/agents/supportAgent"
import { scheduleFill } from "../system/customers"
import { hasActiveSubscription } from "./customerMemories"

const QUIET_AFTER_MS = 30 * 24 * 60 * 60 * 1000
/** The most the search index hands back for one query. */
const SEARCH_LIMIT = 1000
/** A batch that has not moved for this long is not coming back by itself. */
const STALLED_AFTER_MS = 60 * 1000

const PROFILE_CONTACTS = 20
const PROFILE_ORDERS = 50
const PROFILE_CHATS = 15
const PROFILE_BOOKINGS = 10
const PROFILE_FACTS = 5

const invalid = (message: string) =>
  new ConvexError({ code: "INVALID_INPUT", message })

const publicCustomer = (customer: Doc<"customers">) => ({
  _id: customer._id,
  name: customer.teamName ?? customer.name,
  phone: customer.phone,
  email: customer.email,
  handle: customer.handle,
  channel: customer.channel,
  tags: customer.tags,
  orderCount: customer.orderCount,
  totalSpent: customer.totalSpent,
  lastWroteAt: customer.lastWroteAt,
  firstSeenAt: customer.firstSeenAt,
})

const getOwned = async (ctx: MutationCtx, customerId: Id<"customers">) => {
  const { orgId } = await requireOrganizationIdentity(ctx)
  const customer = belongsToOrganization(await ctx.db.get(customerId), orgId)

  if (!customer) {
    throw new ConvexError({
      code: "NOT_FOUND",
      message: "Customer not found",
    })
  }

  return customer
}

/* ── the first visit ────────────────────────────────────────────────────── */

export const getSetup = query({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const [sync, anyone] = await Promise.all([
      getCustomerSync(ctx, orgId),
      ctx.db
        .query("customers")
        .withIndex("by_organization_id_and_last_active_at", (q) =>
          q.eq("organizationId", orgId)
        )
        .first(),
    ])

    return {
      isReady: sync?.phase === "done",
      hasCustomers: anyone !== null,
    }
  },
})

/**
 * Starts keeping customers for this business, or picks the first read back up
 * if it stopped halfway. The page calls it on every visit until it is done.
 */
export const setUp = mutation({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const sync = await getCustomerSync(ctx, orgId)
    const now = Date.now()

    if (!sync) {
      await ctx.db.insert("customerSync", {
        organizationId: orgId,
        phase: "orders",
        cursor: null,
        step: 0,
        updatedAt: now,
      })
      await scheduleFill(ctx, orgId, 0)
    } else if (
      sync.phase !== "done" &&
      now - sync.updatedAt > STALLED_AFTER_MS
    ) {
      await ctx.db.patch(sync._id, { updatedAt: now })
      await scheduleFill(ctx, orgId, sync.step)
    }
  },
})

/* ── the list ───────────────────────────────────────────────────────────── */

const filterValidator = v.union(
  v.literal("all"),
  v.literal("bought"),
  v.literal("wrote"),
  v.literal("quiet")
)

export const getMany = query({
  args: {
    filter: filterValidator,
    tag: v.optional(v.string()),
    search: v.optional(v.string()),
    now: v.number(),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const { filter } = args
    const quietBefore = args.now - QUIET_AFTER_MS
    const wantedTag = args.tag ? tagKey(args.tag) : ""
    const search = args.search?.trim()

    if (search) {
      const words = searchWords(search)

      if (words.length === 0) {
        return paginateArray(
          [] as ReturnType<typeof publicCustomer>[],
          args.paginationOpts
        )
      }

      const found = await ctx.db
        .query("customers")
        .withSearchIndex("search_text", (q) =>
          q.search("searchText", words.join(" ")).eq("organizationId", orgId)
        )
        .take(SEARCH_LIMIT)

      return paginateArray(
        found
          .filter(
            (customer) =>
              // The index also returns people who match only one of the words.
              matchesWords(customer.searchText, words) &&
              (!wantedTag ||
                customer.tags.some((tag) => tagKey(tag) === wantedTag)) &&
              (filter === "all" ||
                (filter === "quiet"
                  ? customer.lastActiveAt < quietBefore
                  : customer.stage === filter))
          )
          .sort((left, right) => right.lastActiveAt - left.lastActiveAt)
          .map(publicCustomer),
        args.paginationOpts
      )
    }

    if (wantedTag) {
      const tagged = ctx.db.query("customerTags")
      const result = await (
        filter === "bought" || filter === "wrote"
          ? tagged.withIndex(
              "by_organization_id_and_key_and_stage_and_last_active_at",
              (q) =>
                q
                  .eq("organizationId", orgId)
                  .eq("key", wantedTag)
                  .eq("stage", filter)
            )
          : tagged.withIndex(
              "by_organization_id_and_key_and_last_active_at",
              (q) => {
                const own = q.eq("organizationId", orgId).eq("key", wantedTag)
                return filter === "quiet"
                  ? own.lt("lastActiveAt", quietBefore)
                  : own
              }
            )
      )
        .order("desc")
        .paginate(args.paginationOpts)
      const customers = await Promise.all(
        result.page.map((row) => ctx.db.get(row.customerId))
      )

      return {
        ...result,
        page: customers.flatMap((customer) =>
          customer ? [publicCustomer(customer)] : []
        ),
      }
    }

    const customers = ctx.db.query("customers")
    const result = await (
      filter === "bought" || filter === "wrote"
        ? customers.withIndex(
            "by_organization_id_and_stage_and_last_active_at",
            (q) => q.eq("organizationId", orgId).eq("stage", filter)
          )
        : customers.withIndex("by_organization_id_and_last_active_at", (q) => {
            const own = q.eq("organizationId", orgId)
            return filter === "quiet"
              ? own.lt("lastActiveAt", quietBefore)
              : own
          })
    )
      .order("desc")
      .paginate(args.paginationOpts)

    return { ...result, page: result.page.map(publicCustomer) }
  },
})

/** Every tag this business uses, found by hopping from one to the next. */
const listTags = async (ctx: QueryCtx | MutationCtx, orgId: string) => {
  const labels: string[] = []
  let last = ""

  while (labels.length < MAX_ORGANIZATION_TAGS) {
    const next = await ctx.db
      .query("customerTags")
      .withIndex("by_organization_id_and_key_and_last_active_at", (q) =>
        q.eq("organizationId", orgId).gt("key", last)
      )
      .first()

    if (!next) {
      break
    }

    labels.push(next.label)
    last = next.key
  }

  return labels
}

export const getTags = query({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)

    return await listTags(ctx, orgId)
  },
})

/* ── one person ─────────────────────────────────────────────────────────── */

const lastLine = async (ctx: QueryCtx, threadId: string) => {
  const messages = await supportAgent.listMessages(ctx, {
    threadId,
    paginationOpts: { numItems: 5, cursor: null },
  })
  const last = getLatestTextAgentMessage(messages.page)

  return last
    ? {
        text: last.text.replace(/\s+/g, " ").slice(0, 160),
        fromCustomer: last.message?.role === "user",
      }
    : null
}

const listChats = async (
  ctx: QueryCtx,
  sessions: Doc<"contactSessions">[],
  orders: Doc<"orders">[]
) => {
  const [perContact, calls, ordered] = await Promise.all([
    Promise.all(
      sessions.map((session) =>
        ctx.db
          .query("conversations")
          .withIndex("by_contact_session_id", (q) =>
            q.eq("contactSessionId", session._id)
          )
          .order("desc")
          .take(PROFILE_CHATS)
      )
    ),
    Promise.all(
      sessions.map((session) =>
        ctx.db
          .query("aiVoiceConversations")
          .withIndex("by_contact_session_id", (q) =>
            q.eq("contactSessionId", session._id)
          )
          .order("desc")
          .take(5)
      )
    ),
    // Someone may have ordered from a chat that is now another person's.
    Promise.all(
      Array.from(new Set(orders.map((order) => order.conversationId)))
        .slice(0, PROFILE_CHATS)
        .map((conversationId) => ctx.db.get(conversationId))
    ),
  ])
  const channelOf = new Map(
    sessions.map((session) => [session._id, getContactChannel(session)])
  )
  const conversations = new Map(
    [...perContact.flat(), ...ordered.filter((item) => item !== null)].map(
      (conversation) => [conversation._id, conversation]
    )
  )
  const chats = [
    ...Array.from(conversations.values(), (conversation) => ({
      id: conversation._id as string,
      threadId: conversation.threadId as string | undefined,
      isCall: false,
      channel:
        channelOf.get(conversation.contactSessionId) ??
        orders.find((order) => order.conversationId === conversation._id)
          ?.channel ??
        ("widget" as const),
      status: conversation.status,
      at: Math.max(
        conversation.lastCustomerMessageAt ?? 0,
        conversation._creationTime
      ),
      line: null as Awaited<ReturnType<typeof lastLine>>,
    })),
    ...calls.flat().map((call) => ({
      id: call._id as string,
      threadId: undefined as string | undefined,
      isCall: true,
      channel: channelOf.get(call.contactSessionId) ?? ("widget" as const),
      status: call.status ?? ("unresolved" as const),
      at: call.lastActivityAt,
      line: call.lastMessagePreview
        ? {
            text: call.lastMessagePreview,
            fromCustomer: call.lastMessageRole === "user",
          }
        : null,
    })),
  ]
    .sort((left, right) => right.at - left.at)
    .slice(0, PROFILE_CHATS)

  return await Promise.all(
    chats.map(async ({ threadId, ...chat }) => ({
      ...chat,
      line: threadId ? await lastLine(ctx, threadId) : chat.line,
    }))
  )
}

/** What the assistant already remembers, read from customer memory as it is. */
const listFacts = async (
  ctx: QueryCtx,
  organizationId: string,
  sessions: Doc<"contactSessions">[]
) => {
  if (!(await hasActiveSubscription(ctx, organizationId))) {
    return []
  }

  const emails = Array.from(
    new Set(sessions.map((session) => session.email.trim().toLowerCase()))
  ).filter(Boolean)
  const memories = await Promise.all(
    emails.map((email) =>
      ctx.db
        .query("customerMemories")
        .withIndex("by_organization_id_and_email", (q) =>
          q.eq("organizationId", organizationId).eq("email", email)
        )
        .unique()
    )
  )

  return Array.from(
    new Set(
      memories
        .filter((memory) => memory !== null)
        .sort((left, right) => right.lastSeenAt - left.lastSeenAt)
        .flatMap((memory) => memory.notableFacts)
    )
  ).slice(0, PROFILE_FACTS)
}

/** Others who ordered from the same chat, under another number. */
const listRelated = async (
  ctx: QueryCtx,
  customer: Doc<"customers">,
  sessions: Doc<"contactSessions">[],
  orders: Doc<"orders">[]
) => {
  const [sameChat, links] = await Promise.all([
    Promise.all(
      sessions.map((session) =>
        ctx.db
          .query("orders")
          .withIndex("by_contact_session_id", (q) =>
            q.eq("contactSessionId", session._id)
          )
          .order("desc")
          .take(10)
      )
    ),
    Promise.all(
      Array.from(new Set(orders.map((order) => order.contactSessionId)))
        .slice(0, PROFILE_CONTACTS)
        .map((contactSessionId) => getContactLink(ctx, contactSessionId))
    ),
  ])
  const ids = new Set([
    ...sameChat.flat().map((order) => order.customerId),
    ...links.map((link) => link?.customerId),
  ])
  ids.delete(customer._id)
  ids.delete(undefined)

  const related = await Promise.all(
    Array.from(ids)
      .slice(0, 5)
      .map((id) => ctx.db.get(id!))
  )

  return related.flatMap((other) => {
    const own = belongsToOrganization(other, customer.organizationId)
    return own
      ? [{ _id: own._id, name: own.teamName ?? own.name, phone: own.phone }]
      : []
  })
}

export const getOne = query({
  // A plain string: the id comes from the address bar.
  args: { customerId: v.string() },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const customerId = ctx.db.normalizeId("customers", args.customerId)
    const customer = customerId
      ? belongsToOrganization(await ctx.db.get(customerId), orgId)
      : null

    if (!customer) {
      return null
    }

    const [links, orders] = await Promise.all([
      ctx.db
        .query("customerContacts")
        .withIndex("by_customer_id", (q) => q.eq("customerId", customer._id))
        .order("desc")
        .take(PROFILE_CONTACTS),
      ctx.db
        .query("orders")
        .withIndex("by_customer_id", (q) => q.eq("customerId", customer._id))
        .order("desc")
        .take(PROFILE_ORDERS),
    ])
    const sessions = (
      await Promise.all(links.map((link) => ctx.db.get(link.contactSessionId)))
    ).flatMap((session) => {
      const own = belongsToOrganization(session, orgId)
      return own ? [own] : []
    })
    const [chats, bookings, facts, related] = await Promise.all([
      listChats(ctx, sessions, orders),
      Promise.all(
        sessions.map((session) =>
          listContactBookings(ctx, session._id, PROFILE_BOOKINGS)
        )
      ),
      listFacts(ctx, orgId, sessions),
      listRelated(ctx, customer, sessions, orders),
    ])

    return {
      ...publicCustomer(customer),
      note: customer.note ?? "",
      telegram: sessions.find((item) => item.metadata?.telegramUsername)
        ?.metadata?.telegramUsername,
      instagram: sessions.find((item) => item.metadata?.instagramUsername)
        ?.metadata?.instagramUsername,
      address: orders[0]?.address,
      orders: orders.map((order) => ({
        _id: order._id,
        number: order.number,
        status: order.status,
        total: order.total,
        items: order.items.map(({ name, option, quantity }) => ({
          name,
          option,
          quantity,
        })),
        createdAt: order.createdAt,
      })),
      bookings: bookings
        .flat()
        .sort((left, right) => right.start - left.start)
        .slice(0, PROFILE_BOOKINGS)
        .map(({ _id, number, status, serviceName, start, end }) => ({
          _id,
          number,
          status,
          serviceName,
          start,
          end,
        })),
      chats,
      facts,
      related,
    }
  },
})

/** The customer behind a conversation, for its side panel. */
export const getForConversation = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const conversation = belongsToOrganization(
      await ctx.db.get(args.conversationId),
      orgId
    )
    const link = conversation
      ? await getContactLink(ctx, conversation.contactSessionId)
      : null
    const customer = link
      ? belongsToOrganization(await ctx.db.get(link.customerId), orgId)
      : null

    return customer ? { _id: customer._id, tags: customer.tags } : null
  },
})

/* ── what the team adds ─────────────────────────────────────────────────── */

export const rename = mutation({
  args: { customerId: v.id("customers"), name: v.string() },
  handler: async (ctx, args) => {
    const customer = await getOwned(ctx, args.customerId)
    const name = args.name.replace(/\s+/g, " ").trim()

    if (name.length > MAX_CUSTOMER_NAME_LENGTH) {
      throw invalid("This name is too long.")
    }

    // Emptied, or typed as it already was: back to what the customer gave.
    await saveCustomer(ctx, customer, {
      teamName: name && name !== customer.name ? name : undefined,
    })
  },
})

export const saveNote = mutation({
  args: { customerId: v.id("customers"), note: v.string() },
  handler: async (ctx, args) => {
    const customer = await getOwned(ctx, args.customerId)
    const note = args.note.trim()

    // Two notes joined into one may be longer, and may be made shorter.
    if (note.length > Math.max(MAX_NOTE_LENGTH, customer.note?.length ?? 0)) {
      throw invalid("This note is too long.")
    }

    await saveCustomer(ctx, customer, { note: note || undefined })
  },
})

export const addTag = mutation({
  args: { customerId: v.id("customers"), tag: v.string() },
  handler: async (ctx, args) => {
    const customer = await getOwned(ctx, args.customerId)
    const tag = cleanTag(args.tag)
    const key = tagKey(tag)

    if (!key) {
      throw invalid("Use letters or numbers in a tag.")
    }

    if (tag.length > MAX_TAG_LENGTH) {
      throw invalid("This tag is too long.")
    }

    if (customer.tags.some((item) => tagKey(item) === key)) {
      return
    }

    if (customer.tags.length >= MAX_CUSTOMER_TAGS) {
      throw invalid("This customer has enough tags. Remove one first.")
    }

    const used = await ctx.db
      .query("customerTags")
      .withIndex("by_organization_id_and_key_and_last_active_at", (q) =>
        q.eq("organizationId", customer.organizationId).eq("key", key)
      )
      .first()

    if (
      !used &&
      (await listTags(ctx, customer.organizationId)).length >=
        MAX_ORGANIZATION_TAGS
    ) {
      throw invalid("You have many tags already. Pick one you use.")
    }

    await addTagRow(ctx, customer, used?.label ?? tag)
  },
})

export const removeTag = mutation({
  args: { customerId: v.id("customers"), tag: v.string() },
  handler: async (ctx, args) => {
    const customer = await getOwned(ctx, args.customerId)
    const key = tagKey(args.tag)

    for (const row of await listTagRows(ctx, customer._id)) {
      if (row.key === key) {
        await ctx.db.delete(row._id)
      }
    }

    await saveCustomer(ctx, customer, {
      tags: customer.tags.filter((item) => tagKey(item) !== key),
    })
  },
})
