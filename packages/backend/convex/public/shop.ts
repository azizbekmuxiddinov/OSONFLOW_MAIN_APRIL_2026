import { paginationOptsValidator } from "convex/server"
import { v } from "convex/values"
import type { Doc } from "../_generated/dataModel"
import { query, type QueryCtx } from "../_generated/server"
import { MAX_PRODUCTS } from "../lib/shop"
import { getShopSettings } from "../lib/shopStore"
import {
  cleanSearch,
  getProductOnSale,
  PAGE_SIZE,
  productsOnSale,
  searchShop,
  toShopItem,
  type ShopItem,
} from "../lib/shopWindow"
import { resolveWidgetSettings } from "../system/widgetSettings"

/**
 * The shop window. Reachable by anyone who knows an organization id (the
 * widget) or a published address (the shop page), like the widget's own
 * settings, and so without a contact session: looking around must not create a
 * visitor. It holds only what the assistant would tell any stranger. See
 * `toShopItem` for exactly what leaves the server.
 */

const HOME_PRODUCTS = 3

type ShopItemPage = {
  page: ShopItem[]
  isDone: boolean
  continueCursor: string
}

type PaginationOpts = { numItems: number; cursor: string | null }

const NOTHING: ShopItemPage = { page: [], isDone: true, continueCursor: "" }

const pageOfProducts = async (
  ctx: QueryCtx,
  organizationId: string,
  args: { search?: string; paginationOpts: PaginationOpts }
): Promise<ShopItemPage> => {
  const search = cleanSearch(args.search)

  if (search) {
    const products = await productsOnSale(ctx, organizationId).take(
      MAX_PRODUCTS
    )

    return {
      ...NOTHING,
      page: await Promise.all(
        searchShop(products, search).map((product) => toShopItem(ctx, product))
      ),
    }
  }

  const numItems = Math.floor(args.paginationOpts.numItems)
  const result = await productsOnSale(ctx, organizationId).paginate({
    ...args.paginationOpts,
    numItems: numItems >= 1 ? Math.min(numItems, PAGE_SIZE) : PAGE_SIZE,
  })

  return {
    ...result,
    page: await Promise.all(
      result.page.map((product) => toShopItem(ctx, product))
    ),
  }
}

/**
 * Whether the assistant takes orders in this business's chat. A published
 * workflow runs the chat itself and does not sell.
 */
const sellsInChat = async (ctx: QueryCtx, organizationId: string) => {
  const settings = await getShopSettings(ctx, organizationId)

  if (!settings.takesOrders) {
    return false
  }

  const workflow = await ctx.db
    .query("workflows")
    .withIndex("by_organization_id_and_active", (q) =>
      q.eq("organizationId", organizationId).eq("isActive", true)
    )
    .first()

  return !workflow?.publishedDefinition
}

/* ── the widget ─────────────────────────────────────────────────────────── */

/** The newest few for the widget's home screen; null when there is no shop. */
export const getWidgetShop = query({
  args: { organizationId: v.string() },
  handler: async (ctx, args) => {
    const products = await productsOnSale(ctx, args.organizationId).take(
      HOME_PRODUCTS
    )

    if (
      products.length === 0 ||
      !(await sellsInChat(ctx, args.organizationId))
    ) {
      return null
    }

    return {
      newest: await Promise.all(
        products.map((product) => toShopItem(ctx, product))
      ),
    }
  },
})

export const listProducts = query({
  args: {
    organizationId: v.string(),
    search: v.optional(v.string()),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) =>
    (await sellsInChat(ctx, args.organizationId))
      ? await pageOfProducts(ctx, args.organizationId, args)
      : NOTHING,
})

export const getProduct = query({
  args: { organizationId: v.string(), productId: v.string() },
  handler: async (ctx, args) => {
    const product = await getProductOnSale(
      ctx,
      args.organizationId,
      args.productId
    )

    return product && (await sellsInChat(ctx, args.organizationId))
      ? product
      : null
  },
})

/* ── the shop page ──────────────────────────────────────────────────────── */

const publishedPage = async (
  ctx: QueryCtx,
  slug: string
): Promise<Doc<"shopPages"> | null> => {
  const address = await ctx.db
    .query("shopAddresses")
    .withIndex("by_slug", (q) => q.eq("slug", slug.toLowerCase()))
    .unique()

  if (!address) {
    return null
  }

  const page = await ctx.db
    .query("shopPages")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", address.organizationId)
    )
    .unique()

  return page?.isPublished ? page : null
}

/**
 * Null when nobody has this address or its page is off; the two look the same
 * from outside. An address the business has since left still answers, with
 * `slug` naming the current one, so a printed QR code keeps working.
 */
export const getPage = query({
  args: { slug: v.string() },
  handler: async (ctx, args) => {
    const page = await publishedPage(ctx, args.slug)

    if (!page) {
      return null
    }

    const telegram = await ctx.db
      .query("telegramIntegrations")
      .withIndex("by_organization_id", (q) =>
        q.eq("organizationId", page.organizationId)
      )
      .first()

    const theme = (
      await resolveWidgetSettings(ctx, { organizationId: page.organizationId })
    )?.theme

    return {
      slug: page.slug,
      name: page.name,
      language: page.language,
      organizationId: page.organizationId,
      takesOrders: await sellsInChat(ctx, page.organizationId),
      telegramBot:
        telegram?.isEnabled && telegram.status === "connected"
          ? (telegram.botUsername ?? null)
          : null,
      // The look the business already chose for its chat.
      color: theme?.primaryColor ?? null,
      logoUrl: theme?.logoUrl || null,
    }
  },
})

export const listPageProducts = query({
  args: {
    slug: v.string(),
    search: v.optional(v.string()),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const page = await publishedPage(ctx, args.slug)

    return page ? await pageOfProducts(ctx, page.organizationId, args) : NOTHING
  },
})

export const getPageProduct = query({
  args: { slug: v.string(), productId: v.string() },
  handler: async (ctx, args) => {
    const page = await publishedPage(ctx, args.slug)

    return page
      ? await getProductOnSale(ctx, page.organizationId, args.productId)
      : null
  },
})
