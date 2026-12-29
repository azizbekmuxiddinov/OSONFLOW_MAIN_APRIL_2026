import { v } from "convex/values"
import { internal } from "../_generated/api"
import {
  internalMutation,
  internalQuery,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server"
import type { Id } from "../_generated/dataModel"
import {
  bonusOfContact,
  bonusOnQuote,
  expireAccount as expireAccountNow,
  getLoyaltySettings,
  planExpiry,
  type ContactBonus,
  type QuoteBonus,
} from "../lib/loyaltyStore"
import { conversationOf } from "./shop"

/**
 * Cashback for every place that sells: the chat, a call, a workflow, the shop
 * page and Telegram.
 *
 * To let a customer pay with cashback:
 *
 * 1. Ask what they can use. Either call `system.shop.quote` with `phone`, which
 *    adds `bonus` to its answer, or, when you have the priced order already,
 *    `system.loyalty.forQuote({ organizationId, threadId, phone, subtotal,
 *    discount })`. In a query or mutation of your own use `bonusOnQuote(ctx,
 *    { organizationId, contactSessionId, phone, quote })` from
 *    lib/loyaltyStore. All three give the same thing, or null when this
 *    business gives no cashback:
 *      canUse    so'm this order may be paid with; 0 means offer nothing
 *      balance   what they have in all
 *      isProven  false: this contact has not shown that the phone is theirs.
 *                `balance` is 0 then; never say that the phone has a balance,
 *                or that it has none
 *      percent   of the goods that comes back, 1 to 30
 * 2. The total to show and get a yes to: `system.shop.quote` with `phone` and
 *    `useBonus: true` returns it with `bonusUsed` already taken off, or
 *    `applyBonus(quote, bonus.canUse)` from lib/loyalty.
 * 3. `system.shop.placeOrder` with `useBonus: true` and that total as
 *    `agreedTotal`. Everything is judged again there. If the balance has moved
 *    since, nothing is placed and `changed` comes back with the new total.
 *    When it is placed, `bonusUsed` and `bonusToEarn` say what was used and
 *    what will be added once it is delivered; tell the customer the latter.
 *
 * Leave `useBonus` out and everything works as it did without cashback. The
 * customer's cashback is theirs: never use it without asking.
 */

/** An offer or a suggestion this old was made about some other order. */
const ORDER_TALK_MS = 12 * 60 * 60 * 1000
const SWEEP_PAGE = 100

const ownConversation = async (
  ctx: QueryCtx | MutationCtx,
  args: { organizationId: string; threadId: string }
) => {
  const conversation = await conversationOf(ctx, args.threadId)

  return conversation?.organizationId === args.organizationId
    ? conversation
    : null
}

export const forQuote = internalQuery({
  args: {
    organizationId: v.string(),
    threadId: v.string(),
    phone: v.string(),
    subtotal: v.number(),
    discount: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<QuoteBonus | null> => {
    const conversation = await ownConversation(ctx, args)

    return conversation
      ? await bonusOnQuote(ctx, {
          organizationId: args.organizationId,
          contactSessionId: conversation.contactSessionId,
          phone: args.phone,
          quote: { subtotal: args.subtotal, discount: args.discount },
        })
      : null
  },
})

/** For "how much cashback do I have?". Without `phone`, their own last one. */
export const forContact = internalQuery({
  args: {
    organizationId: v.string(),
    threadId: v.string(),
    phone: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<ContactBonus | null> => {
    const conversation = await ownConversation(ctx, args)

    return conversation
      ? await bonusOfContact(ctx, {
          organizationId: args.organizationId,
          contactSessionId: conversation.contactSessionId,
          phone: args.phone,
        })
      : null
  },
})

/* ── what has been brought up about this order ──────────────────────────── */

export const getOrderTalk = async (
  ctx: QueryCtx | MutationCtx,
  conversationId: Id<"conversations">
) => {
  const row = await ctx.db
    .query("loyaltyChats")
    .withIndex("by_conversation_id", (q) =>
      q.eq("conversationId", conversationId)
    )
    .unique()

  return row && Date.now() - row.updatedAt < ORDER_TALK_MS ? row : null
}

export const forgetOrderTalk = async (
  ctx: MutationCtx,
  conversationId: Id<"conversations">
) => {
  const row = await ctx.db
    .query("loyaltyChats")
    .withIndex("by_conversation_id", (q) =>
      q.eq("conversationId", conversationId)
    )
    .unique()

  if (row) {
    await ctx.db.delete(row._id)
  }
}

export const readOrderTalk = internalQuery({
  args: { organizationId: v.string(), threadId: v.string() },
  handler: async (ctx, args) => {
    const conversation = await ownConversation(ctx, args)
    const talk = conversation
      ? await getOrderTalk(ctx, conversation._id)
      : null

    return {
      offeredBonus: talk?.offeredBonus ?? false,
      declinedBonus: talk?.declinedBonus ?? false,
    }
  },
})

/** Remembers an offer, a no to it, or a suggested product until the order. */
export const noteOrderTalk = internalMutation({
  args: {
    organizationId: v.string(),
    threadId: v.string(),
    offeredBonus: v.optional(v.boolean()),
    declinedBonus: v.optional(v.boolean()),
    suggestedProductId: v.optional(v.id("products")),
  },
  handler: async (ctx, { organizationId, threadId, ...said }) => {
    const conversation = await ownConversation(ctx, {
      organizationId,
      threadId,
    })

    if (!conversation) {
      return
    }

    const talk = await getOrderTalk(ctx, conversation._id)

    if (talk) {
      await ctx.db.patch(talk._id, { ...said, updatedAt: Date.now() })
      return
    }

    await forgetOrderTalk(ctx, conversation._id)
    await ctx.db.insert("loyaltyChats", {
      organizationId,
      conversationId: conversation._id,
      ...said,
      updatedAt: Date.now(),
    })
  },
})

/* ── unused cashback that has ended ─────────────────────────────────────── */

export const expireAccount = internalMutation({
  args: { accountId: v.id("loyaltyAccounts"), checkAt: v.number() },
  handler: async (ctx, args) =>
    await expireAccountNow(ctx, args.accountId, args.checkAt),
})

/** After the owner changes the number of days, every balance is looked at anew. */
export const planAllExpiries = internalMutation({
  args: { organizationId: v.string(), cursor: v.union(v.string(), v.null()) },
  handler: async (ctx, args) => {
    const settings = await getLoyaltySettings(ctx, args.organizationId)
    const result = await ctx.db
      .query("loyaltyAccounts")
      .withIndex("by_organization_id_and_balance", (q) =>
        q.eq("organizationId", args.organizationId).gt("balance", 0)
      )
      .paginate({ numItems: SWEEP_PAGE, cursor: args.cursor })

    for (const account of result.page) {
      await planExpiry(ctx, account, settings, { again: true })
    }

    if (!result.isDone) {
      await ctx.scheduler.runAfter(
        0,
        (internal as any).system.loyalty.planAllExpiries,
        { ...args, cursor: result.continueCursor }
      )
    }
  },
})
