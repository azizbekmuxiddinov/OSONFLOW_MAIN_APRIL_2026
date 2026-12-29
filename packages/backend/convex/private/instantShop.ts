import { ConvexError, v } from "convex/values"
import { internal } from "../_generated/api"
import type { Doc } from "../_generated/dataModel"
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server"
import { dayOf } from "../lib/bookingTimes"
import { openTitle } from "../lib/instantShop"
import { findPreview } from "../lib/instantShopStore"
import { requireOrganizationIdentity } from "../lib/organizationIdentity"

/**
 * A previewed shop becoming somebody's. Its products go where products from a
 * channel always go: a list the owner checks before any of them is on sale.
 */

const originOf = async (ctx: QueryCtx | MutationCtx, organizationId: string) =>
  await ctx.db
    .query("instantShopOrigins")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .first()

const stateOf = (row: Doc<"instantShops"> | null, organizationId: string) =>
  !row
    ? ("gone" as const)
    : row.claimedBy === organizationId
      ? ("yours" as const)
      : row.claimedBy
        ? ("used" as const)
        : row.status === "ready" && !row.isExample
          ? ("ready" as const)
          : ("nothing" as const)

/** What stands behind the secret, before the owner says it is theirs. */
export const look = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const row = await findPreview(ctx, args.token)
    const state = stateOf(row, orgId)

    return row && state === "ready"
      ? {
          state,
          channel: row.channel,
          title: openTitle(row.title ?? "", row.channel),
          products: row.products.length,
        }
      : { state }
  },
})

export const claim = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const row = await findPreview(ctx, args.token)
    const state = stateOf(row, orgId)

    if (!row || state === "gone") {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "This preview has expired. Look at your channel once more.",
      })
    }

    if (state === "used") {
      throw new ConvexError({
        code: "CONFLICT",
        message: "This shop was already opened by another account.",
      })
    }

    if (state === "yours") {
      return
    }

    const channel = row.channel.toLowerCase()
    const now = Date.now()
    const [firstProduct, firstPage] = await Promise.all([
      ctx.db
        .query("products")
        .withIndex("by_organization_id", (q) => q.eq("organizationId", orgId))
        .first(),
      ctx.db
        .query("shopPages")
        .withIndex("by_organization_id", (q) => q.eq("organizationId", orgId))
        .unique(),
    ])
    let products = 0

    if (state === "ready") {
      for (const product of row.products) {
        const postId = Number(product.id)
        const known = await ctx.db
          .query("channelDrafts")
          .withIndex("by_post", (q) =>
            q
              .eq("organizationId", orgId)
              .eq("channel", channel)
              .eq("postId", postId)
          )
          .first()

        if (known) {
          continue
        }

        await ctx.db.insert("channelDrafts", {
          organizationId: orgId,
          channel,
          postId,
          status: "waiting",
          draft: {
            name: product.name,
            description: product.description,
            price: product.price,
            ...(product.priceText ? { priceText: product.priceText } : {}),
            sizes: product.sizes,
            caption: product.caption,
            isExact: false,
          },
          createdAt: now,
        })
        products += 1
      }

      const settings = await ctx.db
        .query("channelSettings")
        .withIndex("by_organization_id", (q) => q.eq("organizationId", orgId))
        .unique()

      if (!settings) {
        await ctx.runMutation(internal.private.telegramChannel.storeChannel, {
          organizationId: orgId,
          channel: row.channel,
          title: row.title ?? row.channel,
          language: row.language,
        })
      }
    }

    await ctx.db.patch(row._id, { claimedBy: orgId, products: [] })

    const origin = await originOf(ctx, orgId)
    const brought =
      state === "ready"
        ? {
            channel: row.channel,
            title: openTitle(row.title ?? "", row.channel),
            products,
          }
        : null

    if (!origin) {
      await ctx.db.insert("instantShopOrigins", {
        organizationId: orgId,
        from: row.from,
        day: dayOf(now),
        isNew: !firstProduct && !firstPage,
        products: 0,
        ...(brought ?? {}),
      })
    } else if (brought) {
      await ctx.db.patch(origin._id, brought)
    }
  },
})

/** What is left to do for a shop that came from a preview; null for others. */
export const getPending = query({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const origin = await originOf(ctx, orgId)
    const channel = origin?.channel?.toLowerCase()

    if (!origin || !channel) {
      return null
    }

    const [waiting, page, product] = await Promise.all([
      ctx.db
        .query("channelDrafts")
        .withIndex("by_status", (q) =>
          q.eq("organizationId", orgId).eq("status", "waiting")
        )
        .take(50),
      ctx.db
        .query("shopPages")
        .withIndex("by_organization_id", (q) => q.eq("organizationId", orgId))
        .unique(),
      ctx.db
        .query("products")
        .withIndex("by_organization_id", (q) => q.eq("organizationId", orgId))
        .first(),
    ])

    return {
      channel: origin.channel!,
      title: origin.title ?? origin.channel!,
      waiting: waiting.filter((row) => row.channel === channel).length,
      hasProducts: product !== null,
      hasPage: page !== null,
    }
  },
})
