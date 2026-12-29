import { ConvexError } from "convex/values"
import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { returnPromoUse } from "./promoStore"
import { syncOrderCustomer } from "./customerStore"
import { afterOrderChanged, afterStockChanged } from "./orderHooks"
import type { MonthlyTerms } from "./monthly"
import { priceNow } from "./sale"
import { endSale } from "./saleStore"
import { MAX_PRODUCTS, type DeliveryRules } from "./shop"

/** Reading and moving stock, shared by the assistant and the dashboard. */

const canWrite = (ctx: QueryCtx | MutationCtx): ctx is MutationCtx =>
  "patch" in ctx.db

/**
 * Every product at the price it has right now. A sale that should have ended
 * is over here already, and is tidied up by whoever is able to write.
 */
export const listProducts = async (
  ctx: QueryCtx | MutationCtx,
  organizationId: string
) => {
  const stored = await ctx.db
    .query("products")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .take(MAX_PRODUCTS)
  const now = Date.now()
  const products = stored.map((product) => priceNow(product, now))

  if (canWrite(ctx)) {
    for (const [index, product] of stored.entries()) {
      if (products[index] !== product) {
        await endSale(ctx, product)
      }
    }
  }

  return products
}

export const getShopSettings = async (
  ctx: QueryCtx | MutationCtx,
  organizationId: string
): Promise<
  DeliveryRules & {
    takesOrders: boolean
    deliveryNote?: string
    monthly?: MonthlyTerms
    lastSaleAt?: number
    updatedAt: number
  }
> => {
  const row = await ctx.db
    .query("shopSettings")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .unique()

  return {
    takesOrders: row?.takesOrders ?? true,
    deliveryFee: row?.deliveryFee,
    freeDeliveryFrom: row?.freeDeliveryFrom,
    deliveryNote: row?.deliveryNote,
    monthly: row?.monthly,
    lastSaleAt: row?.lastSaleAt,
    updatedAt: row?.updatedAt ?? 0,
  }
}

type OrderItem = Doc<"orders">["items"][number]

/**
 * Takes an order's products off the shelf (`-1`) or puts them back (`1`).
 * Stock nobody counts is left alone, and so is a product that has since been
 * deleted or lost that option.
 */
export const moveStock = async (
  ctx: MutationCtx,
  items: OrderItem[],
  direction: 1 | -1
) => {
  for (const item of items) {
    const product = await ctx.db.get(item.productId)

    if (!product) {
      continue
    }

    const change = item.quantity * direction
    const take = (stock: number) => {
      if (stock + change < 0) {
        throw new ConvexError({
          code: "OUT_OF_STOCK",
          message: `Not enough ${item.name} left.`,
        })
      }

      return stock + change
    }

    if (item.option !== undefined) {
      const options = product.options?.map((option) =>
        option.name === item.option && option.stock !== undefined
          ? { ...option, stock: take(option.stock) }
          : option
      )
      await ctx.db.patch(product._id, { options, updatedAt: Date.now() })
    } else if (product.stock !== undefined && !product.options?.length) {
      await ctx.db.patch(product._id, {
        stock: take(product.stock),
        updatedAt: Date.now(),
      })
    }

    if (direction === 1) {
      await afterStockChanged(ctx, product._id)
    }
  }
}

export const cancelOrder = async (
  ctx: MutationCtx,
  order: Doc<"orders">,
  cancelledBy: "customer" | "team"
) => {
  await moveStock(ctx, order.items, 1)
  await returnPromoUse(ctx, order)
  await ctx.db.patch(order._id, {
    status: "cancelled",
    cancelledBy,
    updatedAt: Date.now(),
  })
  await syncOrderCustomer(ctx, order._id)
  await afterOrderChanged(ctx, order._id)
}

export const listContactOrders = async (
  ctx: QueryCtx | MutationCtx,
  contactSessionId: Id<"contactSessions">,
  limit: number
) =>
  await ctx.db
    .query("orders")
    .withIndex("by_contact_session_id", (q) =>
      q.eq("contactSessionId", contactSessionId)
    )
    .order("desc")
    .take(limit)
