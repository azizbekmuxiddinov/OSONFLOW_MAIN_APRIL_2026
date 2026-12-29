import { internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import type { OrderUpdateLanguage } from "../lib/orderUpdates"
import { applyPromo, findPromo } from "../lib/promoStore"
import { promoProblem } from "../lib/promos"
import { applyDiscount, quoteOrder } from "../lib/shop"
import { getShopSettings } from "../lib/shopStore"
import {
  isRecord,
  type JsonRecord,
  type RuntimeVariables,
} from "../lib/workflowEngine"
import {
  answerOrder,
  beginOrder,
  type OrderInput,
  type OrderState,
} from "../lib/workflowOrder"
import {
  answerProducts,
  NOTHING_FOUND_PORT,
  showProducts,
  type ProductsState,
  type StepReply,
  type StepTurn,
} from "../lib/workflowProducts"
import { activeProducts } from "./shop"

/**
 * The Products and Take an order steps with the shop behind them. The runtime
 * passes its conversation; the builder's test run passes none, and then the
 * order is worked out to the last so'm but never placed.
 */

export const isShopStepType = (type: string | undefined) =>
  type === "products" || type === "order"

type ShopStepArgs = {
  organizationId: string
  type: string
  data: JsonRecord
  variables: RuntimeVariables
  language: OrderUpdateLanguage
  /** The step's paths that lead somewhere. */
  wired: string[]
  /** Given together, when the customer answered a step already running. */
  state?: unknown
  reply?: StepReply
}

type LiveConversation = Pick<
  Doc<"conversations">,
  "threadId" | "contactSessionId"
>

const runProducts = async (
  ctx: QueryCtx | MutationCtx,
  { organizationId, data, variables, language, wired, state, reply }: ShopStepArgs
) => {
  const input = {
    data,
    variables,
    language,
    products: await activeProducts(ctx, organizationId),
    hasNonePath: wired.includes(NOTHING_FOUND_PORT),
    photoOf: async (product: { imageStorageId?: string }) =>
      product.imageStorageId
        ? await ctx.storage.getUrl(product.imageStorageId as Id<"_storage">)
        : null,
  }

  return reply && isRecord(state) && state.kind === "products"
    ? await answerProducts(input, state as ProductsState, reply)
    : await showProducts(input)
}

const runOrder = async (
  ctx: QueryCtx | MutationCtx,
  { organizationId, data, variables, language, wired, state, reply }: ShopStepArgs,
  shop: Pick<OrderInput, "place"> & {
    judgeCode: (
      code: string,
      quote: Parameters<typeof applyDiscount>[0],
      phone: string
    ) => Promise<Parameters<typeof applyDiscount>[0] | null>
  }
) => {
  const [products, settings] = await Promise.all([
    activeProducts(ctx, organizationId),
    getShopSettings(ctx, organizationId),
  ])
  const input: OrderInput = {
    data,
    variables,
    language,
    wired,
    products,
    takesOrders: settings.takesOrders,
    price: async ({ items, promoCode, phone }) => {
      const priced = quoteOrder(products, items, settings)

      if ("problems" in priced) {
        return priced
      }

      const reduced = promoCode
        ? await shop.judgeCode(promoCode, priced.quote, phone)
        : null

      return {
        quote: reduced ?? priced.quote,
        isCodeRefused: Boolean(promoCode) && !reduced,
      }
    },
    place: shop.place,
  }

  return reply && isRecord(state) && state.kind === "order"
    ? await answerOrder(input, state as OrderState, reply)
    : await beginOrder(input)
}

export const runShopStep = async (
  ctx: MutationCtx,
  conversation: LiveConversation,
  args: ShopStepArgs
): Promise<StepTurn> => {
  if (args.type === "products") {
    return await runProducts(ctx, args)
  }

  return await runOrder(ctx, args, {
    judgeCode: async (typed, quote, phone) => {
      const applied = await applyPromo(ctx, {
        organizationId: args.organizationId,
        typed,
        quote,
        phone,
        contactSessionId: conversation.contactSessionId,
      })

      return "quote" in applied ? applied.quote : null
    },
    place: async ({ items, promoCode, phone, name, address, agreedTotal }) =>
      await ctx.runMutation(internal.system.shop.placeOrder, {
        organizationId: args.organizationId,
        threadId: conversation.threadId,
        items,
        agreedTotal,
        customerName: name,
        phone,
        address,
        ...(promoCode ? { promoCode } : {}),
        source: "workflow",
      }),
  })
}

/** The number a test run shows: no order has it, and none is placed. */
const TEST_ORDER_NUMBER = 0

/** The same step for the builder's test run. Reads the shop, writes nothing. */
export const previewShopStep = async (
  ctx: QueryCtx,
  args: ShopStepArgs
): Promise<StepTurn> => {
  if (args.type === "products") {
    return await runProducts(ctx, args)
  }

  return await runOrder(ctx, args, {
    judgeCode: async (typed, quote) => {
      const promo = await findPromo(ctx, args.organizationId, typed)

      return promo &&
        !promoProblem(promo, {
          typed,
          subtotal: quote.subtotal,
          now: Date.now(),
          usedByCustomer: false,
        })
        ? applyDiscount(quote, promo)
        : null
    },
    place: async ({ agreedTotal }) => ({
      status: "placed",
      number: TEST_ORDER_NUMBER,
      total: agreedTotal,
    }),
  })
}
