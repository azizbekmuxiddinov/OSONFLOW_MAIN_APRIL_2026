import type { Doc } from "../_generated/dataModel"
import type { QueryCtx } from "../_generated/server"
import {
  isAvailable,
  normalizeWords,
  searchProducts,
  type ShopProduct,
} from "./shop"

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
  price: number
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
  product: Doc<"products">
): Promise<ShopItem> => ({
  id: product._id,
  name: product.name,
  description: product.description ?? null,
  price: product.price,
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
})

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
    ? await toShopItem(ctx, product)
    : null
}

/**
 * Search as it is typed: every word has to start a word of the product, in
 * either alphabet. Only when that finds nothing are looser matches offered.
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

  const loose = () =>
    // Scored by their words alone.
    searchProducts(products as unknown as ShopProduct[], search) as unknown[]

  return (found.length ? found : (loose() as T[])).slice(0, MAX_SEARCH_RESULTS)
}

export const cleanSearch = (search?: string) =>
  search?.trim().slice(0, MAX_SEARCH_LENGTH) ?? ""
