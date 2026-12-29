import { ConvexError, v } from "convex/values"
import { internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import { mutation, query, type QueryCtx } from "../_generated/server"
import { customerPhone, phoneKey } from "../lib/customers"
import {
  BONUS_SHARES,
  bonusEndsAt,
  EXPIRY_DAYS,
  MAX_GOES_WITH,
  MAX_PERCENT,
  MIN_PERCENT,
} from "../lib/loyalty"
import {
  changeByHand,
  findAccount,
  getLoyaltySettings,
} from "../lib/loyaltyStore"
import { requireOrganizationIdentity } from "../lib/organizationIdentity"
import { MAX_PRICE } from "../lib/shop"
import { getShopSettings, listProducts } from "../lib/shopStore"

const TOP_CUSTOMERS = 8
const HISTORY = 50
const MAX_REASON = 120

/** Orders looked through for products bought together, and how many count. */
const PAIR_ORDERS = 500
const MIN_TOGETHER = 3
const MAX_IDEAS = 5

const invalid = (message: string) =>
  new ConvexError({ code: "INVALID_INPUT", message })

const holderOf = async (
  ctx: QueryCtx,
  organizationId: string,
  phone: string
) => {
  const customer = await ctx.db
    .query("customers")
    .withIndex("by_organization_id_and_key", (q) =>
      q.eq("organizationId", organizationId).eq("key", phoneKey(phone))
    )
    .unique()

  return {
    customerId: customer?._id ?? null,
    name: customer?.teamName || customer?.name || null,
  }
}

export const getOverview = query({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const [settings, totals, shop, product, top] = await Promise.all([
      getLoyaltySettings(ctx, orgId),
      ctx.db
        .query("loyaltyTotals")
        .withIndex("by_organization_id", (q) => q.eq("organizationId", orgId))
        .unique(),
      getShopSettings(ctx, orgId),
      ctx.db
        .query("products")
        .withIndex("by_organization_id_and_active", (q) =>
          q.eq("organizationId", orgId).eq("isActive", true)
        )
        .first(),
      ctx.db
        .query("loyaltyAccounts")
        .withIndex("by_organization_id_and_balance", (q) =>
          q.eq("organizationId", orgId).gt("balance", 0)
        )
        .order("desc")
        .take(TOP_CUSTOMERS),
    ])

    return {
      isSelling: shop.takesOrders && product !== null,
      settings: settings && {
        isActive: settings.isActive,
        percent: settings.percent,
        maxShare: settings.maxShare,
        expiresAfterDays: settings.expiresAfterDays,
      },
      totals: totals && {
        given: totals.given,
        used: totals.used,
        ended: totals.ended,
        owed: totals.owed,
        paidOrders: totals.paidOrders,
        paidOrdersTotal: totals.paidOrdersTotal,
        customersBack: totals.customersBack,
      },
      top: await Promise.all(
        top.map(async (account) => ({
          phone: account.phone,
          ...(await holderOf(ctx, orgId, account.phone)),
          balance: account.balance,
          paidOrders: account.paidOrders,
          endsAt: settings?.isActive
            ? bonusEndsAt(account, settings)
            : undefined,
        }))
      ),
    }
  },
})

export const saveSettings = mutation({
  args: {
    isActive: v.boolean(),
    percent: v.number(),
    maxShare: v.number(),
    expiresAfterDays: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)

    if (
      !Number.isInteger(args.percent) ||
      args.percent < MIN_PERCENT ||
      args.percent > MAX_PERCENT
    ) {
      throw invalid("Enter a whole percent from 1 to 30.")
    }

    if (
      !BONUS_SHARES.includes(args.maxShare) ||
      (args.expiresAfterDays !== undefined &&
        !EXPIRY_DAYS.includes(args.expiresAfterDays))
    ) {
      throw invalid("Choose one of the options.")
    }

    const existing = await getLoyaltySettings(ctx, orgId)
    const now = Date.now()
    // Balances customers already have get their full number of days from the
    // moment the days start to matter, never one that is already over.
    const daysChanged =
      existing?.expiresAfterDays !== args.expiresAfterDays ||
      (args.isActive && !existing?.isActive)
    const settings = {
      organizationId: orgId,
      isActive: args.isActive,
      percent: args.percent,
      maxShare: args.maxShare,
      expiresAfterDays: args.expiresAfterDays,
      countsFrom: daysChanged ? now : (existing?.countsFrom ?? now),
      updatedAt: now,
    }

    if (existing) {
      await ctx.db.replace(existing._id, settings)
    } else {
      await ctx.db.insert("loyaltySettings", settings)
    }

    if (daysChanged && args.isActive && args.expiresAfterDays) {
      await ctx.scheduler.runAfter(
        0,
        (internal as any).system.loyalty.planAllExpiries,
        { organizationId: orgId, cursor: null }
      )
    }
  },
})

const ownPhone = async (
  ctx: QueryCtx,
  organizationId: string,
  customerId: Id<"customers">
) => {
  const customer = await ctx.db.get(customerId)

  if (!customer || customer.organizationId !== organizationId) {
    throw new ConvexError({
      code: "NOT_FOUND",
      message: "Customer not found",
    })
  }

  return customerPhone(customer.phone)
}

