import { v } from "convex/values"
import type { Doc, Id } from "../_generated/dataModel"
import { query } from "../_generated/server"
import { requireOrganizationIdentity } from "../lib/organizationIdentity"
import { toShopItem } from "../lib/shopWindow"
import { sellingState } from "../system/voiceShop"

/** What the dashboard shows about selling in voice calls. */

/** Whether calls can sell at all yet, for the switch in the widget editor. */
export const getSellingState = query({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const { takesOrders, hasProducts, hasWorkflow } = await sellingState(
      ctx,
      orgId
    )

    return { takesOrders, hasProducts, hasWorkflow }
  },
})

/** A customer's calls share one record, so this is every time they shopped. */
const MAX_CALLS = 20

export const getForConversation = query({
  args: { conversationId: v.id("aiVoiceConversations") },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const conversation = await ctx.db.get(args.conversationId)

    if (conversation?.organizationId !== orgId) {
      return null
    }

    const calls = await ctx.db
      .query("voiceShopCalls")
      .withIndex("by_conversation_id", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .order("desc")
      .take(MAX_CALLS)
    const insight = await ctx.db
      .query("conversationInsights")
      .withIndex("by_ai_voice_conversation_id", (q) =>
        q.eq("aiVoiceConversationId", args.conversationId)
      )
      .first()
    const orders = await Promise.all(
      // Asking twice for the same thing gives the same order back.
      Array.from(
        new Set(
          calls.flatMap((call) => call.orders.map(({ orderId }) => orderId))
        )
      ).map(async (orderId) => await ctx.db.get(orderId))
    )
    const seen = await Promise.all(
      Array.from(new Set(calls.flatMap((call) => call.seen)))
        .slice(0, 12)
        .map(async (id: Id<"products">) => {
          const product = await ctx.db.get(id)
          return product ? await toShopItem(ctx, product) : null
        })
    )

    return {
      summary: insight?.summary ?? null,
      orders: orders
        .filter((order): order is Doc<"orders"> => order !== null)
        .map((order) => ({
          id: order._id,
          number: order.number,
          status: order.status,
          items: order.items.map(({ name, option, quantity }) => ({
            name,
            option: option ?? null,
            quantity,
          })),
          total: order.total,
        })),
      // Only the newest call can still be waiting to be finished.
      unfinished: calls[0]?.items ?? [],
      seen: seen
        .filter((product) => product !== null)
        .map(({ id, name, price, imageUrl }) => ({
          id,
          name,
          price,
          imageUrl,
        })),
    }
  },
})

/** The order numbers beside the calls in the list. */
export const getOrderNumbers = query({
  args: { conversationIds: v.array(v.id("aiVoiceConversations")) },
  returns: v.record(v.string(), v.array(v.number())),
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const numbers: Record<string, number[]> = {}

    for (const conversationId of args.conversationIds.slice(0, 200)) {
      const calls = await ctx.db
        .query("voiceShopCalls")
        .withIndex("by_conversation_id", (q) =>
          q.eq("conversationId", conversationId)
        )
        .order("desc")
        .take(MAX_CALLS)
      const own = calls
        .filter((call) => call.organizationId === orgId)
        .flatMap((call) => call.orders.map((order) => order.number))

      if (own.length) numbers[conversationId] = Array.from(new Set(own))
    }

    return numbers
  },
})
