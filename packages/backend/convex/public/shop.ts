import { paginationOptsValidator } from "convex/server"
import { v } from "convex/values"
import { query, type QueryCtx } from "../_generated/server"
import { activeMonthly } from "../lib/monthly"
import { MAX_PRODUCTS } from "../lib/shop"
import { getShopSettings } from "../lib/shopStore"
import {
  getTelegramIntegration,
  ordersOnPage,
  publishedPage,
  sellsInChat,
} from "../lib/shopCheckoutStore"
import {
  cleanSearch,
  getProductOnSale,
  monthlyTermsOf,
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
  const terms = await monthlyTermsOf(ctx, organizationId)

  if (search) {
    const products = await productsOnSale(ctx, organizationId).take(
      MAX_PRODUCTS
    )

    return {
      ...NOTHING,
      page: await Promise.all(
        searchShop(products, search).map((product) =>
          toShopItem(ctx, product, terms)
        )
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
      result.page.map((product) => toShopItem(ctx, product, terms))
    ),
  }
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

    const terms = await monthlyTermsOf(ctx, args.organizationId)

    return {
      newest: await Promise.all(
        products.map((product) => toShopItem(ctx, product, terms))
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

/** What the owner paired with a product, as long as it can be bought. */
const goesWellWith = async (
  ctx: QueryCtx,
  organizationId: string,
  productId: string
): Promise<ShopItem[]> => {
  const id = ctx.db.normalizeId("products", productId)
  const pairs = (id ? await ctx.db.get(id) : null)?.goesWith ?? []
  const items = await Promise.all(
    pairs.map((pair) => getProductOnSale(ctx, organizationId, pair))
  )

  return items.filter((item): item is ShopItem => item?.available === true)
}

export const getProduct = query({
  args: { organizationId: v.string(), productId: v.string() },
  handler: async (ctx, args) => {
    const product = await getProductOnSale(
      ctx,
      args.organizationId,
      args.productId
    )

    if (!product || !(await sellsInChat(ctx, args.organizationId))) {
      return null
    }

    const goesWith = await goesWellWith(ctx, args.organizationId, product.id)

    const terms = product.monthly.length
      ? await monthlyTermsOf(ctx, args.organizationId)
      : null

    return {
      ...product,
      ...(terms?.note ? { monthlyNote: terms.note } : {}),
      ...(goesWith.length ? { goesWith } : {}),
    }
  },
})

/* ── the shop page ──────────────────────────────────────────────────────── */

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

    const telegram = await getTelegramIntegration(ctx, page.organizationId)
    const settings = await getShopSettings(ctx, page.organizationId)

    const theme = (
      await resolveWidgetSettings(ctx, { organizationId: page.organizationId })
    )?.theme

    return {
      slug: page.slug,
      name: page.name,
      language: page.language,
      organizationId: page.organizationId,
      /** In the chat, by the assistant. */
      takesOrders: await sellsInChat(ctx, page.organizationId),
      /** On the page itself, from the cart. */
      ordersHere: await ordersOnPage(ctx, page.organizationId),
      delivery: {
        fee: settings.deliveryFee ?? 0,
        freeFrom: settings.freeDeliveryFrom ?? null,
        note: settings.deliveryNote?.trim() || null,
      },
      /** The shop's own words on paying monthly; null when it does not offer it. */
      monthly: activeMonthly(settings.monthly)
        ? { note: settings.monthly?.note ?? null }
        : null,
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
