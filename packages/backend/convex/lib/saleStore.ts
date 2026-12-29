import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"
import { internal } from "../_generated/api"
import { channelProductChanged } from "./channelHooks"
import {
  daysUntilHonest,
  isDiscounted,
  normalPriceOf,
  noteRaise,
  priceNow,
  saleEndOf,
  saleProblem,
  type SaleTerms,
} from "./sale"

/** Starting, changing and ending sales. Nothing else writes a product's price. */

const findSettings = async (ctx: MutationCtx, organizationId: string) =>
  await ctx.db
    .query("shopSettings")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .unique()

/** Beside the owner's own settings, so never a reason to touch `updatedAt`. */
const noteInSettings = async (
  ctx: MutationCtx,
  organizationId: string,
  changes: Partial<Pick<Doc<"shopSettings">, "raisedPrices" | "lastSaleAt">>
) => {
  const settings = await findSettings(ctx, organizationId)

  if (settings) {
    await ctx.db.patch(settings._id, changes)
  } else {
    await ctx.db.insert("shopSettings", {
      organizationId,
      takesOrders: true,
      ...changes,
      updatedAt: Date.now(),
    })
  }
}

const rememberRaise = async (
  ctx: MutationCtx,
  product: Doc<"products">,
  to: number,
  now: number
) => {
  const before = await raisedPricesOf(ctx, product.organizationId)

  await noteInSettings(ctx, product.organizationId, {
    raisedPrices: noteRaise(before, product, normalPriceOf(product), to, now),
  })
}

/** The lowest price of the last days before a raise, for the honest check. */
export const raisedPricesOf = async (
  ctx: MutationCtx,
  organizationId: string
) => (await findSettings(ctx, organizationId))?.raisedPrices ?? []

/** Back to the normal price, right now. */
export const endSale = async (ctx: MutationCtx, product: Doc<"products">) => {
  if (product.regularPrice === undefined) {
    return
  }

  await ctx.db.patch(product._id, {
    price: product.regularPrice,
    regularPrice: undefined,
    saleEndsAt: undefined,
    updatedAt: Date.now(),
  })
  await channelProductChanged(ctx, product._id)
}

type PriceChange = {
  /** What it costs without a sale. */
  price: number
  /** Unset leaves a sale as it is, null ends it. */
  sale?: SaleTerms | null
}

/**
 * Saves a product's normal price and its sale together, because each is judged
 * by the other. Returns the reason when it cannot be done, and then nothing
 * has been written.
 */
export const changePrice = async (
  ctx: MutationCtx,
  stored: Doc<"products">,
  { price, sale }: PriceChange
): Promise<string | null> => {
  const now = Date.now()
  const product = priceNow(stored, now)
  const isOnSale = isDiscounted(product)
  const before = normalPriceOf(product)
  // Somebody who knows nothing of the sale sends back the price they were
  // shown, which is the sale price. That must not become the normal one.
  const normal =
    isOnSale && sale === undefined && price === product.price ? before : price

  if (isOnSale && sale !== null && normal > before) {
    return "This product is on sale, so its normal price can't go up now. End the sale first."
  }

  const terms: SaleTerms | null =
    sale !== undefined ? sale : isOnSale ? { price: product.price } : null

  if (terms) {
    // A sale that goes on was honest when it started.
    const honestIn = isOnSale
      ? 0
      : normal > before
        ? daysUntilHonest(
            normal,
            { productId: product._id, price: before, at: now },
            now
          )
        : daysUntilHonest(
            normal,
            (await raisedPricesOf(ctx, product.organizationId)).find(
              (item) => item.productId === product._id
            ),
            now
          )
    const problem = saleProblem(normal, terms, honestIn, now)

    if (problem) {
      return problem
    }
  }

  if (normal > before) {
    await rememberRaise(ctx, product, normal, now)
  }

  const saleEndsAt = !terms
    ? undefined
    : sale === undefined
      ? product.saleEndsAt
      : terms.lastDay === undefined
        ? undefined
        : saleEndOf(terms.lastDay)

  await ctx.db.patch(product._id, {
    price: terms ? Math.round(terms.price) : normal,
    regularPrice: terms ? normal : undefined,
    saleEndsAt,
    updatedAt: now,
  })
  await channelProductChanged(ctx, product._id)

  if (terms || isOnSale) {
    await noteInSettings(ctx, product.organizationId, { lastSaleAt: now })
  }

  if (saleEndsAt !== undefined && saleEndsAt !== stored.saleEndsAt) {
    await ctx.scheduler.runAt(saleEndsAt, internal.system.sale.finish, {
      productId: product._id as Id<"products">,
      endsAt: saleEndsAt,
    })
  }

  return null
}
