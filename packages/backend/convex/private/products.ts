import { ConvexError, v } from "convex/values"
import type { Doc, Id } from "../_generated/dataModel"
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server"
import { requireOrganizationIdentity } from "../lib/organizationIdentity"
import { enforceRateLimit } from "../lib/rateLimits"
import { MAX_GOES_WITH } from "../lib/loyalty"
import {
  MAX_PRICE,
  MAX_PRODUCT_OPTIONS,
  MAX_PRODUCTS,
  normalizeWords,
  type ProductOption,
} from "../lib/shop"
import { afterStockChanged } from "../lib/orderHooks"
import { getShopSettings, listProducts } from "../lib/shopStore"

const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const MAX_STOCK = 1_000_000

const invalid = (message: string) =>
  new ConvexError({ code: "INVALID_INPUT", message })

const productFields = {
  name: v.string(),
  description: v.optional(v.string()),
  price: v.number(),
  stock: v.optional(v.number()),
  options: v.optional(
    v.array(v.object({ name: v.string(), stock: v.optional(v.number()) }))
  ),
}

const checkStock = (stock?: number) => {
  if (
    stock !== undefined &&
    (!Number.isInteger(stock) || stock < 0 || stock > MAX_STOCK)
  ) {
    throw invalid("Stock must be a whole number.")
  }

  return stock
}

const cleanProduct = (input: {
  name: string
  description?: string
  price: number
  stock?: number
  options?: ProductOption[]
}) => {
  const name = input.name.replace(/\s+/g, " ").trim()

  if (!name || name.length > 120) {
    throw invalid("Give the product a name of up to 120 characters.")
  }

  if (!(input.price > 0) || input.price > MAX_PRICE) {
    throw invalid("Enter a price above zero.")
  }

  const options = (input.options ?? [])
    .map((option) => ({
      name: option.name.replace(/\s+/g, " ").trim().slice(0, 40),
      stock: checkStock(option.stock),
    }))
    .filter((option) => option.name)

  if (options.length > MAX_PRODUCT_OPTIONS) {
    throw invalid(`A product can have up to ${MAX_PRODUCT_OPTIONS} options.`)
  }

  if (
    new Set(options.map((option) => normalizeWords(option.name))).size !==
    options.length
  ) {
    throw invalid("Two options have the same name.")
  }

  return {
    name,
    description: input.description?.trim().slice(0, 1000) || undefined,
    price: Math.round(input.price),
    // With options the stock is counted per option, so there is only one truth.
    stock: options.length ? undefined : checkStock(input.stock),
    options: options.length ? options : undefined,
  }
}

/** The chosen products, all of this shop and none of them the product itself. */
const cleanGoesWith = (
  ids: Id<"products">[] | undefined,
  products: Doc<"products">[],
  self?: Id<"products">
) => {
  const own = new Set(products.map((product) => product._id))
  const chosen = Array.from(new Set(ids)).filter(
    (id) => own.has(id) && id !== self
  )

  if (chosen.length > MAX_GOES_WITH) {
    throw invalid("Choose up to 3 products that go well with this one.")
  }

  return chosen.length ? chosen : undefined
}

const assertNameIsFree = (
  products: Doc<"products">[],
  name: string,
  except?: Id<"products">
) => {
  const wanted = normalizeWords(name)

  // The assistant tells products apart by name.
  if (
    products.some(
      (product) =>
        product._id !== except && normalizeWords(product.name) === wanted
    )
  ) {
    throw invalid("You already have a product with this name.")
  }
}

const getOwned = async (
  ctx: QueryCtx | MutationCtx,
  productId: Id<"products">
) => {
  const { orgId } = await requireOrganizationIdentity(ctx)
  const product = await ctx.db.get(productId)

  if (!product || product.organizationId !== orgId) {
    throw new ConvexError({ code: "NOT_FOUND", message: "Product not found" })
  }

  return { organizationId: orgId, product }
}

const releaseImage = async (
  ctx: MutationCtx,
  storageId: Id<"_storage"> | undefined
) => {
  if (!storageId) {
    return
  }

  const owner = await ctx.db
    .query("storageObjects")
    .withIndex("by_storage_id", (q) => q.eq("storageId", storageId))
    .unique()

  if (owner) {
    await ctx.db.delete(owner._id)
  }

  await ctx.storage.delete(storageId)
}

/**
 * Takes ownership of a freshly uploaded photo. Storage ids say nothing about
 * who they belong to, so one that is already claimed is refused untouched.
 */
const claimImage = async (
  ctx: MutationCtx,
  organizationId: string,
  storageId: Id<"_storage">
) => {
  const metadata = await ctx.db.system.get(storageId)
  const owner = await ctx.db
    .query("storageObjects")
    .withIndex("by_storage_id", (q) => q.eq("storageId", storageId))
    .unique()

  if (!metadata || owner) {
    throw invalid("Upload the photo again.")
  }

  if (
    !metadata.contentType?.startsWith("image/") ||
    metadata.size > MAX_IMAGE_BYTES
  ) {
    throw invalid("Choose an image of up to 5 MB.")
  }

  await ctx.db.insert("storageObjects", {
    storageId,
    organizationId,
    purpose: "product_image",
    createdAt: Date.now(),
  })
}

export const getShop = query({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const [products, settings] = await Promise.all([
      listProducts(ctx, orgId),
      getShopSettings(ctx, orgId),
    ])

    return {
      settings,
      products: await Promise.all(
        products
          .sort((left, right) => right.createdAt - left.createdAt)
          .map(async (product) => ({
            _id: product._id,
            name: product.name,
            description: product.description,
            price: product.price,
            stock: product.stock,
            options: product.options,
            isActive: product.isActive,
            goesWith: product.goesWith,
            imageUrl: product.imageStorageId
              ? await ctx.storage.getUrl(product.imageStorageId)
              : null,
          }))
      ),
    }
  },
})

