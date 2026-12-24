import { ConvexError, v } from "convex/values"
import type { Doc, Id } from "../_generated/dataModel"
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server"
import { requireOrganizationIdentity } from "../lib/organizationIdentity"
import {
  cleanCode,
  isUsableCode,
  MAX_PROMO_CODES,
  MAX_USES,
  promoKey,
} from "../lib/promos"
import { MAX_PRICE } from "../lib/shop"
import { getShopSettings } from "../lib/shopStore"

const DAY_MS = 24 * 60 * 60 * 1000

const invalid = (message: string) =>
  new ConvexError({ code: "INVALID_INPUT", message })

const promoFields = {
  code: v.string(),
  kind: v.union(v.literal("percent"), v.literal("fixed")),
  value: v.number(),
  minOrder: v.optional(v.number()),
  /** The last day it works, as 2026-12-31. */
  lastDay: v.optional(v.string()),
  maxUses: v.optional(v.number()),
  oncePerCustomer: v.boolean(),
}

/** A day ends when it ends in Uzbekistan, wherever the owner's browser is. */
const endOfDay = (lastDay: string) => {
  const start = /^\d{4}-\d{2}-\d{2}$/.test(lastDay)
    ? Date.parse(`${lastDay}T00:00:00+05:00`)
    : NaN

  if (Number.isNaN(start)) {
    throw invalid("Choose the last day again.")
  }

  return start + DAY_MS
}

const cleanPromo = (
  input: {
    code: string
    kind: "percent" | "fixed"
    value: number
    minOrder?: number
    lastDay?: string
    maxUses?: number
    oncePerCustomer: boolean
  },
  previous?: Doc<"promoCodes">
) => {
  const code = cleanCode(input.code)

  if (!isUsableCode(code)) {
    throw invalid("Use 3 to 20 letters and numbers, with at least one letter.")
  }

  if (
    input.kind === "percent" &&
    !(Number.isInteger(input.value) && input.value >= 1 && input.value <= 100)
  ) {
    throw invalid("Enter a whole percent from 1 to 100.")
  }

  if (
    input.kind === "fixed" &&
    !(Math.round(input.value) >= 1 && input.value <= MAX_PRICE)
  ) {
    throw invalid("Enter how much the code takes off.")
  }

  if (
    input.minOrder !== undefined &&
    !(input.minOrder >= 0 && input.minOrder <= MAX_PRICE)
  ) {
    throw invalid("Enter the amount in so'm.")
  }

  if (
    input.maxUses !== undefined &&
    !(
      Number.isInteger(input.maxUses) &&
      input.maxUses >= 1 &&
      input.maxUses <= MAX_USES
    )
  ) {
    throw invalid("Enter how many times the code works, 1 or more.")
  }

  const endsAt = input.lastDay ? endOfDay(input.lastDay) : undefined

  // An ended code can still be edited without being given a new date.
  if (
    endsAt !== undefined &&
    endsAt <= Date.now() &&
    endsAt !== previous?.endsAt
  ) {
    throw invalid("The last day has already passed.")
  }

  return {
    code,
    key: promoKey(code),
    kind: input.kind,
    value: Math.round(input.value),
    minOrder: input.minOrder ? Math.round(input.minOrder) : undefined,
    endsAt,
    maxUses: input.maxUses,
    oncePerCustomer: input.oncePerCustomer,
  }
}

const assertCodeIsFree = async (
  ctx: MutationCtx,
  organizationId: string,
  key: string,
  except?: Id<"promoCodes">
) => {
  const taken = await ctx.db
    .query("promoCodes")
    .withIndex("by_organization_id_and_key", (q) =>
      q.eq("organizationId", organizationId).eq("key", key)
    )
    .first()

  if (taken && taken._id !== except) {
    throw invalid("You already have this code.")
  }
}

const listPromos = async (
  ctx: QueryCtx | MutationCtx,
  organizationId: string
) =>
  await ctx.db
    .query("promoCodes")
    .withIndex("by_organization_id_and_key", (q) =>
      q.eq("organizationId", organizationId)
    )
    .take(MAX_PROMO_CODES)

const getOwned = async (ctx: MutationCtx, promoCodeId: Id<"promoCodes">) => {
  const { orgId } = await requireOrganizationIdentity(ctx)
  const promo = await ctx.db.get(promoCodeId)

  if (!promo || promo.organizationId !== orgId) {
    throw new ConvexError({ code: "NOT_FOUND", message: "Code not found" })
  }

  return { organizationId: orgId, promo }
}

export const getAll = query({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const [promos, settings, product] = await Promise.all([
      listPromos(ctx, orgId),
      getShopSettings(ctx, orgId),
      ctx.db
        .query("products")
        .withIndex("by_organization_id", (q) => q.eq("organizationId", orgId))
        .first(),
    ])

    return {
      /** Codes only work where the assistant takes orders. */
      isSelling: settings.takesOrders && product !== null,
      promos: promos
        .sort((left, right) => right.createdAt - left.createdAt)
        .map((promo) => ({
          _id: promo._id,
          code: promo.code,
          kind: promo.kind,
          value: promo.value,
          minOrder: promo.minOrder,
          endsAt: promo.endsAt,
          maxUses: promo.maxUses,
          oncePerCustomer: promo.oncePerCustomer,
          isActive: promo.isActive,
          usedCount: promo.usedCount,
          soldTotal: promo.soldTotal,
        })),
    }
  },
})

export const create = mutation({
  args: promoFields,
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const promo = cleanPromo(args)

    await assertCodeIsFree(ctx, orgId, promo.key)

    if ((await listPromos(ctx, orgId)).length >= MAX_PROMO_CODES) {
      throw invalid("You can have up to 200 codes. Delete old ones first.")
    }

    const now = Date.now()

    return await ctx.db.insert("promoCodes", {
      organizationId: orgId,
      ...promo,
      isActive: true,
      usedCount: 0,
      soldTotal: 0,
      createdAt: now,
      updatedAt: now,
    })
  },
})

export const update = mutation({
  args: { promoCodeId: v.id("promoCodes"), ...promoFields },
  handler: async (ctx, { promoCodeId, ...args }) => {
    const { organizationId, promo } = await getOwned(ctx, promoCodeId)
    const next = cleanPromo(args, promo)

    await assertCodeIsFree(ctx, organizationId, next.key, promo._id)
    await ctx.db.patch(promo._id, { ...next, updatedAt: Date.now() })
  },
})

export const setActive = mutation({
  args: { promoCodeId: v.id("promoCodes"), isActive: v.boolean() },
  handler: async (ctx, args) => {
    const { promo } = await getOwned(ctx, args.promoCodeId)
    await ctx.db.patch(promo._id, {
      isActive: args.isActive,
      updatedAt: Date.now(),
    })
  },
})

/** Orders that used it keep the code and the discount they were sold with. */
export const remove = mutation({
  args: { promoCodeId: v.id("promoCodes") },
  handler: async (ctx, args) => {
    const { promo } = await getOwned(ctx, args.promoCodeId)
    await ctx.db.delete(promo._id)
  },
})
