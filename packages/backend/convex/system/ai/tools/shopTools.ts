import { createTool } from "@convex-dev/agent"
import z from "zod"
import { internal } from "../../../_generated/api"
import type { ActionCtx } from "../../../_generated/server"
import { extractAgentMessageText } from "../../../lib/agentMessageText"
import {
  answeredAfterQuote,
  chatSinceQuote,
  customerTypedCode,
  lastCustomerTurn,
  mentionsPromoCode,
} from "../../../lib/promos"
import {
  customerGaveAddress,
  customerGavePhone,
  customerSaidYes,
  customerSawTotal,
  deliveryFeeFor,
  describeLine,
  describeQuote,
  formatSom,
  lastExchange,
  nameBesidePhone,
  normalizePhone,
  phoneGiven,
  type ChatLine,
  type Quote,
  type RequestedLine,
} from "../../../lib/shop"
import {
  orderSentences,
  sendThis,
  speechOf,
} from "../../../lib/chatSentences"
import type { PromoQuoteResult } from "../../promos"
import { supportAgent } from "../agents/supportAgent"

/**
 * Selling in the chat. The tools exist only for an organization with products,
 * and everything a customer could be hurt by — a price, an address, an order
 * nobody agreed to — is checked here in code, not left to the prompt.
 */

export const FIND_PRODUCTS_TOOL = "find_products"
export const PLACE_ORDER_TOOL = "place_order"
export const CANCEL_ORDER_TOOL = "cancel_order"

/** Prices and stock move, so an answer that used one of these is never reused. */
export const SHOP_TOOL_NAMES = [
  FIND_PRODUCTS_TOOL,
  PLACE_ORDER_TOOL,
  CANCEL_ORDER_TOOL,
]

type ShopOrder = {
  number: number
  status: "new" | "sent" | "delivered" | "cancelled"
  items: Array<{ name: string; option?: string; quantity: number }>
  total: number
  phone: string
  address: string
  customerName: string
  createdAt: number
}

export type ShopChatContext = {
  settings: {
    deliveryFee?: number
    freeDeliveryFrom?: number
    deliveryNote?: string
    updatedAt: number
  }
  productCount: number
  orders: ShopOrder[]
  /** Never shown to the model: only whether there are any, and the cache. */
  promoKeys: string[]
}

export const loadShopChatContext = async (
  ctx: Pick<ActionCtx, "runQuery">,
  args: {
    organizationId: string
    threadId?: string
    /** An assistant with every tool switched off is not given these either. */
    enabledToolIds?: unknown[]
  }
): Promise<ShopChatContext | null> =>
  args.enabledToolIds?.length === 0
    ? null
    : await ctx.runQuery((internal as any).system.shop.getChatContext, {
        organizationId: args.organizationId,
        threadId: args.threadId,
      })

/**
 * Added to the reply cache's tool fingerprint. Only the delivery rules count:
 * they are in the prompt, so an answer can repeat them without a tool call,
 * while products and prices only ever reach an answer through one.
 */
export const shopFingerprint = (shop: ShopChatContext | null) =>
  shop
    ? `|shop@${shop.settings.updatedAt}${shop.promoKeys.length ? "+codes" : ""}`
    : ""

/** A message whose answer belongs to this customer alone, so it is never reused. */
export const isPersonalToShopper = (
  shop: ShopChatContext | null,
  text: string
) =>
  shop !== null &&
  (shop.orders.length > 0 || mentionsPromoCode(text, shop.promoKeys))

export const productQuerySchema = z.object({
  query: z
    .string()
    .describe(
      "What the customer is looking for, in a few words. Add the same thing in Uzbek and Russian if they used another word for it."
    ),
})

export const placeOrderSchema = z.object({
  items: z
    .array(
      z.object({
        product: z.string().describe("The product's name exactly as listed"),
        option: z
          .string()
          .optional()
          .describe("The chosen size or variant, if the product has options"),
        quantity: z.number().int(),
      })
    )
    .describe("Everything in the order"),
  customer_name: z.string().optional(),
  phone: z.string().optional().describe("As the customer wrote it"),
  address: z
    .string()
    .optional()
    .describe("Delivery address, as the customer wrote it"),
  note: z.string().optional().describe("Anything else they asked for"),
  confirmed: z
    .boolean()
    .describe(
      "true only when the customer has seen the total and said yes to it. false to get the exact total first."
    ),
})

