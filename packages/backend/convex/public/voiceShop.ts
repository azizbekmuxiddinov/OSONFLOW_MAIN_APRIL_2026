import { ConvexError, v, type Infer } from "convex/values"
import { internal } from "../_generated/api"
import type { Id } from "../_generated/dataModel"
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server"
import { enforceRateLimit } from "../lib/rateLimits"
import { priceNow } from "../lib/sale"
import { normalizePhone } from "../lib/shop"
import { listContactOrders } from "../lib/shopStore"
import { toShopItem, type ShopItem } from "../lib/shopWindow"
import { openVoiceConversation } from "../lib/voiceConversations"
import {
  sayExactly,
  voiceSentences,
  type SpokenLanguage,
} from "../lib/voiceSentences"
import {
  CHANGE_BASKET_TOOL,
  OPEN_ORDER_FORM_TOOL,
  SHOW_PRODUCTS_TOOL,
} from "../lib/voiceShopTools"
import { requireContactSession } from "../lib/widgetAuth"
import {
  changeBasket,
  openForm,
  quoteItems,
  showProducts,
  tap,
  type PlacedInCall,
} from "../system/voiceShop"

/**
 * Shopping during a voice call. The voice runs in the visitor's browser, so
 * everything here can be called with hand-written arguments: a visitor only
 * ever reaches their own call, and no answer names a price from the outside.
 */

const languageValidator = v.union(
  v.literal("uz"),
  v.literal("ru"),
  v.literal("en")
)

const callArgs = {
  callId: v.id("voiceShopCalls"),
  contactSessionId: v.id("contactSessions"),
}

const requireCall = async (
  ctx: QueryCtx | MutationCtx,
  args: {
    callId: Id<"voiceShopCalls">
    contactSessionId: Id<"contactSessions">
  }
) => {
  const session = await requireContactSession(ctx, {
    contactSessionId: args.contactSessionId,
  })
  const call = await ctx.db.get(args.callId)

  if (
    !call ||
    call.contactSessionId !== session._id ||
    call.organizationId !== session.organizationId
  ) {
    throw new ConvexError({ code: "NOT_FOUND", message: "Call not found" })
  }

  return call
}

const limit = async (
  ctx: MutationCtx,
  organizationId: string,
  contactSessionId: string
) => {
  await enforceRateLimit(ctx, "voiceShopBySession", {
    key: `${organizationId}:${contactSessionId}`,
  })
  await enforceRateLimit(ctx, "voiceShopByOrg", { key: organizationId })
}

/** The first time products come up in a call. Null: this shop does not sell. */
export const openCall = mutation({
  args: {
    organizationId: v.string(),
    contactSessionId: v.id("contactSessions"),
    provider: v.union(v.literal("openai_realtime"), v.literal("gemini_live")),
    agentId: v.optional(v.string()),
    language: v.optional(languageValidator),
  },
  returns: v.union(v.id("voiceShopCalls"), v.null()),
  handler: async (ctx, args): Promise<Id<"voiceShopCalls"> | null> => {
    const { organizationId, contactSessionId, provider } = args
    await requireContactSession(ctx, { contactSessionId, organizationId })
    await limit(ctx, organizationId, contactSessionId)

    const selling = await ctx.runQuery(internal.system.voiceShop.getSelling, {
      organizationId,
      agentId: args.agentId,
    })

    if (!selling) {
      return null
    }

    return await ctx.db.insert("voiceShopCalls", {
      organizationId,
      contactSessionId,
      conversationId: await openVoiceConversation(ctx, {
        organizationId,
        contactSessionId,
        provider,
      }),
      shelf: [],
      seen: [],
      items: [],
      orders: [],
      version: 0,
      language: args.language,
      updatedAt: Date.now(),
    })
  },
})

const textOf = (value: unknown, length: number) =>
  typeof value === "string" ? value.trim().slice(0, length) : ""

/** Runs what the voice asked for and returns what it should know or say. */
export const runTool = mutation({
  args: { ...callArgs, name: v.string(), args: v.any() },
  returns: v.string(),
  handler: async (ctx, { name, args: given, ...ids }): Promise<string> => {
    const call = await requireCall(ctx, ids)
    await limit(ctx, call.organizationId, call.contactSessionId)

    const args = (given && typeof given === "object" ? given : {}) as Record<
      string,
      unknown
    >
    const language: SpokenLanguage =
      args.language === "uz" || args.language === "ru" || args.language === "en"
        ? args.language
        : (call.language ?? "uz")

    switch (name) {
      case SHOW_PRODUCTS_TOOL:
        return await showProducts(ctx, call, textOf(args.query, 120), language)
      case CHANGE_BASKET_TOOL:
        return await changeBasket(
          ctx,
          call,
          (Array.isArray(args.changes) ? args.changes : []).flatMap((change) =>
            change && typeof change === "object" && textOf(change.product, 200)
              ? [
                  {
                    product: textOf(change.product, 200),
                    option:
                      typeof change.option === "number"
                        ? String(change.option)
                        : textOf(change.option, 80) || undefined,
                    quantity: Number(change.quantity ?? 1),
                  },
                ]
              : []
          ),
          language
        )
      case OPEN_ORDER_FORM_TOOL:
        return await openForm(ctx, call, language)
      default:
        return "There is no such tool."
    }
  },
})

