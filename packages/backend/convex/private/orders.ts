import { paginationOptsValidator } from "convex/server"
import { ConvexError, v } from "convex/values"
import type { Doc, Id } from "../_generated/dataModel"
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server"
import {
  belongsToOrganization,
  requireOrganizationIdentity,
} from "../lib/organizationIdentity"
import { scheduleOrderUpdate } from "../lib/orderUpdateStore"
import { paginateArray } from "../lib/paginateArray"
import { takePromoUseAgain } from "../lib/promoStore"
import { syncOrderCustomer } from "../lib/customerStore"
import { promiseBonus } from "../lib/loyaltyStore"
import { afterOrderChanged } from "../lib/orderHooks"
import { normalizePhone, normalizeWords } from "../lib/shop"
import { cancelOrder, moveStock } from "../lib/shopStore"

const DAY_MS = 24 * 60 * 60 * 1000
const SEARCH_LIMIT = 2000

export const statusValidator = v.union(
  v.literal("new"),
  v.literal("sent"),
  v.literal("delivered"),
  v.literal("cancelled")
)

const getOwned = async (ctx: MutationCtx, orderId: Id<"orders">) => {
  const { orgId } = await requireOrganizationIdentity(ctx)
  const order = await ctx.db.get(orderId)

  if (!order || order.organizationId !== orgId) {
    throw new ConvexError({ code: "NOT_FOUND", message: "Order not found" })
  }

  return order
}

const withPhotos = async (ctx: QueryCtx, order: Doc<"orders">) => ({
  ...order,
  items: await Promise.all(
    order.items.map(async (item) => {
      const product = await ctx.db.get(item.productId)

      return {
        ...item,
        imageUrl: product?.imageStorageId
          ? await ctx.storage.getUrl(product.imageStorageId)
          : null,
      }
    })
  ),
})

export const matches = (order: Doc<"orders">, search: string) => {
  const digits = search.replace(/\D/g, "")

  return (
    (digits.length > 0 &&
      (String(order.number).includes(digits) ||
        order.phone.replace(/\D/g, "").includes(digits))) ||
    normalizeWords(
      [
        order.customerName,
        order.address,
        ...order.items.map((item) => item.name),
      ].join(" ")
    ).includes(normalizeWords(search) || "\u0000")
  )
}

export const getMany = query({
  args: {
    status: v.optional(statusValidator),
    search: v.optional(v.string()),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const status = args.status
    const ordered = (
      status
        ? ctx.db
            .query("orders")
            .withIndex("by_organization_id_and_status", (q) =>
              q.eq("organizationId", orgId).eq("status", status)
            )
        : ctx.db
            .query("orders")
            .withIndex("by_organization_id_and_created_at", (q) =>
              q.eq("organizationId", orgId)
            )
    ).order("desc")
    const search = args.search?.trim()
    const result = search
      ? paginateArray(
          (await ordered.take(SEARCH_LIMIT)).filter((order) =>
            matches(order, search)
          ),
          args.paginationOpts
        )
      : await ordered.paginate(args.paginationOpts)

    return {
      ...result,
      page: await Promise.all(result.page.map((order) => withPhotos(ctx, order))),
    }
  },
})

/** What was sold in a stretch of time. A cancelled order was not a sale. */
const salesBetween = async (
  ctx: QueryCtx,
  organizationId: string,
  from: number,
  to: number
) => {
  const orders = await ctx.db
    .query("orders")
    .withIndex("by_organization_id_and_created_at", (q) =>
      q
        .eq("organizationId", organizationId)
        .gte("createdAt", from)
        .lt("createdAt", to)
    )
    .take(SEARCH_LIMIT)
  const sold = orders.filter((order) => order.status !== "cancelled")

  return {
    orders: sold.length,
    total: sold.reduce((sum, order) => sum + order.total, 0),
  }
}

const countStatus = async (
  ctx: QueryCtx,
  organizationId: string,
  status: Doc<"orders">["status"]
) =>
  (
    await ctx.db
      .query("orders")
      .withIndex("by_organization_id_and_status", (q) =>
        q.eq("organizationId", organizationId).eq("status", status)
      )
      .take(1000)
  ).length

/** Orders nobody has sent yet, for the sidebar's count. */
export const getNewCount = query({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)

    return await countStatus(ctx, orgId, "new")
  },
})

