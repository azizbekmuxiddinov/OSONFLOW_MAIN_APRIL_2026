import type { Doc } from "../_generated/dataModel"
import type { QueryCtx } from "../_generated/server"
import {
  activeMonthly,
  monthlyPrices,
  type MonthlyPrice,
  type MonthlyTerms,
} from "./monthly"
import { isDiscounted, priceNow } from "./sale"
import { getShopSettings } from "./shopStore"
import { isAvailable, normalizeWords, searchProducts } from "./shop"

/**
 * The products as a customer may see them, in the widget and on the shop page.
 * Everything public goes through `toShopItem`, which names each field it lets
 * out, so a new column on a product is private until somebody adds it here.
 */

/** Up to this many the exact number is a reason to hurry, above it a secret. */
export const FEW_LEFT = 3

export const PAGE_SIZE = 24
const MAX_SEARCH_RESULTS = 48
const MAX_SEARCH_LENGTH = 80

export type ShopItem = {
  id: string
  name: string
  description: string | null
  /** What is charged now. */
  price: number
  /** The price before the sale, crossed out; null when there is no sale. */
  regularPrice: number | null
  /** The first moment after the sale; null when it has no last day. */
  saleEndsAt: number | null
  /** Every way to pay it monthly on the shop's own terms, shortest first. */
  monthly: MonthlyPrice[]
  imageUrl: string | null
  available: boolean
  /** Only set when there are a few. */
  left: number | null
  options: Array<{ name: string; available: boolean; left: number | null }>
}

const fewLeft = (stock?: number) =>
  stock !== undefined && stock > 0 && stock <= FEW_LEFT ? stock : null

export const toShopItem = async (
  ctx: QueryCtx,
  stored: Doc<"products">,
  terms: MonthlyTerms | null = null
): Promise<ShopItem> => {
  const product = priceNow(stored)
  const isOnSale = isDiscounted(product)

  return {
    id: product._id,
    name: product.name,
    description: product.description ?? null,
    price: product.price,
    regularPrice: isOnSale ? product.regularPrice : null,
    saleEndsAt: isOnSale ? (product.saleEndsAt ?? null) : null,
    monthly: monthlyPrices(terms, product.price),
    imageUrl: product.imageStorageId
      ? await ctx.storage.getUrl(product.imageStorageId)
      : null,
    available: isAvailable(product),
    left: product.options?.length ? null : fewLeft(product.stock),
    options: (product.options ?? []).map((option) => ({
      name: option.name,
      available: option.stock !== 0,
      left: fewLeft(option.stock),
    })),
  }
}

export const monthlyTermsOf = async (ctx: QueryCtx, organizationId: string) =>
  activeMonthly((await getShopSettings(ctx, organizationId)).monthly)

/** On sale, newest first: the order of the owner's own list. */
export const productsOnSale = (ctx: QueryCtx, organizationId: string) =>
  ctx.db
    .query("products")
    .withIndex("by_organization_id_and_active", (q) =>
      q.eq("organizationId", organizationId).eq("isActive", true)
    )
    .order("desc")

export const getProductOnSale = async (
  ctx: QueryCtx,
  organizationId: string,
  productId: string
) => {
  const id = ctx.db.normalizeId("products", productId)
  const product = id ? await ctx.db.get(id) : null

  return product?.organizationId === organizationId && product.isActive
    ? await toShopItem(ctx, product, await monthlyTermsOf(ctx, organizationId))
    : null
}

/** Close enough to stand under an exact match: another word for it. */
const SAME_THING = 0.65

/**
 * Search as it is typed: every word has to start a word of the product, in
 * either alphabet. Other words for the same thing come after those, and wrong
 * letters are only guessed at when nothing else was found.
 */
export const searchShop = <
  T extends {
    name: string
    description?: string | null
    options?: Array<{ name: string }>
  },
>(
  products: T[],
  search: string
): T[] => {
  const words = normalizeWords(search).split(" ").filter(Boolean)

  if (words.length === 0) {
    return []
  }

  const inWords = (text: string) => {
    const own = normalizeWords(text).split(" ")
    return words.every((word) => own.some((item) => item.startsWith(word)))
  }
  const byName = products.filter((product) => inWords(product.name))
  const byAll = products.filter(
    (product) =>
      !byName.includes(product) &&
      inWords(
        [
          product.name,
          product.description ?? "",
          ...(product.options ?? []).map((option) => option.name),
        ].join(" ")
      )
  )
  const found = [...byName, ...byAll]
  // With something found, only what is sure to be the same thing joins it.
  const close = searchProducts(
    products,
    search,
    found.length ? SAME_THING : undefined
  ).filter((product) => !found.includes(product))

  return [...found, ...close].slice(0, MAX_SEARCH_RESULTS)
}

export const cleanSearch = (search?: string) =>
  search?.trim().slice(0, MAX_SEARCH_LENGTH) ?? ""
