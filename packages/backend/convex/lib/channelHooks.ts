import { saveMessage } from "@convex-dev/agent"
import { components, internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"
import { postHtml, postParts } from "./channelPost"

/**
 * Where posts in the shop's channel meet the rest of the shop: somebody presses
 * the button under one, orders, and the product changes or runs out.
 */

/** An order this long after the button was pressed was not brought by it. */
const VISIT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000
const CARRY_WINDOW_MS = 24 * 60 * 60 * 1000
/** Older posts of the same product are far up in the channel. */
const POSTS_KEPT_RIGHT = 5
/** An order and its stock change together; one edit is enough for both. */
const EDIT_DELAY_MS = 3_000

const settingsOf = async (ctx: MutationCtx, organizationId: string) =>
  await ctx.db
    .query("channelSettings")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .unique()

export const telegramVisitor = (
  integrationId: Id<"telegramIntegrations">,
  chatId: string
) => `telegram:${integrationId}:${chatId}`

const visitOf = async (
  ctx: MutationCtx,
  organizationId: string,
  visitor: string
) =>
  await ctx.db
    .query("channelVisits")
    .withIndex("by_visitor", (q) =>
      q.eq("organizationId", organizationId).eq("visitor", visitor)
    )
    .first()

/** Somebody came from a post. `code` comes from a link, so it proves nothing. */
export const noteChannelVisit = async (
  ctx: MutationCtx,
  args: {
    organizationId: string
    visitor: string
    code: string
    carry?: string
  }
) => {
  const post = await ctx.db
    .query("channelPosts")
    .withIndex("by_code", (q) => q.eq("code", args.code))
    .first()

  if (post?.organizationId !== args.organizationId) {
    return
  }

  const known = await visitOf(ctx, args.organizationId, args.visitor)
  const visit = { postId: post._id, carry: args.carry, at: Date.now() }

  if (known) {
    await ctx.db.patch(known._id, visit)
  } else {
    await ctx.db.insert("channelVisits", {
      organizationId: args.organizationId,
      visitor: args.visitor,
      ...visit,
    })
  }
}

/**
 * Opens a new conversation with what the bot showed after the button, so that
 * "42, two of them" is about something.
 */
export const carryChannelVisit = async (
  ctx: MutationCtx,
  args: { organizationId: string; visitor: string; threadId: string }
) => {
  const visit = await visitOf(ctx, args.organizationId, args.visitor)

  if (!visit?.carry) {
    return
  }

  if (visit.at > Date.now() - CARRY_WINDOW_MS) {
    await saveMessage(ctx, components.agent, {
      threadId: args.threadId,
      message: { role: "assistant", content: visit.carry },
    })
  }

  await ctx.db.patch(visit._id, { carry: undefined })
}

export const channelOrderPlaced = async (
  ctx: MutationCtx,
  order: Doc<"orders">
) => {
  if (!(await settingsOf(ctx, order.organizationId))) {
    return
  }

  for (const productId of new Set(order.items.map((item) => item.productId))) {
    await refreshPosts(ctx, productId)
  }

  if (order.broughtBy) {
    return
  }

  const contact = await ctx.db
    .query("telegramContacts")
    .withIndex("by_contact_session_id", (q) =>
      q.eq("contactSessionId", order.contactSessionId)
    )
    .first()
  const visits = await Promise.all(
    [
      order.contactSessionId as string,
      ...(contact
        ? [telegramVisitor(contact.integrationId, contact.chatId)]
        : []),
    ].map((visitor) => visitOf(ctx, order.organizationId, visitor))
  )
  const latest = visits
    .filter((visit) => visit !== null)
    .sort((left, right) => right.at - left.at)[0]

  if (!latest || latest.at < order.createdAt - VISIT_WINDOW_MS) {
    return
  }

  await ctx.db.patch(order._id, { broughtBy: "channel" })
  await ctx.db.insert("channelPostOrders", {
    organizationId: order.organizationId,
    postId: latest.postId,
    orderId: order._id,
  })
}

const refreshPosts = async (ctx: MutationCtx, productId: Id<"products">) => {
  const [product, posts] = await Promise.all([
    ctx.db.get(productId),
    ctx.db
      .query("channelPosts")
      .withIndex("by_product_id", (q) =>
        q.eq("productId", productId).eq("status", "sent")
      )
      .order("desc")
      .take(POSTS_KEPT_RIGHT),
  ])

  for (const post of posts) {
    const text = postHtml(
      postParts(product, {
        name: post.productName,
        language: post.language,
        words: post.words,
      })
    )

    const now = Date.now()

    if (text !== post.text && !((post.refreshAt ?? 0) > now)) {
      await ctx.db.patch(post._id, { refreshAt: now + EDIT_DELAY_MS })
      await ctx.scheduler.runAfter(
        EDIT_DELAY_MS,
        internal.system.channelPosts.refresh,
        { postId: post._id }
      )
    }
  }
}

/** After a change of price, name or stock, and after a product is deleted. */
export const channelProductChanged = refreshPosts