/** Only a shop that has promo codes pays for the extra field. */
const placeOrderWithCodeSchema = placeOrderSchema.extend({
  promo_code: z
    .string()
    .optional()
    .describe("A promo code the customer typed, exactly as they typed it"),
})

export const loadChat = async (
  ctx: any,
  threadId: string
): Promise<ChatLine[]> => {
  const messages = await supportAgent.listMessages(ctx, {
    threadId,
    excludeToolMessages: true,
    paginationOpts: { numItems: 60, cursor: null },
  })

  return [...messages.page]
    .sort(
      (left: any, right: any) =>
        left.order - right.order || left.stepOrder - right.stepOrder
    )
    .flatMap((item: any) => {
      const role = item?.message?.role
      const text = extractAgentMessageText(item)

      return (role === "user" || role === "assistant") && text
        ? [{ role, text, turn: item.order } as ChatLine]
        : []
    })
}

const showQuote = (
  quote: Quote,
  lead: string,
  customer: { chat: ChatLine[]; phone: string; address: string }
) => {
  const speech = speechOf(customer.chat)

  if (speech) {
    return `${lead}\n\n${describeQuote(quote)}\n\nThe order is NOT placed yet. Ask the customer to confirm.${sendThis(orderSentences(speech).askYes(quote, customer.phone, customer.address))}`
  }

  return `${lead}\n\n${describeQuote(quote)}\n\nThe order is NOT placed yet. Show the customer the items, ${quote.discount === undefined ? "" : "the discount, "}delivery and the total written in full digits (${formatSom(quote.total)}), with their address and phone, and ask them to confirm. Payment is in cash on delivery.`
}

