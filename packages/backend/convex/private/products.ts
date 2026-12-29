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
import { channelProductChanged } from "../lib/channelHooks"
import { afterStockChanged } from "../lib/orderHooks"
import { getShopSettings, listProducts } from "../lib/shopStore"
import {
  MAX_MARKUP,
  MAX_MONTHLY_NOTE,
  MAX_MONTHLY_PLANS,
  MAX_MONTHS,
} from "../lib/monthly"
import { normalPriceOf, priceNow, type SaleTerms } from "../lib/sale"
import { changePrice, endSale } from "../lib/saleStore"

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

const saleTermsValidator = v.object({
  price: v.number(),
  lastDay: v.optional(v.string()),
})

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
    const [products, settings, row] = await Promise.all([
      listProducts(ctx, orgId),
      getShopSettings(ctx, orgId),
      ctx.db
        .query("shopSettings")
        .withIndex("by_organization_id", (q) => q.eq("organizationId", orgId))
        .unique(),
    ])
    const raised = new Map(
      (row?.raisedPrices ?? []).map((item) => [item.productId, item])
    )

    return {
      settings,
      products: await Promise.all(
        products
          .sort((left, right) => right.createdAt - left.createdAt)
          .map(async (product) => ({
            _id: product._id,
            name: product.name,
            description: product.description,
            /** What is charged now; `regularPrice` is only set on a sale. */
            price: product.price,
            regularPrice: product.regularPrice,
            saleEndsAt: product.saleEndsAt,
            raised: raised.get(product._id),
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

type ProductInput = Parameters<typeof cleanProduct>[0] & {
  goesWith?: Id<"products">[]
}

/** Puts a product on sale, from the dashboard or from the team's Telegram. */
export const createProductForOrganization = async (
  ctx: MutationCtx,
  organizationId: string,
  input: ProductInput & { imageStorageId?: Id<"_storage"> }
) => {
  const product = cleanProduct(input)
  const existing = await listProducts(ctx, organizationId)

  if (existing.length >= MAX_PRODUCTS) {
    throw invalid(`You can list up to ${MAX_PRODUCTS} products.`)
  }

  assertNameIsFree(existing, product.name)

  if (input.imageStorageId) {
    await claimImage(ctx, organizationId, input.imageStorageId)
  }

  const now = Date.now()

  return await ctx.db.insert("products", {
    organizationId,
    ...product,
    goesWith: cleanGoesWith(input.goesWith, existing),
    imageStorageId: input.imageStorageId,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  })
}

export const create = mutation({
  args: {
    ...productFields,
    imageStorageId: v.optional(v.id("_storage")),
    goesWith: v.optional(v.array(v.id("products"))),
  },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)

    return await createProductForOrganization(ctx, orgId, args)
  },
})

/**
 * Saves a product the caller has checked the ownership of. `price` is what it
 * costs without a sale; see `changePrice` for what happens to a sale.
 */
export const updateProductForOrganization = async (
  ctx: MutationCtx,
  product: Doc<"products">,
  input: ProductInput & {
    /** Unset keeps the photo, null removes it. */
    imageStorageId?: Id<"_storage"> | null
    /** Unset leaves a sale as it is, null ends it. */
    sale?: SaleTerms | null
  }
) => {
  const { price, ...next } = cleanProduct(input)
  const products = await listProducts(ctx, product.organizationId)

  assertNameIsFree(products, next.name, product._id)

  if (input.imageStorageId) {
    await claimImage(ctx, product.organizationId, input.imageStorageId)
  }

  if (input.imageStorageId !== undefined) {
    await releaseImage(ctx, product.imageStorageId)
  }

  const problem = await changePrice(ctx, product, { price, sale: input.sale })

  if (problem) {
    throw invalid(problem)
  }

  await ctx.db.patch(product._id, {
    ...next,
    ...(input.imageStorageId !== undefined
      ? { imageStorageId: input.imageStorageId ?? undefined }
      : {}),
    ...(input.goesWith !== undefined
      ? { goesWith: cleanGoesWith(input.goesWith, products, product._id) }
      : {}),
    updatedAt: Date.now(),
  })
  await afterStockChanged(ctx, product._id)
}

export const setProductActive = async (
  ctx: MutationCtx,
  product: Doc<"products">,
  isActive: boolean
) => {
  await ctx.db.patch(product._id, { isActive, updatedAt: Date.now() })
  await afterStockChanged(ctx, product._id)
}

export const update = mutation({
  args: {
    productId: v.id("products"),
    ...productFields,
    /** Unset keeps the photo, null removes it. */
    imageStorageId: v.optional(v.union(v.id("_storage"), v.null())),
    /** Unset keeps what goes well with it, an empty list clears it. */
    goesWith: v.optional(v.array(v.id("products"))),
    /** Unset leaves a sale as it is, null ends it. */
    sale: v.optional(v.union(saleTermsValidator, v.null())),
  },
  handler: async (ctx, args) => {
    const { product } = await getOwned(ctx, args.productId)

    await updateProductForOrganization(ctx, product, args)
  },
})

export const setActive = mutation({
  args: { productId: v.id("products"), isActive: v.boolean() },
  handler: async (ctx, args) => {
    const { product } = await getOwned(ctx, args.productId)

    await setProductActive(ctx, product, args.isActive)
  },
})

export const remove = mutation({
  args: { productId: v.id("products") },
  handler: async (ctx, args) => {
    const { product } = await getOwned(ctx, args.productId)
    await releaseImage(ctx, product.imageStorageId)
    await ctx.db.delete(product._id)
    await channelProductChanged(ctx, product._id)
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

/**
 * Several products at once. The owner was shown each new price before saving,
 * so those exact prices are saved, and a product whose normal price is no
 * longer the one they were shown is left alone.
 */
export const startSales = mutation({
  args: {
    items: v.array(
      v.object({
        productId: v.id("products"),
        normalPrice: v.number(),
        price: v.number(),
      })
    ),
    lastDay: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)

    if (args.items.length > MAX_PRODUCTS) {
      throw invalid(`You can list up to ${MAX_PRODUCTS} products.`)
    }

    let started = 0
    let firstProblem: string | null = null

    for (const item of args.items) {
      const product = await ctx.db.get(item.productId)

      if (product?.organizationId !== orgId) {
        continue
      }

      const problem =
        normalPriceOf(priceNow(product)) !== item.normalPrice
          ? "A price has just changed. Check the new prices and save again."
          : await changePrice(ctx, product, {
              price: item.normalPrice,
              sale: { price: item.price, lastDay: args.lastDay },
            })

      if (problem) {
        firstProblem ??= problem
      } else {
        started += 1
      }
    }

    if (started === 0) {
      throw invalid(firstProblem ?? "Choose the products again.")
    }

    return { started, skipped: args.items.length - started }
  },
})

export const endSaleNow = mutation({
  args: { productId: v.id("products") },
  handler: async (ctx, args) => {
    const { product } = await getOwned(ctx, args.productId)
    await endSale(ctx, product)
  },
})

/** The owner's own terms for paying monthly. Nothing is shown until `isOn`. */
export const saveMonthly = mutation({
  args: {
    isOn: v.boolean(),
    plans: v.array(v.object({ months: v.number(), markup: v.number() })),
    minOrder: v.optional(v.number()),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const plans = [...args.plans].sort(
      (left, right) => left.months - right.months
    )

    if (args.isOn && plans.length === 0) {
      throw invalid("Add how many months customers can pay over.")
    }

    if (
      plans.length > MAX_MONTHLY_PLANS ||
      new Set(plans.map((plan) => plan.months)).size !== plans.length ||
      plans.some(
        ({ months }) =>
          !Number.isInteger(months) || months < 2 || months > MAX_MONTHS
      )
    ) {
      throw invalid("Each line needs its own number of months, from 2 to 36.")
    }

    if (
      plans.some(
        ({ markup }) =>
          !Number.isInteger(markup) || markup < 0 || markup > MAX_MARKUP
      )
    ) {
      throw invalid("Enter what you add as a percent from 0 to 200.")
    }

    if (
      args.minOrder !== undefined &&
      !(args.minOrder >= 0 && args.minOrder <= MAX_PRICE)
    ) {
      throw invalid("Enter the amount in so'm.")
    }

    const changes = {
      monthly: {
        isOn: args.isOn,
        plans,
        minOrder: args.minOrder ? Math.round(args.minOrder) : undefined,
        note: args.note?.trim().slice(0, MAX_MONTHLY_NOTE) || undefined,
      },
      updatedAt: Date.now(),
    }
    const existing = await ctx.db
      .query("shopSettings")
      .withIndex("by_organization_id", (q) => q.eq("organizationId", orgId))
      .unique()

    if (existing) {
      await ctx.db.patch(existing._id, changes)
    } else {
      await ctx.db.insert("shopSettings", {
        organizationId: orgId,
        takesOrders: true,
        ...changes,
      })
    }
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
      await ctx.db.patch(existing._id, settings)
    } else {
      await ctx.db.insert("shopSettings", settings)
    }
  },
})
