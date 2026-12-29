import { ConvexError, v } from "convex/values"
import { components, internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import {
  internalMutation,
  internalQuery,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server"
import { saveMessage } from "@convex-dev/agent"
import { orderSentences } from "../lib/chatSentences"
import {
  chooseOption,
  isAvailable,
  MAX_LINE_QUANTITY,
  MAX_ORDER_LINES,
  resolveProduct,
  searchProducts,
  scoreProduct,
  formatSom,
  type Quote,
} from "../lib/shop"
import { activeMonthly } from "../lib/monthly"
import { isDiscounted, priceNow } from "../lib/sale"
import { getShopSettings } from "../lib/shopStore"
import { productsOnSale, toShopItem } from "../lib/shopWindow"
import { ensureLinkedConversation } from "../lib/voiceConversations"
import {
  moneyInWords,
  sayExactly,
  voiceSentences,
  type SpokenLanguage,
} from "../lib/voiceSentences"
import type { VoiceSelling } from "../lib/voiceShopTools"
import { activeProducts } from "./shop"
import { resolveWidgetSettings } from "./widgetSettings"

/**
 * The shop as a voice call sees it. The screen and the voice both act on the
 * same row, and every price comes from the same place a chat order's does.
 */

type Call = Doc<"voiceShopCalls">
type Item = Call["items"][number]
export type VoiceQuote = { quote: Quote } | { problems: string[] }

/** What fits on the screen beside a talking assistant. */
const MAX_SHELF = 6
const MAX_SEEN = 30
/** Names of other products, for when the customer's word is not on the list. */
const MAX_OTHER_NAMES = 40

/** Whether this business sells in its calls, and why not when it does not. */
export const sellingState = async (ctx: QueryCtx, organizationId: string) => {
  const settings = await getShopSettings(ctx, organizationId)
  const workflow = await ctx.db
    .query("workflows")
    .withIndex("by_organization_id_and_active", (q) =>
      q.eq("organizationId", organizationId).eq("isActive", true)
    )
    .first()

  return {
    settings,
    takesOrders: settings.takesOrders,
    hasProducts: (await productsOnSale(ctx, organizationId).first()) !== null,
    // A published workflow runs the conversation itself and does not sell.
    hasWorkflow: Boolean(workflow?.publishedDefinition),
  }
}

/** Null for a call that does not sell: no tools, no extra words, no tokens. */
export const getSelling = internalQuery({
  args: { organizationId: v.string(), agentId: v.optional(v.string()) },
  handler: async (ctx, args): Promise<VoiceSelling | null> => {
    const widget = await resolveWidgetSettings(ctx, args)

    if (
      widget?.voiceCallSettings?.sellDuringCalls === false ||
      // An assistant with every tool switched off is not given these either.
      widget?.enabledToolIds?.length === 0
    ) {
      return null
    }

    const state = await sellingState(ctx, args.organizationId)

    if (!state.takesOrders || !state.hasProducts || state.hasWorkflow) {
      return null
    }

    const { deliveryFee, freeDeliveryFrom, deliveryNote } = state.settings
    const monthly = activeMonthly(state.settings.monthly)

    return {
      productCount: (await activeProducts(ctx, args.organizationId)).length,
      delivery: { deliveryFee, freeDeliveryFrom, deliveryNote },
      ...(monthly ? { monthly } : {}),
    }
  },
})

export const quoteItems = async (
  ctx: QueryCtx | MutationCtx,
  organizationId: string,
  items: Item[]
): Promise<VoiceQuote | null> =>
  items.length
    ? await ctx.runQuery(internal.system.shop.quote, {
        organizationId,
        items: items.map(({ name, option, quantity }) => ({
          product: name,
          quantity,
          ...(option ? { option } : {}),
        })),
      })
    : null

const unique = <T>(values: T[]) => Array.from(new Set(values))

const showOnShelf = (call: Call, ids: Id<"products">[]) => {
  const shelf = unique(ids).slice(0, MAX_SHELF)

  return shelf.length
    ? { shelf, seen: unique([...shelf, ...call.seen]).slice(0, MAX_SEEN) }
    : {}
}

/** The product joins what is on the screen, unless it is there already. */
const alsoOnShelf = (call: Call, ids: Id<"products">[]) =>
  ids.every((id) => call.shelf.includes(id))
    ? {}
    : showOnShelf(call, [...ids, ...call.shelf])

const sameLine = (item: Item, productId: string, option?: string) =>
  item.productId === productId && item.option === option

const setQuantity = (
  items: Item[],
  line: Omit<Item, "quantity">,
  quantity: number
) => {
  const at = items.findIndex((item) =>
    sameLine(item, line.productId, line.option)
  )

  if (quantity <= 0) {
    return items.filter((_, index) => index !== at)
  }

  return at < 0
    ? [...items, { ...line, quantity }]
    : items.map((item, index) => (index === at ? { ...item, quantity } : item))
}

const stockOf = (product: Doc<"products">, option?: string) =>
  product.options?.length
    ? product.options.find((item) => item.name === option)?.stock
    : product.stock

const saveBasket = async (ctx: MutationCtx, call: Call, items: Item[]) => {
  const next = { items, version: call.version + 1, updatedAt: Date.now() }
  await ctx.db.patch(call._id, next)

  return { ...call, ...next }
}

const basketAloud = async (
  ctx: MutationCtx,
  call: Call,
  language: SpokenLanguage
) => {
  const priced = await quoteItems(ctx, call.organizationId, call.items)

  return !priced
    ? "The basket is empty now."
    : "quote" in priced
      ? `The basket is on the screen. Nothing is ordered yet.${sayExactly(voiceSentences(language).basket(priced.quote))}`
      : `The order cannot be priced yet:\n- ${priced.problems.join("\n- ")}`
}

/* ── what the voice asks for ───────────────────────────────────────────── */

export const showProducts = async (
  ctx: MutationCtx,
  call: Call,
  query: string,
  language: SpokenLanguage
) => {
  const products = await activeProducts(ctx, call.organizationId)
  const matches = searchProducts(products, query)
  const best = matches[0] ? scoreProduct(matches[0], query) : 0
  // One loosely shared word is not worth a place on a small screen.
  const shown = matches
    .filter((product) => scoreProduct(product, query) >= best * 0.6)
    .slice(0, MAX_SHELF)

  await ctx.db.patch(call._id, {
    ...showOnShelf(
      call,
      shown.map((product) => product._id)
    ),
    language,
    updatedAt: Date.now(),
  })

  const lines = await Promise.all(
    shown.map(async (product) => {
      const item = await toShopItem(ctx, product)
      const left = (count: number | null) => (count ? ` (${count} left)` : "")
      const inStock = item.options.filter((option) => option.available)
      const stock = !item.available
        ? "SOLD OUT"
        : item.options.length
          ? `sizes or variants in stock: ${inStock.map((option) => `${option.name}${left(option.left)}`).join(", ")}`
          : `in stock${left(item.left)}`

      const price = isDiscounted(product)
        ? voiceSentences(language).salePrice(product)
        : moneyInWords(product.price, language)

      return `- ${product.name}: ${formatSom(product.price)}, say "${price}"; ${stock}${product.description ? `; ${product.description.replace(/\s+/g, " ").slice(0, 160)}` : ""}`
    })
  )
  const others = products
    .filter((product) => !shown.includes(product))
    .slice(0, MAX_OTHER_NAMES)
    .map((product) => product.name)
    .join(", ")

  return [
    shown.length
      ? `On the customer's screen now:\n${lines.join("\n")}\n\nThey can see all of this. Say one or two short sentences about what fits best and ask one question.`
      : "Nothing on the list matches those words, and nothing new was put on the screen.",
    shown.length < 3 && others
      ? `Other products in this shop: ${others}. If one of these is what they mean, call again with its exact name.`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n")
}

export const changeBasket = async (
  ctx: MutationCtx,
  call: Call,
  changes: Array<{ product: string; option?: string; quantity: number }>,
  language: SpokenLanguage
) => {
  const products = await activeProducts(ctx, call.organizationId)
  const problems: string[] = []
  const touched: Id<"products">[] = []
  let items = call.items

  for (const change of changes.slice(0, MAX_ORDER_LINES)) {
    const { quantity } = change
    const found = resolveProduct(products, change.product)

    if (!Number.isInteger(quantity) || quantity < 0) {
      problems.push(`How many of ${change.product}? Ask for a whole number.`)
      continue
    }

    if (!("product" in found)) {
      touched.push(...found.candidates.map((item) => item._id))
      problems.push(
        found.candidates.length
          ? `"${change.product}" could be: ${found.candidates.map((item) => item.name).join(" / ")}. Ask which one.`
          : `"${change.product}" is not on the product list.`
      )
      continue
    }

    const { product } = found
    const inBasket = items.filter((item) => item.productId === product._id)
    let option: string | undefined

    if (product.options?.length) {
      const said = change.option?.trim()
      const inStock = product.options.filter((item) => item.stock !== 0)
      // The only size of it in the basket, or on sale, needs no asking.
      const chosen = said
        ? chooseOption(product.options, said, [])
        : inBasket.length === 1
          ? inBasket[0]!.option
          : inStock.length === 1
            ? inStock[0]!.name
            : null

      if (!chosen) {
        touched.push(product._id)
        const choices = inStock.map((item) => item.name).join(", ")
        problems.push(
          choices
            ? `${product.name}: which size or variant? In stock: ${choices}. They are on the screen.`
            : `${product.name} is sold out.`
        )
        continue
      }
      option = chosen
    }

    const label = option ? `${product.name} (${option})` : product.name
    const stock = stockOf(product, option)

    if (quantity > 0 && stock !== undefined && quantity > stock) {
      touched.push(product._id)
      problems.push(
        stock > 0
          ? `Only ${stock} of ${label} left, so the basket was not changed.`
          : `${label} is sold out.`
      )
      continue
    }

    if (quantity > MAX_LINE_QUANTITY) {
      problems.push(`At most ${MAX_LINE_QUANTITY} of ${label} in one order.`)
      continue
    }

    if (quantity > 0) touched.push(product._id)
    items = setQuantity(
      items,
      {
        productId: product._id,
        name: product.name,
        ...(option ? { option } : {}),
      },
      quantity
    )
  }

  await ctx.db.patch(call._id, { ...alsoOnShelf(call, touched), language })

  if (items.length > MAX_ORDER_LINES) {
    return `One order can hold at most ${MAX_ORDER_LINES} different products.`
  }

  const changed = items !== call.items
  const next = changed ? await saveBasket(ctx, call, items) : call

  if (problems.length === 0) {
    return await basketAloud(ctx, next, language)
  }

  return `Tell the customer in your own short words:\n- ${problems.join("\n- ")}${
    changed
      ? `\n\nThe rest was done. ${await basketAloud(ctx, next, language)}`
      : ""
  }`
}

export const openForm = async (
  ctx: MutationCtx,
  call: Call,
  language: SpokenLanguage
) => {
  const priced = await quoteItems(ctx, call.organizationId, call.items)

  await ctx.db.patch(call._id, { language })

  return !priced
    ? "The basket is empty, so there is nothing to order yet. Ask what they would like."
    : "quote" in priced
      ? `The order form is on the screen. The order is NOT placed yet.${sayExactly(voiceSentences(language).form(priced.quote.total))}`
      : `The order form cannot be used yet:\n- ${priced.problems.join("\n- ")}`
}

/* ── what the customer taps ────────────────────────────────────────────── */

/** Returns what to tell the voice, or null when there is nothing to say. */
export const tap = async (
  ctx: MutationCtx,
  call: Call,
  args: { productId: string; option?: string; quantity?: number }
): Promise<string | null> => {
  const id = ctx.db.normalizeId("products", args.productId)
  const product = id ? await ctx.db.get(id) : null
  const line = call.items.find((item) =>
    sameLine(item, args.productId, args.option)
  )

  // A line can outlive its product, and must still be possible to take out.
  if (args.quantity === 0) {
    if (!line) return null
    const next = await saveBasket(
      ctx,
      call,
      call.items.filter((item) => item !== line)
    )

    return `The customer took ${line.name}${line.option ? ` (${line.option})` : ""} out of the basket. ${await basketAloud(ctx, next, call.language ?? "uz")}`
  }

  if (
    !product ||
    product.organizationId !== call.organizationId ||
    !product.isActive
  ) {
    return null
  }

  const label = args.option ? `${product.name} (${args.option})` : product.name

  if (args.quantity === undefined) {
    const { price } = priceNow(product)

    return `The customer tapped ${product.name}, ${formatSom(price)}, to hear about it.${product.description ? ` About it: ${product.description.replace(/\s+/g, " ").slice(0, 300)}.` : ""} ${
      !isAvailable(product)
        ? "It is SOLD OUT. Say so and offer something close to it."
        : product.options?.length
          ? "Say one short sentence about it and ask which size or variant."
          : "Say one short sentence about it and ask if they want it."
    }`
  }

  if (
    product.options?.length
      ? !product.options.some((option) => option.name === args.option)
      : args.option !== undefined
  ) {
    return null
  }

  const stock = stockOf(product, args.option)
  const quantity = Math.min(args.quantity, MAX_LINE_QUANTITY, stock ?? Infinity)

  if (
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity === line?.quantity ||
    (!line && call.items.length >= MAX_ORDER_LINES)
  ) {
    return null
  }

  const next = await saveBasket(
    ctx,
    call,
    setQuantity(
      call.items,
      {
        productId: product._id,
        name: product.name,
        ...(args.option ? { option: args.option } : {}),
      },
      quantity
    )
  )

  return `The customer tapped ${label} on the screen: ${quantity} in the basket. ${await basketAloud(ctx, next, call.language ?? "uz")}`
}

/* ── the order ─────────────────────────────────────────────────────────── */

export type PlacedInCall =
  | { status: "placed"; number: number; total: number; say: string }
  | { status: "changed"; total: number; say: string }
  | { status: "refused"; problems: string[] }

/** What was said a little before the first product still belongs to the order. */
const LEAD_IN_MS = 2 * 60 * 1000

export const placeOrder = internalMutation({
  args: {
    callId: v.id("voiceShopCalls"),
    agreedTotal: v.number(),
    customerName: v.string(),
    phone: v.string(),
    address: v.string(),
  },
  handler: async (ctx, args): Promise<PlacedInCall> => {
    const call = (await ctx.db.get(args.callId))!
    const voice = await ctx.db.get(call.conversationId)

    if (!voice) {
      throw new ConvexError({ refused: ["This call was not found."] })
    }

    const chat = await ensureLinkedConversation(ctx, voice, {
      status: "unresolved",
      since: call._creationTime - LEAD_IN_MS,
      reuseFinished: false,
    })
    const result = await ctx.runMutation(internal.system.shop.placeOrder, {
      organizationId: call.organizationId,
      threadId: chat.threadId,
      items: call.items.map(({ name, option, quantity }) => ({
        product: name,
        quantity,
        ...(option ? { option } : {}),
      })),
      agreedTotal: args.agreedTotal,
      customerName: args.customerName,
      phone: args.phone,
      address: args.address,
      source: "voice",
    })
    const language = call.language ?? "uz"

    // Thrown, so that no empty chat is left behind by an order that was not
    // placed. The caller turns these back into an answer.
    if (result.status === "refused") {
      throw new ConvexError({ refused: result.problems })
    }
    if (result.status === "changed") {
      throw new ConvexError({ changed: result.quote.total })
    }

    await ctx.db.patch(voice._id, { linkedConversationId: chat.conversationId })

    const order = (await ctx.db
      .query("orders")
      .withIndex("by_organization_id_and_number", (q) =>
        q.eq("organizationId", call.organizationId).eq("number", result.number)
      )
      .first())!

    await ctx.db.patch(call._id, {
      items: [],
      version: call.version + 1,
      orders: [
        ...call.orders.filter((item) => item.orderId !== order._id),
        {
          orderId: order._id,
          number: result.number,
          total: result.total,
          version: call.version,
        },
      ],
      updatedAt: Date.now(),
    })

    if (result.status === "placed") {
      await saveMessage(ctx, components.agent, {
        threadId: chat.threadId,
        message: {
          role: "assistant",
          content: orderSentences({ language, isCyrillicUzbek: false }).placed(
            result.number,
            result.total
          ),
        },
      })
    }

    return {
      status: "placed",
      number: result.number,
      total: result.total,
      say: voiceSentences(language).placed(result.number, result.total),
    }
  },
})