export const buildShopTools = (
  organizationId: string,
  shop: ShopChatContext,
  { withPhotos = true }: { withPhotos?: boolean } = {}
) => {
  const tools: Record<string, any> = {
    [FIND_PRODUCTS_TOOL]: createTool({
      description:
        "Look up the shop's products: prices, sizes or variants, how many are left, photos.",
      inputSchema: productQuerySchema,
      execute: async (ctx, args): Promise<string> =>
        await ctx.runQuery((internal as any).system.shop.findProducts, {
          organizationId,
          query: args.query,
          withPhotos,
        }),
    }),
    [PLACE_ORDER_TOOL]: createTool({
      description:
        "Get the exact total for an order (confirmed: false), or place it once the customer has agreed (confirmed: true).",
      inputSchema: shop.promoKeys.length
        ? placeOrderWithCodeSchema
        : placeOrderSchema,
      execute: async (
        ctx,
        args: z.infer<typeof placeOrderWithCodeSchema>
      ): Promise<string> => {
        if (!ctx.threadId) {
          return "Missing thread ID"
        }

        const chat = await loadChat(ctx, ctx.threadId)
        const saidYes = customerSaidYes(chat)
        const items: RequestedLine[] = await ctx.runQuery(
          (internal as any).system.shop.settleOptions,
          {
            organizationId,
            chat,
            items: args.items.map((item) => ({
              product: item.product,
              quantity: item.quantity,
              ...(item.option?.trim() ? { option: item.option.trim() } : {}),
            })),
          }
        )
        const promoCode = args.promo_code?.trim().slice(0, 60) || undefined

        if (promoCode && !customerTypedCode(promoCode, chat)) {
          return "The customer has not typed that promo code. Never suggest, complete or guess a code. Call again without promo_code, or with exactly what they typed."
        }

        const typedPhone = normalizePhone(args.phone ?? "") ?? phoneGiven(chat)
        const priced: PromoQuoteResult = promoCode
          ? await ctx.runMutation((internal as any).system.promos.quote, {
              organizationId,
              items,
              threadId: ctx.threadId,
              promoCode,
              ...(typedPhone ? { phone: typedPhone } : {}),
            })
          : await ctx.runQuery((internal as any).system.shop.quote, {
              organizationId,
              items,
              threadId: ctx.threadId,
            })

        if ("alreadyPlaced" in priced) {
          const { number, total, withThisCode } = priced.alreadyPlaced
          return withThisCode
            ? `This order was already placed as number ${number}, total ${formatSom(total)}, with the promo code. Nothing new was created. Tell the customer their order is accepted.`
            : `These products are already ordered as number ${number}, total ${formatSom(total)}, without this promo code. Nothing was changed, and the code was not checked. If the customer wants to try the code, offer to cancel that order and place it again with the code.`
        }

        const quote = "quote" in priced ? priced.quote : null
        const codeProblem = "quote" in priced ? priced.codeProblem : undefined
        const shown = ("quote" in priced && priced.shown) || null
        const usesCodes = Boolean(promoCode || shown)
        const remember = async (next: Quote) => {
          if (usesCodes) {
            await ctx.runMutation(
              (internal as any).system.promos.rememberQuote,
              {
                organizationId,
                threadId: ctx.threadId,
                total: next.total,
                turn: lastCustomerTurn(chat),
                ...(next.promoCode ? { promoCode: next.promoCode } : {}),
              }
            )
          }
        }

        if (quote) {
          await ctx.runMutation((internal as any).system.autopilot.noteQuote, {
            organizationId,
            threadId: ctx.threadId,
            items,
            total: quote.total,
            ...(typedPhone ? { phone: typedPhone } : {}),
          })
        }

        const problemLead = codeProblem
          ? `${codeProblem} Tell the customer that. `
          : ""

        // The last one may be gone because this very customer just bought it;
        // only the transaction below can tell that apart from sold out.
        const repeatedTotal = shop.orders.find(
          (order) =>
            order.status === "new" && order.items.length === items.length
        )?.total

        if (!quote && !((args.confirmed || saidYes) && repeatedTotal)) {
          return `The order cannot be placed yet:\n- ${(priced as { problems: string[] }).problems.join("\n- ")}`
        }

        const previous = shop.orders.find((order) => order.phone)
        const phone = typedPhone
        const address = args.address?.trim() ?? ""
        const missing: string[] = []

        if (
          !phone ||
          (phone !== previous?.phone && !customerGavePhone(phone, chat))
        ) {
          missing.push("their phone number")
        }

        if (
          address.length < 4 ||
          (address !== previous?.address && !customerGaveAddress(address, chat))
        ) {
          missing.push("their delivery address")
        }

        if (missing.length > 0) {
          if (quote) {
            await remember(quote)
          }

          return `${quote ? `${problemLead}Prices so far:\n${describeQuote(quote)}\n\n` : ""}The order is NOT placed yet. Still needed from the customer: ${missing.join(" and ")}. Ask for it; never fill it in yourself.`
        }

        const customer = { chat, phone: phone!, address }
        const agreedTotal = quote?.total ?? repeatedTotal!

        // A plain yes to this very total counts even when the assistant forgets
        // to pass it on.
        const isConfirmed =
          args.confirmed ||
          (saidYes && customerSawTotal(agreedTotal, lastExchange(chat)))

        if (quote && (!isConfirmed || codeProblem)) {
          await remember(quote)
          return showQuote(
            quote,
            codeProblem
              ? `${problemLead}The exact price without it:`
              : "The exact price:",
            customer
          )
        }

        // Once a code has come up the chat holds two totals, and only the last
        // one handed over, answered since, is what the customer agreed to.
        const hasAgreed =
          usesCodes && quote
            ? shown !== null &&
              answeredAfterQuote(shown, agreedTotal, chat) &&
              customerSawTotal(agreedTotal, chatSinceQuote(shown, chat))
            : customerSawTotal(agreedTotal, chat)

        if (quote && !hasAgreed) {
          await remember(quote)
          return showQuote(
            quote,
            shown?.promoCode && !promoCode && shown.total !== quote.total
              ? `The customer was last shown ${formatSom(shown.total)} with the promo code ${shown.promoCode}. ${shop.promoKeys.length ? "This is the price without it. If they still want the code, call again with promo_code." : "That code no longer works. Tell the customer that. The price without it:"}`
              : "The customer has not been shown this total yet, so they cannot have agreed to it.",
            customer
          )
        }

        const result = await ctx.runMutation(
          (internal as any).system.shop.placeOrder,
          {
            organizationId,
            threadId: ctx.threadId,
            items,
            agreedTotal,
            customerName:
              args.customer_name?.trim().slice(0, 80) ||
              nameBesidePhone(phone!, chat, address),
            phone: phone!,
            address: address.slice(0, 300),
            note: args.note?.trim().slice(0, 500) || undefined,
            ...(promoCode ? { promoCode } : {}),
          }
        )

        const speech = speechOf(chat)

        switch (result.status) {
          case "placed":
            return `Order placed. Number ${result.number}, total ${formatSom(result.total)}, cash on delivery. Tell the customer it is accepted, with the order number.${sendThis(speech && orderSentences(speech).placed(result.number, result.total))}`
          case "duplicate":
            return `This order was already placed as number ${result.number}. Nothing new was created. Tell the customer their order is accepted.`
          case "changed":
            await remember(result.quote)
            return showQuote(
              result.quote,
              result.codeProblem
                ? `${result.codeProblem} Tell the customer that. The price without it:`
                : "The price has just changed.",
              customer
            )
          default:
            return `The order cannot be placed:\n- ${result.problems.join("\n- ")}`
        }
      },
    }),
  }

  if (shop.orders.some((order) => order.status === "new")) {
    tools[CANCEL_ORDER_TOOL] = createTool({
      description:
        "Cancel an order the customer already placed, when they clearly ask for that.",
      inputSchema: z.object({
        order_number: z.number().int().optional(),
      }),
      execute: async (ctx, args): Promise<string> => {
        if (!ctx.threadId) {
          return "Missing thread ID"
        }

        const result = await ctx.runMutation(
          (internal as any).system.shop.cancelByCustomer,
          {
            organizationId,
            threadId: ctx.threadId,
            number: args.order_number,
          }
        )

        switch (result.status) {
          case "cancelled":
            return `Order ${result.numbers[0]} is cancelled.`
          case "which":
            return `There is more than one open order: ${result.numbers.join(", ")}. Ask which one.`
          case "too_late":
            return "That order has already been sent, so it cannot be cancelled here. Offer to pass this to a person."
          default:
            return "This customer has no such order."
        }
      },
    })
  }

  return tools
}