export const generateImageUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    const { identity } = await requireOrganizationIdentity(ctx)
    await enforceRateLimit(ctx, "productImageUploadByUser", {
      key: identity.subject,
      message: "Too many image uploads. Please wait a moment and try again.",
    })

    return await ctx.storage.generateUploadUrl()
  },
})

export const create = mutation({
  args: {
    ...productFields,
    imageStorageId: v.optional(v.id("_storage")),
    goesWith: v.optional(v.array(v.id("products"))),
  },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const product = cleanProduct(args)
    const existing = await listProducts(ctx, orgId)

    if (existing.length >= MAX_PRODUCTS) {
      throw invalid(`You can list up to ${MAX_PRODUCTS} products.`)
    }

    assertNameIsFree(existing, product.name)

    if (args.imageStorageId) {
      await claimImage(ctx, orgId, args.imageStorageId)
    }

    const now = Date.now()

    return await ctx.db.insert("products", {
      organizationId: orgId,
      ...product,
      goesWith: cleanGoesWith(args.goesWith, existing),
      imageStorageId: args.imageStorageId,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    })
  },
})

export const update = mutation({
  args: {
    productId: v.id("products"),
    ...productFields,
    /** Unset keeps the photo, null removes it. */
    imageStorageId: v.optional(v.union(v.id("_storage"), v.null())),
    /** Unset keeps what goes well with it, an empty list clears it. */
    goesWith: v.optional(v.array(v.id("products"))),
  },
  handler: async (ctx, args) => {
    const { organizationId, product } = await getOwned(ctx, args.productId)
    const next = cleanProduct(args)

    const products = await listProducts(ctx, organizationId)

    assertNameIsFree(products, next.name, product._id)

    if (args.imageStorageId) {
      await claimImage(ctx, organizationId, args.imageStorageId)
    }

    if (args.imageStorageId !== undefined) {
      await releaseImage(ctx, product.imageStorageId)
    }

    await ctx.db.patch(product._id, {
      ...next,
      ...(args.imageStorageId !== undefined
        ? { imageStorageId: args.imageStorageId ?? undefined }
        : {}),
      ...(args.goesWith !== undefined
        ? { goesWith: cleanGoesWith(args.goesWith, products, product._id) }
        : {}),
      updatedAt: Date.now(),
    })
    await afterStockChanged(ctx, product._id)
  },
})

export const setActive = mutation({
  args: { productId: v.id("products"), isActive: v.boolean() },
  handler: async (ctx, args) => {
    const { product } = await getOwned(ctx, args.productId)
    await ctx.db.patch(product._id, {
      isActive: args.isActive,
      updatedAt: Date.now(),
    })
    await afterStockChanged(ctx, product._id)
  },
})

export const remove = mutation({
  args: { productId: v.id("products") },
  handler: async (ctx, args) => {
    const { product } = await getOwned(ctx, args.productId)
    await releaseImage(ctx, product.imageStorageId)
    await ctx.db.delete(product._id)
  },
})

/** Rows pasted from a spreadsheet. A name already on the list is skipped. */
export const createMany = mutation({
  args: { products: v.array(v.object(productFields)) },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)

    if (args.products.length > MAX_PRODUCTS) {
      throw invalid(`You can list up to ${MAX_PRODUCTS} products.`)
    }

    const existing = await listProducts(ctx, orgId)
    const names = new Set(existing.map((item) => normalizeWords(item.name)))
    const now = Date.now()
    let added = 0

    for (const input of args.products) {
      const product = cleanProduct(input)
      const key = normalizeWords(product.name)

      if (names.has(key)) {
        continue
      }

      if (names.size >= MAX_PRODUCTS) {
        throw invalid(`You can list up to ${MAX_PRODUCTS} products.`)
      }

      names.add(key)
      await ctx.db.insert("products", {
        organizationId: orgId,
        ...product,
        isActive: true,
        // The list is newest first; this keeps the pasted order.
        createdAt: now - added,
        updatedAt: now,
      })
      added += 1
    }

    return { added, skipped: args.products.length - added }
  },
})

export const saveSettings = mutation({
  args: {
    takesOrders: v.boolean(),
    deliveryFee: v.optional(v.number()),
    freeDeliveryFrom: v.optional(v.number()),
    deliveryNote: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)

    for (const amount of [args.deliveryFee, args.freeDeliveryFrom]) {
      if (amount !== undefined && !(amount >= 0 && amount <= MAX_PRICE)) {
        throw invalid("Enter the amount in so'm.")
      }
    }

    const settings = {
      organizationId: orgId,
      takesOrders: args.takesOrders,
      deliveryFee: args.deliveryFee ? Math.round(args.deliveryFee) : undefined,
      freeDeliveryFrom: args.freeDeliveryFrom
        ? Math.round(args.freeDeliveryFrom)
        : undefined,
      deliveryNote: args.deliveryNote?.trim().slice(0, 500) || undefined,
      updatedAt: Date.now(),
    }
    const existing = await ctx.db
      .query("shopSettings")
      .withIndex("by_organization_id", (q) => q.eq("organizationId", orgId))
      .unique()

    if (existing) {
      await ctx.db.replace(existing._id, settings)
    } else {
      await ctx.db.insert("shopSettings", settings)
    }
  },
})
