import type { Doc } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { dayOf } from "./bookingTimes"
import { hashLinkToken } from "./courierLink"

/** The preview this secret opens, while it lasts. */
export const findPreview = async (
  ctx: QueryCtx,
  token: string
): Promise<Doc<"instantShops"> | null> => {
  const tokenHash = await hashLinkToken(token)
  const row = tokenHash
    ? await ctx.db
        .query("instantShops")
        .withIndex("by_token_hash", (q) => q.eq("tokenHash", tokenHash))
        .unique()
    : null

  return row && row.expiresAt > Date.now() ? row : null
}

/** A shop's address only when there is such a shop, so that nobody fills it. */
export const cleanFrom = async (ctx: QueryCtx, from?: string) => {
  if (from === "homepage") {
    return from
  }

  const slug = from?.trim().toLowerCase().slice(0, 40)
  const shop = slug
    ? await ctx.db
        .query("shopAddresses")
        .withIndex("by_slug", (q) => q.eq("slug", slug))
        .unique()
    : null

  return shop ? shop.slug : "direct"
}

export const countDay = async (
  ctx: MutationCtx,
  from: string,
  what: "tried" | "saw"
) => {
  const day = dayOf(Date.now())
  const row = await ctx.db
    .query("instantShopDays")
    .withIndex("by_day_and_from", (q) => q.eq("day", day).eq("from", from))
    .unique()

  if (row) {
    await ctx.db.patch(row._id, { [what]: row[what] + 1 })
  } else {
    await ctx.db.insert("instantShopDays", {
      day,
      from,
      tried: 0,
      saw: 0,
      [what]: 1,
    })
  }
}
