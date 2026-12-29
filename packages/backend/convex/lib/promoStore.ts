import { ConvexError } from "convex/values"
import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import {
  ENDED_GRACE_MS,
  MAX_PROMO_CODES,
  promoKeys,
  promoProblem,
  unknownCode,
} from "./promos"
import { applyDiscount, type Quote } from "./shop"

/** Reading promo codes and counting their uses. */

/**
 * Keys of the codes customers may still ask about. Empty for a shop without
 * promo codes, for the price of one indexed lookup.
 */
export const listLivePromoKeys = async (
  ctx: QueryCtx,
  organizationId: string
) => {
  const now = Date.now()
  const active = await ctx.db
    .query("promoCodes")
    .withIndex("by_organization_id_and_from_offer_id_and_is_active", (q) =>
      q
        .eq("organizationId", organizationId)
        .eq("fromOfferId", undefined)
        .eq("isActive", true)
    )
    .take(MAX_PROMO_CODES)
  // Codes won on the website can run into thousands. One is enough to say that
  // there are some; `mentionsPromoCode` knows the rest by their shape.
  const won = await ctx.db
    .query("promoCodes")
    .withIndex("by_organization_id_and_from_offer_id_and_is_active", (q) =>
      q.eq("organizationId", organizationId).gt("fromOfferId", undefined)
    )
    .first()

  return [...active, ...(won ? [won] : [])]
    .filter(
      (promo) =>
        promo.endsAt === undefined || promo.endsAt > now - ENDED_GRACE_MS
    )
    .map((promo) => promo.key)
}

export const findPromo = async (
  ctx: QueryCtx | MutationCtx,
  organizationId: string,
  typed: string
) => {
  for (const key of promoKeys(typed)) {
    const promo = await ctx.db
      .query("promoCodes")
      .withIndex("by_organization_id_and_key", (q) =>
        q.eq("organizationId", organizationId).eq("key", key)
      )
      .first()

    if (promo) {
      return promo
    }
  }

  return null
}

/** Whether another order of this customer still holds this code. */
const customerHoldsPromo = async (
  ctx: QueryCtx | MutationCtx,
  promoCodeId: Id<"promoCodes">,
  customer: { contactSessionId: Id<"contactSessions">; phone?: string }
) => {
  const { contactSessionId, phone } = customer
  const inThisChat = await ctx.db
    .query("orders")
    .withIndex("by_promo_code_id_and_contact_session_id", (q) =>
      q.eq("promoCodeId", promoCodeId).eq("contactSessionId", contactSessionId)
    )
    .filter((q) => q.neq(q.field("status"), "cancelled"))
    .first()

  if (inThisChat || !phone) {
    return inThisChat !== null
  }

  // The same person writing from another channel gives the same phone.
  const byPhone = await ctx.db
    .query("orders")
    .withIndex("by_promo_code_id_and_phone", (q) =>
      q.eq("promoCodeId", promoCodeId).eq("phone", phone)
    )
    .filter((q) => q.neq(q.field("status"), "cancelled"))
    .first()

  return byPhone !== null
}

export type AppliedPromo =
  | { quote: Quote; promo: Doc<"promoCodes"> }
  | { problem: string; isUnknown: boolean }

/** Checks a typed code against this order and takes the discount off. */
export const applyPromo = async (
  ctx: QueryCtx | MutationCtx,
  args: {
    organizationId: string
    typed: string
    quote: Quote
    contactSessionId: Id<"contactSessions">
    phone?: string
  }
): Promise<AppliedPromo> => {
  const promo = await findPromo(ctx, args.organizationId, args.typed)

  if (!promo) {
    return { problem: unknownCode(args.typed), isUnknown: true }
  }

  const problem = promoProblem(promo, {
    typed: args.typed,
    subtotal: args.quote.subtotal,
    now: Date.now(),
    usedByCustomer:
      promo.isActive &&
      promo.oncePerCustomer &&
      (await customerHoldsPromo(ctx, promo._id, args)),
  })

  return problem
    ? // A code that is switched off looks the same as one that never existed.
      { problem, isUnknown: !promo.isActive }
    : { quote: applyDiscount(args.quote, promo), promo }
}

const countUse = async (
  ctx: MutationCtx,
  promo: Doc<"promoCodes">,
  direction: 1 | -1,
  total: number
) => {
  await ctx.db.patch(promo._id, {
    usedCount: Math.max(0, promo.usedCount + direction),
    soldTotal: Math.max(0, promo.soldTotal + direction * total),
  })
}

/** Counts a use in the transaction that places the order. */
export const takePromoUse = async (
  ctx: MutationCtx,
  promo: Doc<"promoCodes">,
  total: number
) => await countUse(ctx, promo, 1, total)

/** A cancelled order gives its use back. Only for an order not yet cancelled. */
export const returnPromoUse = async (
  ctx: MutationCtx,
  order: Doc<"orders">
) => {
  const promo = order.promoCodeId ? await ctx.db.get(order.promoCodeId) : null

  if (promo) {
    await countUse(ctx, promo, -1, order.total)
  }
}

/**
 * A cancelled order brought back needs its use again. The discount was agreed
 * while the code worked, so an end date or an off switch does not matter now;
 * the number of uses does.
 */
export const takePromoUseAgain = async (
  ctx: MutationCtx,
  order: Doc<"orders">
) => {
  const promo = order.promoCodeId ? await ctx.db.get(order.promoCodeId) : null

  if (!promo) {
    return
  }

  if (promo.maxUses !== undefined && promo.usedCount >= promo.maxUses) {
    throw new ConvexError({
      code: "PROMO_USED_UP",
      message:
        "This order's promo code has no uses left. Raise its limit first.",
    })
  }

  if (
    promo.oncePerCustomer &&
    (await customerHoldsPromo(ctx, promo._id, order))
  ) {
    throw new ConvexError({
      code: "PROMO_USED_UP",
      message:
        "This customer has already used this promo code on another order.",
    })
  }

  await countUse(ctx, promo, 1, order.total)
}