export const getSummary = query({
  args: { now: v.number() },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const [newCount, sentCount, week, previousWeek, any, product] =
      await Promise.all([
        countStatus(ctx, orgId, "new"),
        countStatus(ctx, orgId, "sent"),
        salesBetween(ctx, orgId, args.now - 7 * DAY_MS, Number.MAX_SAFE_INTEGER),
        salesBetween(ctx, orgId, args.now - 14 * DAY_MS, args.now - 7 * DAY_MS),
        ctx.db
          .query("orders")
          .withIndex("by_organization_id_and_number", (q) =>
            q.eq("organizationId", orgId)
          )
          .first(),
        ctx.db
          .query("products")
          .withIndex("by_organization_id", (q) =>
            q.eq("organizationId", orgId)
          )
          .first(),
      ])

    return {
      newCount,
      sentCount,
      week,
      previousWeek,
      hasOrders: any !== null,
      hasProducts: product !== null,
    }
  },
})

/** Orders placed by the person in this conversation, for its side panel. */
export const getForConversation = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const conversation = await ctx.db.get(args.conversationId)

    if (!conversation || !belongsToOrganization(conversation, orgId)) {
      return []
    }

    const orders = await ctx.db
      .query("orders")
      .withIndex("by_contact_session_id", (q) =>
        q.eq("contactSessionId", conversation.contactSessionId)
      )
      .order("desc")
      .take(10)

    return orders.map((order) => ({
      _id: order._id,
      number: order.number,
      status: order.status,
      total: order.total,
      items: order.items,
      createdAt: order.createdAt,
      promoCode: order.promoCode,
      discount: order.discount,
      bonusUsed: order.bonusUsed,
      bonusEarned: order.bonusEarned,
      monthlyAsk: order.monthlyAsk,
    }))
  },
})

/**
 * Moves an order the way the team does, wherever they do it from. The caller
 * has checked whose order it is. `extraDelayMs` holds the news back from the
 * customer for as long as the move can still be undone.
 */
export const setOrderStatusForOrganization = async (
  ctx: MutationCtx,
  order: Doc<"orders">,
  status: Doc<"orders">["status"],
  extraDelayMs = 0
) => {
  if (order.status === status) {
    return
  }

  if (status === "cancelled") {
    await cancelOrder(ctx, order, "team")
    await scheduleOrderUpdate(ctx, order, "cancelled", extraDelayMs)
    return
  }

  // Bringing a cancelled order back needs its products off the shelf again.
  if (order.status === "cancelled") {
    await moveStock(ctx, order.items, -1)
    await takePromoUseAgain(ctx, order)
  }

  // Fixes what it earns while it is still open, should this deliver it.
  await promiseBonus(ctx, order)
  await ctx.db.patch(order._id, {
    status,
    cancelledBy: undefined,
    updatedAt: Date.now(),
  })
  await scheduleOrderUpdate(ctx, order, status, extraDelayMs)
  await syncOrderCustomer(ctx, order._id)
  await afterOrderChanged(ctx, order._id)
}

export const setStatus = mutation({
  args: { orderId: v.id("orders"), status: statusValidator },
  handler: async (ctx, args) =>
    await setOrderStatusForOrganization(
      ctx,
      await getOwned(ctx, args.orderId),
      args.status
    ),
})

/** Corrects where and to whom an order goes. What was sold stays as agreed. */
export const updateDelivery = mutation({
  args: {
    orderId: v.id("orders"),
    customerName: v.string(),
    phone: v.string(),
    address: v.string(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const order = await getOwned(ctx, args.orderId)
    const phone = normalizePhone(args.phone)
    const address = args.address.trim()

    if (!phone) {
      throw new ConvexError({
        code: "INVALID_INPUT",
        message: "Check the phone number.",
      })
    }

    if (!address) {
      throw new ConvexError({
        code: "INVALID_INPUT",
        message: "Enter the delivery address.",
      })
    }

    await ctx.db.patch(order._id, {
      customerName: args.customerName.trim().slice(0, 80),
      phone,
      address: address.slice(0, 300),
      note: args.note?.trim().slice(0, 500) || undefined,
      updatedAt: Date.now(),
    })
    await syncOrderCustomer(ctx, order._id)
    await afterOrderChanged(ctx, order._id)
  },
})