/** One customer's cashback, for their sheet. Null where there is none to show. */
export const getForCustomer = query({
  args: { customerId: v.id("customers") },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const settings = await getLoyaltySettings(ctx, orgId)

    if (!settings) {
      return null
    }

    const phone = await ownPhone(ctx, orgId, args.customerId)
    const account = phone ? await findAccount(ctx, orgId, phone) : null

    if (!phone || (!settings.isActive && !account)) {
      return null
    }

    const entries = account
      ? await ctx.db
          .query("loyaltyEntries")
          .withIndex("by_account_id", (q) => q.eq("accountId", account._id))
          .order("desc")
          .take(HISTORY)
      : []

    return {
      isActive: settings.isActive,
      balance: account?.balance ?? 0,
      endsAt:
        settings.isActive && account?.balance
          ? bonusEndsAt(account, settings)
          : undefined,
      entries: entries.map((entry) => ({
        _id: entry._id,
        kind: entry.kind,
        amount: entry.amount,
        orderNumber: entry.orderNumber,
        reason: entry.reason,
        createdAt: entry.createdAt,
      })),
    }
  },
})

/** Adds cashback, or takes it away when the amount is below zero. */
export const adjust = mutation({
  args: {
    customerId: v.id("customers"),
    amount: v.number(),
    reason: v.string(),
  },
  handler: async (ctx, args) => {
    const { orgId, identity } = await requireOrganizationIdentity(ctx)
    const phone = await ownPhone(ctx, orgId, args.customerId)
    const reason = args.reason.replace(/\s+/g, " ").trim()

    if (!phone) {
      throw invalid("Cashback needs the customer's phone number.")
    }

    if (
      !Number.isInteger(args.amount) ||
      args.amount === 0 ||
      Math.abs(args.amount) > MAX_PRICE
    ) {
      throw invalid("Enter the amount in so'm.")
    }

    if (!reason || reason.length > MAX_REASON) {
      throw invalid("Write a short reason.")
    }

    if (!(await getLoyaltySettings(ctx, orgId))?.isActive) {
      throw invalid("Switch cashback on first.")
    }

    await changeByHand(ctx, {
      organizationId: orgId,
      phone,
      amount: args.amount,
      reason,
      byUserId: identity.subject,
    })
  },
})

/* ── goes well with ─────────────────────────────────────────────────────── */

/**
 * Products that keep being bought together, counted from real orders, for
 * those the owner has paired with nothing yet. Only ever shown to the owner.
 */
export const getPairIdeas = query({
  args: { productId: v.optional(v.id("products")) },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const products = (await listProducts(ctx, orgId)).filter(
      (product) => product.isActive
    )
    const byId = new Map<string, Doc<"products">>(
      products.map((product) => [product._id, product])
    )
    const orders = await ctx.db
      .query("orders")
      .withIndex("by_organization_id_and_created_at", (q) =>
        q.eq("organizationId", orgId)
      )
      .order("desc")
      .take(PAIR_ORDERS)
    const counts = new Map<string, number>()

    for (const order of orders) {
      if (order.status === "cancelled") {
        continue
      }

      const ids = Array.from(
        new Set(order.items.map((item) => item.productId as string))
      )
        .filter((id) => byId.has(id))
        .sort()

      for (const [index, left] of ids.entries()) {
        for (const right of ids.slice(index + 1)) {
          const key = `${left}|${right}`
          counts.set(key, (counts.get(key) ?? 0) + 1)
        }
      }
    }

    const isPaired = (id: string) => Boolean(byId.get(id)?.goesWith?.length)

    return Array.from(counts, ([key, orders]) => {
      const [left, right] = key.split("|") as [string, string]

      return { left, right, orders }
    })
      .filter(
        ({ left, right, orders }) =>
          orders >= MIN_TOGETHER &&
          (args.productId
            ? left === args.productId || right === args.productId
            : !isPaired(left) && !isPaired(right))
      )
      .sort((one, two) => two.orders - one.orders)
      .slice(0, MAX_IDEAS)
      .map(({ left, right, orders }) => {
        const [first, second] =
          right === args.productId ? [right, left] : [left, right]

        return {
          productId: first as Id<"products">,
          name: byId.get(first)!.name,
          withId: second as Id<"products">,
          withName: byId.get(second)!.name,
          orders,
        }
      })
  },
})

/** Pairs two products both ways, when the owner takes up an idea. */
export const acceptPair = mutation({
  args: { productId: v.id("products"), withId: v.id("products") },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)

    for (const [id, other] of [
      [args.productId, args.withId],
      [args.withId, args.productId],
    ] as const) {
      const product = await ctx.db.get(id)

      if (!product || product.organizationId !== orgId || id === other) {
        throw new ConvexError({
          code: "NOT_FOUND",
          message: "Product not found",
        })
      }

      const goesWith = product.goesWith ?? []

      if (!goesWith.includes(other) && goesWith.length < MAX_GOES_WITH) {
        await ctx.db.patch(id, {
          goesWith: [...goesWith, other],
          updatedAt: Date.now(),
        })
      }
    }
  },
})