const STATUS_WORDS: Record<ShopOrder["status"], string> = {
  new: "accepted, not sent yet",
  sent: "on its way",
  delivered: "delivered",
  cancelled: "cancelled",
}

const agoWords = (at: number, now: number) => {
  const minutes = Math.max(0, Math.round((now - at) / 60_000))
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  return hours < 48 ? `${hours} h ago` : `${Math.round(hours / 24)} days ago`
}

/**
 * What the assistant is told about selling. Tool calls are not kept in the
 * conversation it re-reads, so orders already placed are listed here; without
 * that it would offer to place the same one again.
 */
export const buildShopGuidance = (shop: ShopChatContext, now: number) => {
  const { deliveryFee, freeDeliveryFrom, deliveryNote } = shop.settings
  const delivery = [
    deliveryFee ? `Delivery costs ${formatSom(deliveryFee)}` : "Delivery is free",
    deliveryFee &&
    freeDeliveryFrom !== undefined &&
    deliveryFeeFor(freeDeliveryFrom, shop.settings) === 0
      ? `, free for orders from ${formatSom(freeDeliveryFrom)}`
      : "",
    ".",
    deliveryNote ? ` ${deliveryNote}` : "",
  ].join("")
  const orders = shop.orders.map(
    (order) =>
      `- Number ${order.number}: ${order.items.map(describeLine).join(", ")}; ${formatSom(order.total)}; ${STATUS_WORDS[order.status]}; placed ${agoWords(order.createdAt, now)}; phone ${order.phone}; address ${order.address}`
  )

  return `## Selling
You can sell this shop's products in this chat (${shop.productCount} on the list). ${delivery} Payment is only in cash on delivery: never offer cards, transfers or payment links. Write prices as so'm in Uzbek and English, сум in Russian, сўм in Uzbek Cyrillic.

- For anything about what is sold, prices, sizes or stock, call **${FIND_PRODUCTS_TOOL}** first, on every such message. Its prices and stock win over anything else you know. Never name a product or price it did not return, and never offer a discount.
- If a result has a photo, put its ![...](...) in your answer exactly as given, for at most three products.
- To take an order, ask in one short message for what is missing: which product and size, how many, delivery address, phone number. Then call **${PLACE_ORDER_TOOL}** with confirmed: false, send the customer the text it gives you, word for word.
- When they agree, call **${PLACE_ORDER_TOOL}** again with the same details and confirmed: true. An order exists only after that call says it is placed: never tell a customer it is accepted before.${
    shop.promoKeys.length
      ? `\n- If the customer types a promo code, pass it in promo_code on every **${PLACE_ORDER_TOOL}** call and tell them what comes back. It can only be checked together with an order. Never bring up, suggest or guess a code, and if they ask for one, say they can type it here if they have it.`
      : ""
  }${
    orders.length
      ? `\n\nThis customer's orders, newest first (already placed, do not place them again):\n${orders.join("\n")}`
      : ""
  }`
}
