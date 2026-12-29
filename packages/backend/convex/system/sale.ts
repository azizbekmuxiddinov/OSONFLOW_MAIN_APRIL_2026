import { v } from "convex/values"
import { internalMutation } from "../_generated/server"
import { endSale } from "../lib/saleStore"

/**
 * Set for the midnight after a sale's last day. A sale that was ended or moved
 * since then has another end, and this one no longer means anything.
 */
export const finish = internalMutation({
  args: { productId: v.id("products"), endsAt: v.number() },
  handler: async (ctx, args) => {
    const product = await ctx.db.get(args.productId)

    if (product?.saleEndsAt === args.endsAt) {
      await endSale(ctx, product)
    }
  },
})