/**
 * The customer's finger. Without a quantity they only want to hear about the
 * product; 0 takes it out. Returns what to tell the voice.
 */
export const tapProduct = mutation({
  args: {
    ...callArgs,
    productId: v.string(),
    option: v.optional(v.string()),
    quantity: v.optional(v.number()),
  },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, args): Promise<string | null> => {
    const call = await requireCall(ctx, args)
    await limit(ctx, call.organizationId, call.contactSessionId)

    return await tap(ctx, call, args)
  },
})

const lineValidator = v.object({
  productId: v.string(),
  name: v.string(),
  option: v.union(v.string(), v.null()),
  quantity: v.number(),
  price: v.number(),
  imageUrl: v.union(v.string(), v.null()),
  /** How many can be had; null when nobody counts them. */
  most: v.union(v.number(), v.null()),
})

/** Everything the call screen shows, live: a price or the last pair can go. */
export const getCall = query({
  args: callArgs,
  handler: async (ctx, args) => {
    const call = await requireCall(ctx, args)
    const itemsOf = async (ids: Id<"products">[]) =>
      (
        await Promise.all(
          ids.map(async (id): Promise<ShopItem | null> => {
            const product = await ctx.db.get(id)
            return product?.isActive ? await toShopItem(ctx, product) : null
          })
        )
      ).filter((item) => item !== null)

    const lines: Array<Infer<typeof lineValidator>> = await Promise.all(
      call.items.map(async (item) => {
        const product = await ctx.db.get(item.productId)
        const option = product?.options?.find(
          (choice) => choice.name === item.option
        )
        const stock = !product?.isActive
          ? 0
          : product.options?.length
            ? option
              ? option.stock
              : 0
            : product.stock

        return {
          productId: item.productId,
          name: item.name,
          option: item.option ?? null,
          quantity: item.quantity,
          price: product ? priceNow(product).price : 0,
          imageUrl: product?.imageStorageId
            ? await ctx.storage.getUrl(product.imageStorageId)
            : null,
          // Enough to stop a wrong order, not the owner's whole stock.
          most: stock !== undefined && stock <= item.quantity ? stock : null,
        }
      })
    )
    const priced = await quoteItems(ctx, call.organizationId, call.items)
    const quote = priced && "quote" in priced ? priced.quote : null
    const [last] = await listContactOrders(ctx, call.contactSessionId, 1)
    const placed = call.orders[call.orders.length - 1]

    return {
      version: call.version,
      shelf: await itemsOf(call.shelf),
      seen: await itemsOf(call.seen),
      lines,
      deliveryFee: quote?.deliveryFee ?? null,
      total: quote?.total ?? null,
      order: placed ? { number: placed.number, total: placed.total } : null,
      // Typed earlier by this same visitor in this same browser.
      details: last
        ? { name: last.customerName, phone: last.phone, address: last.address }
        : null,
    }
  },
})

/** The one way a call ends in an order: the customer's own tap. */
export const placeOrder = mutation({
  args: {
    ...callArgs,
    version: v.number(),
    agreedTotal: v.number(),
    name: v.string(),
    phone: v.string(),
    address: v.string(),
  },
  handler: async (
    ctx,
    args
  ): Promise<PlacedInCall | { status: "badPhone" | "badAddress" }> => {
    const call = await requireCall(ctx, args)
    await limit(ctx, call.organizationId, call.contactSessionId)

    const speech = voiceSentences(call.language ?? "uz")
    // The second of two quick taps, or a retry after the answer was lost.
    const done = call.orders.find((order) => order.version === args.version)

    if (done) {
      return {
        status: "placed",
        number: done.number,
        total: done.total,
        say: speech.placed(done.number, done.total),
      }
    }

    const phone = normalizePhone(args.phone)
    const address = args.address.trim().slice(0, 300)

    if (!phone) return { status: "badPhone" }
    if (address.length < 4) return { status: "badAddress" }

    const priced = await quoteItems(ctx, call.organizationId, call.items)

    if (!priced)
      return { status: "refused", problems: ["The basket is empty."] }

    // The basket is not the one they were looking at when they pressed.
    if (args.version !== call.version && "quote" in priced) {
      const { total } = priced.quote
      return { status: "changed", total, say: speech.changed(total) }
    }

    try {
      return await ctx.runMutation(internal.system.voiceShop.placeOrder, {
        callId: call._id,
        agreedTotal: args.agreedTotal,
        customerName: args.name.trim().slice(0, 80),
        phone,
        address,
      })
    } catch (error) {
      const data =
        error instanceof ConvexError
          ? (error.data as { refused?: string[]; changed?: number })
          : null

      if (data?.changed !== undefined) {
        return {
          status: "changed",
          total: data.changed,
          say: speech.changed(data.changed),
        }
      }
      if (data?.refused) {
        return { status: "refused", problems: data.refused }
      }
      throw error
    }
  },
})

/** What a caller who rang back is told about, so nothing starts from zero. */
export const resumeNote = query({
  args: callArgs,
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, args): Promise<string | null> => {
    const call = await requireCall(ctx, args)
    const priced = await quoteItems(ctx, call.organizationId, call.items)

    return priced && "quote" in priced
      ? `The call was cut off and the customer is back. Their basket is still here. Greet them in a few words first.${sayExactly(voiceSentences(call.language ?? "uz").basket(priced.quote))}`
      : null
  },
})
