import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"
import { customerPhone } from "./customers"
import { ARRIVAL_WINDOW_MS, MAX_OFFERS } from "./offers"

const MAX_NOTE_LENGTH = 500

/**
 * The offer this order came from. A code won on a wheel belongs to one person,
 * so it settles it. A code the owner also prints on flyers only does when the
 * order came through the website while an offer was showing it there.
 */
const offerOf = async (
  ctx: MutationCtx,
  order: Doc<"orders">
): Promise<Id<"siteOffers"> | null> => {
  const promo = order.promoCodeId ? await ctx.db.get(order.promoCodeId) : null

  if (promo?.fromOfferId) {
    return promo.fromOfferId
  }

  const arrival = await ctx.db
    .query("siteOfferArrivals")
    .withIndex("by_contact_session_id", (q) =>
      q.eq("contactSessionId", order.contactSessionId)
    )
    .unique()

  if (arrival && order.createdAt - arrival.at < ARRIVAL_WINDOW_MS) {
    return arrival.offerId
  }

  if (!promo || order.channel !== "widget") {
    return null
  }

  const live = await ctx.db
    .query("siteOffers")
    .withIndex("by_organization_id_and_is_active", (q) =>
      q.eq("organizationId", order.organizationId).eq("isActive", true)
    )
    .take(MAX_OFFERS)

  return live.find((offer) => offer.promoCodeId === promo._id)?._id ?? null
}

/** A gift has no code, so the order itself has to remind the shop of it. */
const packGift = async (ctx: MutationCtx, order: Doc<"orders">) => {
  const phone = customerPhone(order.phone)

  if (!phone) {
    return null
  }

  const spins = await ctx.db
    .query("siteOfferSpins")
    .withIndex("by_organization_id_and_phone", (q) =>
      q.eq("organizationId", order.organizationId).eq("phone", phone)
    )
    .order("desc")
    .take(10)
  const gift = spins.find(
    (spin) =>
      spin.kind === "gift" &&
      !spin.givenAt &&
      spin.orderNumber === undefined &&
      (spin.endsAt === undefined || spin.endsAt > order.createdAt)
  )

  if (!gift) {
    return null
  }

  await ctx.db.patch(gift._id, { orderNumber: order.number })
  await ctx.db.patch(order._id, {
    note: [order.note, `+ ${gift.text ?? ""}`]
      .filter(Boolean)
      .join("\n")
      .slice(0, MAX_NOTE_LENGTH),
  })

  return gift.offerId
}

/** Called in the transaction that places an order. Must never throw. */
export const offerOrderPlaced = async (
  ctx: MutationCtx,
  order: Doc<"orders">
) => {
  try {
    const giftOfferId = await packGift(ctx, order)
    const offerId = (await offerOf(ctx, order)) ?? giftOfferId

    if (!offerId) {
      return
    }

    if (!order.broughtBy) {
      await ctx.db.patch(order._id, { broughtBy: "offer" })
    }

    await ctx.db.insert("siteOfferOrders", {
      organizationId: order.organizationId,
      offerId,
      orderId: order._id,
      createdAt: order.createdAt,
    })
  } catch (error) {
    console.error("Counting an offer's order failed", error)
  }
}
