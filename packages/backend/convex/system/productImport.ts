import { v } from "convex/values"
import { internalMutation, internalQuery } from "../_generated/server"
import {
  detectOrderUpdateLanguage,
  type OrderUpdateLanguage,
} from "../lib/orderUpdates"
import { checkRateLimit } from "../lib/rateLimits"

/** The language the shop already writes to its customers in. */
export const getShopLanguage = internalQuery({
  args: { organizationId: v.string() },
  handler: async (ctx, args): Promise<OrderUpdateLanguage> => {
    const [page, widget, products] = await Promise.all([
      ctx.db
        .query("shopPages")
        .withIndex("by_organization_id", (q) =>
          q.eq("organizationId", args.organizationId)
        )
        .first(),
      ctx.db
        .query("widgetSettings")
        .withIndex("by_organization_id", (q) =>
          q.eq("organizationId", args.organizationId)
        )
        .first(),
      ctx.db
        .query("products")
        .withIndex("by_organization_id", (q) =>
          q.eq("organizationId", args.organizationId)
        )
        .order("desc")
        .take(10),
    ])

    return (
      page?.language ??
      detectOrderUpdateLanguage([
        ...products.map(
          (product) => `${product.name} ${product.description ?? ""}`
        ),
        widget?.greetMessage ?? "",
      ]) ??
      "uz"
    )
  },
})

/** Takes these photos off today's allowance, or says there is none left. */
export const takeAllowance = internalMutation({
  args: { organizationId: v.string(), photos: v.number() },
  handler: async (ctx, args) => {
    const { ok } = await checkRateLimit(ctx, "productPhotoReadByOrg", {
      key: args.organizationId,
      count: args.photos,
    })

    return ok
  },
})
