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
  namesOldPrice,
  nameBesidePhone,
  normalizePhone,
  phoneGiven,
  type ChatLine,
  type Quote,
  type RequestedLine,
} from "../../../lib/shop"
import {
  bonusSentences,
  orderSentences,
  orderStatusLines,
  sendThis,
  speechOf,
} from "../../../lib/chatSentences"
import {
  applyBonus,
  customerAskedForBonus,
  customerRefusesBonus,
  mentionsBonus,
} from "../../../lib/loyalty"
import {
  activeMonthly,
  asksForSum,
  mentionsMonthly,
  monthlyPrices,
  monthsNamed,
  type MonthlyPrice,
  type MonthlyTerms,
} from "../../../lib/monthly"
import type { ContactBonus } from "../../../lib/loyaltyStore"
import type { PromoQuoteResult } from "../../promos"
import type { Suggestion } from "../../shop"
import { asksIfGood, languageOfAsking } from "../../../lib/reviewRules"
import { supportAgent } from "../agents/supportAgent"

/**
 * Selling in the chat. The tools exist only for an organization with products,
 * and everything a customer could be hurt by — a price, an address, an order
 * nobody agreed to — is checked here in code, not left to the prompt.
 */

export const FIND_PRODUCTS_TOOL = "find_products"
export const PLACE_ORDER_TOOL = "place_order"
export const CANCEL_ORDER_TOOL = "cancel_order"
export const CHECK_CASHBACK_TOOL = "check_cashback"
export const CHECK_ORDER_TOOL = "check_order"
export const MONTHLY_TOOL = "monthly_prices"

/** Prices and stock move, so an answer that used one of these is never reused. */
export const SHOP_TOOL_NAMES = [
  FIND_PRODUCTS_TOOL,
  PLACE_ORDER_TOOL,
  CANCEL_ORDER_TOOL,
  CHECK_CASHBACK_TOOL,
  CHECK_ORDER_TOOL,
  MONTHLY_TOOL,
]

/** An identical order this soon is the same one again; see system/shop.ts. */
const REPEAT_WINDOW_MS = 30 * 60 * 1000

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
    monthly?: MonthlyTerms
    updatedAt: number
  }
  productCount: number
  hasSale?: boolean
  /** Some product has enough of them to speak of. */
  hasReviews?: boolean
  orders: ShopOrder[]
  /** Never shown to the model: only whether there are any, and the cache. */
  promoKeys: string[]
  /** Only for a business that gives cashback. Never the amount: a tool says it. */
  cashback?: { percent: number; hasBalance: boolean }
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
    ? `|shop@${shop.settings.updatedAt}${shop.promoKeys.length ? "+codes" : ""}${shop.cashback ? `+back${shop.cashback.percent}` : ""}`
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

const promoCodeField = {
  promo_code: z
    .string()
    .optional()
    .describe("A promo code the customer typed, exactly as they typed it"),
}

const useCashbackField = {
  use_cashback: z
    .boolean()
    .optional()
    .describe(
      "Only after the customer said whether to pay with their cashback: true for yes, false for no"
    ),
}

const monthlyField = {
  monthly_months: z
    .number()
    .int()
    .optional()
    .describe(
      "Only if the customer asked to pay monthly: over how many months. 0 if they went back to cash."
    ),
}

const fullOrderSchema = placeOrderSchema
  .extend(promoCodeField)
  .extend(useCashbackField)
  .extend(monthlyField)

/** Only a shop that uses one of these pays for its extra field. */
const orderSchemaFor = (shop: ShopChatContext) =>
  placeOrderSchema
    .extend(shop.promoKeys.length ? promoCodeField : {})
    .extend(shop.cashback?.hasBalance ? useCashbackField : {})
    .extend(activeMonthly(shop.settings.monthly) ? monthlyField : {})

export const loadChat = async (
  ctx: any,
  threadId: string,
  numItems = 60
): Promise<ChatLine[]> => {
  const messages = await supportAgent.listMessages(ctx, {
    threadId,
    excludeToolMessages: true,
    paginationOpts: { numItems, cursor: null },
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
  customer: { chat: ChatLine[]; phone: string; address: string },
  extras: {
    /** Their whole balance, when paying with cashback is still a question. */
    offerFrom?: number
    suggestion?: Suggestion
    monthlyAsk?: MonthlyPrice
    priceMoved?: boolean
  } = {}
) => {
  const speech = speechOf(customer.chat)

  if (speech) {
    return `${lead}\n\n${describeQuote(quote)}\n\nThe order is NOT placed yet. Ask the customer to confirm.${sendThis(orderSentences(speech).askYes(quote, customer.phone, customer.address, extras))}`
  }

  if (extras.monthlyAsk) {
    lead = `${lead} They asked to pay monthly (${extras.monthlyAsk.months} × ${formatSom(extras.monthlyAsk.perMonth)}): say a person from the shop agrees that with them separately, it is not confirmed, and the total here is the cash one.`
  }

  if (extras.offerFrom || extras.suggestion) {
    return `${lead}\n\n${describeQuote(quote)}\n\nThe order is NOT placed yet. Show the customer the items, delivery, their address and phone${extras.suggestion ? `, mention once that ${extras.suggestion.name} (${formatSom(extras.suggestion.price)}) goes well with this` : ""}${extras.offerFrom ? `, say they have ${formatSom(extras.offerFrom)} of cashback and that with ${formatSom(quote.bonusUsed ?? 0)} of it they pay ${formatSom(quote.total)}, and ask whether to place the order with the cashback.` : `, and the total written in full digits (${formatSom(quote.total)}), and ask them to confirm.`} Payment is in cash on delivery.`
  }

  return `${lead}\n\n${describeQuote(quote)}\n\nThe order is NOT placed yet. Show the customer the items, ${quote.discount === undefined ? "" : "the discount, "}delivery and the total written in full digits (${formatSom(quote.total)}), with their address and phone, and ask them to confirm. Payment is in cash on delivery.`
}

export const buildShopTools = (
  organizationId: string,
  shop: ShopChatContext,
  { withPhotos = true }: { withPhotos?: boolean } = {}
) => {
  const monthlyTerms = activeMonthly(shop.settings.monthly)
  const tools: Record<string, any> = {
    [FIND_PRODUCTS_TOOL]: createTool({
      description:
        "Look up the shop's products: prices, sizes or variants, how many are left, photos.",
      inputSchema: productQuerySchema,
      execute: async (ctx, args): Promise<string> => {
        const chat =
          // Without a sale only the question itself matters.
          ctx.threadId
            ? await loadChat(ctx, ctx.threadId, shop.hasSale ? undefined : 6)
            : []
        const speech = speechOf(chat)
        const saidSale =
          shop.hasSale &&
          chat.some(
            (line) => line.role === "assistant" && namesOldPrice(line.text)
          )
        const lastWords =
          [...chat].reverse().find((line) => line.role === "user")?.text ?? ""
        const isAsking = asksIfGood(lastWords)

        // Said here, where it is about to go wrong: knowing the balance, the
        // assistant took it off the price itself and forgot the delivery.
        return `${await ctx.runQuery(
          (internal as any).system.shop.findProducts,
          {
            organizationId,
            query: args.query,
            withPhotos,
            ...(speech || isAsking
              ? { speech: speech ?? languageOfAsking(lastWords) }
              : {}),
            ...(saidSale ? { saidSale } : {}),
            // Also without any reviews: asked what buyers think, the model
            // made their praise up.
            ...(isAsking ? { asksIfGood: true } : {}),
          }
        )}${
          shop.cashback?.hasBalance || shop.hasSale
            ? `\n\nIf the customer is ordering, your next step is ${PLACE_ORDER_TOOL} with confirmed: false. Never write a total${shop.cashback?.hasBalance ? " or a price with cashback" : ""} that it did not give you.`
            : ""
        }`
      },
    }),
    [PLACE_ORDER_TOOL]: createTool({
      description:
        "Get the exact total for an order (confirmed: false), or place it once the customer has agreed (confirmed: true).",
      inputSchema: orderSchemaFor(shop),
      execute: async (
        ctx,
        args: z.infer<typeof fullOrderSchema>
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
              ...(typedPhone && shop.cashback?.hasBalance
                ? { phone: typedPhone }
                : {}),
            })

        if ("alreadyPlaced" in priced) {
          const { number, total, withThisCode } = priced.alreadyPlaced
          return withThisCode
            ? `This order was already placed as number ${number}, total ${formatSom(total)}, with the promo code. Nothing new was created. Tell the customer their order is accepted.`
            : `These products are already ordered as number ${number}, total ${formatSom(total)}, without this promo code. Nothing was changed, and the code was not checked. If the customer wants to try the code, offer to cancel that order and place it again with the code.`
        }

        const fullQuote = "quote" in priced ? priced.quote : null
        let quote = fullQuote
        const suggestion = "quote" in priced ? priced.suggestion : undefined
        const noteTalk = async (said: {
          offeredBonus?: boolean
          declinedBonus?: boolean
          suggestedProductId?: string
        }) => {
          await ctx.runMutation(
            (internal as any).system.loyalty.noteOrderTalk,
            {
              organizationId,
              threadId: ctx.threadId,
              ...said,
            }
          )
        }
        const codeProblem = "quote" in priced ? priced.codeProblem : undefined
        const shown = ("quote" in priced && priced.shown) || null
        // The very order just placed, asked for again: placing it says so, and
        // the cashback left over is not offered for it.
        const isRepeat = shop.orders.some(
          (order) =>
            order.status === "new" &&
            Date.now() - order.createdAt < REPEAT_WINDOW_MS &&
            order.items.length === fullQuote?.lines.length &&
            order.items.every((item) =>
              fullQuote.lines.some(
                (line) =>
                  line.name === item.name &&
                  line.option === item.option &&
                  line.quantity === item.quantity
              )
            )
        )
        const bonus =
          shop.cashback?.hasBalance &&
          !isRepeat &&
          "quote" in priced &&
          priced.bonus?.canUse
            ? priced.bonus
            : null
        const said = chat
          .filter((line) => line.role === "user")
          .map((line) => line.text)
        const wantsMonthly =
          monthlyTerms !== null &&
          args.monthly_months !== 0 &&
          said.some(mentionsMonthly)
        const monthlyMonths = wantsMonthly
          ? (monthlyTerms.plans.find(
              (plan) => plan.months === args.monthly_months
            )?.months ?? monthsNamed(said, monthlyTerms.plans))
          : null
        const monthlyFor = (next: Quote) =>
          monthlyMonths === null
            ? undefined
            : monthlyPrices(monthlyTerms, next.total - next.deliveryFee).find(
                (item) => item.months === monthlyMonths
              )
        // More than one total is about in this chat, so a yes has to be to the
        // last one handed over: with a code, with cashback, with a sale that
        // can end meanwhile, or with sums a month.
        const usesCodes = Boolean(
          promoCode || shown || bonus || shop.hasSale || wantsMonthly
        )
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
          for (const { product } of items) {
            await ctx.runMutation(
              (internal as any).system.earnings.noteWanted,
              {
                organizationId,
                threadId: ctx.threadId,
                product,
              }
            )
          }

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

          if (suggestion) {
            await noteTalk({ suggestedProductId: suggestion.productId })
          }

          const speech = speechOf(chat)

          return `${quote ? `${problemLead}Prices so far:\n${describeQuote(quote)}\n\n` : ""}The order is NOT placed yet. Still needed from the customer: ${missing.join(" and ")}. Ask for it; never fill it in yourself.${
            suggestion
              ? speech
                ? `\n\nThen end that same message with exactly this, changing no word, name or digit. If they do not want it, never bring it up again:\n${orderSentences(speech).suggest(suggestion)}`
                : `\n\nIn the same message offer to add ${suggestion.name} (${formatSom(suggestion.price)}). If they do not want it, never bring it up again.`
              : ""
          }`
        }

        let offerFrom: number | undefined

        if (quote && bonus) {
          const talk: { offeredBonus: boolean; declinedBonus: boolean } =
            await ctx.runQuery((internal as any).system.loyalty.readOrderTalk, {
              organizationId,
              threadId: ctx.threadId,
            })
          const lastLine = chat[chat.length - 1]
          const refuses =
            customerRefusesBonus(chat, talk.offeredBonus) ||
            (talk.offeredBonus && args.use_cashback === false && !saidYes)
          const isDeclined =
            refuses ||
            (talk.declinedBonus &&
              !(lastLine?.role === "user" && mentionsBonus(lastLine.text)))

          if (isDeclined !== talk.declinedBonus) {
            await noteTalk({ declinedBonus: isDeclined })
          }

          if (!isDeclined) {
            quote = applyBonus(quote, bonus.canUse)

            // The assistant alone cannot say yes for them, so until they have
            // been asked, or asked for it themselves, it is put as a question.
            if (
              args.use_cashback !== true ||
              !(talk.offeredBonus || customerAskedForBonus(chat))
            ) {
              offerFrom = bonus.balance
            }
          }
        }

        const show = async (next: Quote, lead: string) => {
          await remember(next)

          if (offerFrom || suggestion) {
            await noteTalk({
              ...(offerFrom ? { offeredBonus: true } : {}),
              ...(suggestion
                ? { suggestedProductId: suggestion.productId }
                : {}),
            })
          }

          return showQuote(next, lead, customer, {
            offerFrom,
            suggestion,
            monthlyAsk: monthlyFor(next),
            priceMoved: isMoved(next),
          })
        }
        // A plain yes changes nothing in the order, so another total now is
        // the shop's price that moved: a sale ended, or the owner changed it.
        const isMoved = (next: Quote) =>
          saidYes &&
          !offerFrom &&
          shown !== null &&
          shown.promoCode === next.promoCode &&
          shown.total !== next.total &&
          customerSawTotal(shown.total, lastExchange(chat))

        const customer = { chat, phone: phone!, address }
        const agreedTotal = quote?.total ?? repeatedTotal!

        // A plain yes to this very total counts even when the assistant forgets
        // to pass it on.
        const isConfirmed =
          args.confirmed ||
          (saidYes && customerSawTotal(agreedTotal, lastExchange(chat)))

        if (quote && (!isConfirmed || codeProblem)) {
          return await show(
            quote,
            codeProblem
              ? `${problemLead}The exact price without it:`
              : "The exact price:"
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
          return await show(
            quote,
            shown?.promoCode && !promoCode && shown.total !== quote.total
              ? `The customer was last shown ${formatSom(shown.total)} with the promo code ${shown.promoCode}. ${shop.promoKeys.length ? "This is the price without it. If they still want the code, call again with promo_code." : "That code no longer works. Tell the customer that. The price without it:"}`
              : "The customer has not been shown this total yet, so they cannot have agreed to it."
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
            ...(quote?.bonusUsed ? { useBonus: true } : {}),
            ...(monthlyMonths !== null ? { monthlyMonths } : {}),
          }
        )

        const speech = speechOf(chat)

        switch (result.status) {
          case "placed":
            return `Order placed. Number ${result.number}, total ${formatSom(result.total)}, ${result.monthlyAsk ? "in cash; paying monthly is NOT confirmed, a person from the shop will agree it with them" : "cash on delivery"}. Tell the customer it is accepted, with the order number.${sendThis(speech && orderSentences(speech).placed(result.number, result.total, result))}${!speech && result.bonusToEarn ? ` Once it is delivered they get ${formatSom(result.bonusToEarn)} of cashback.` : ""}`
          case "duplicate":
            return `This order was already placed as number ${result.number}. Nothing new was created. Tell the customer their order is accepted.`
          case "changed":
            await remember(result.quote)
            return showQuote(
              result.quote,
              result.codeProblem
                ? `${result.codeProblem} Tell the customer that. The price without it:`
                : "The price has just changed.",
              customer,
              {
                monthlyAsk: monthlyFor(result.quote),
                priceMoved: !result.codeProblem,
              }
            )
          default:
            return `The order cannot be placed:\n- ${result.problems.join("\n- ")}`
        }
      },
    }),
  }

  if (shop.cashback) {
    tools[CHECK_CASHBACK_TOOL] = createTool({
      description:
        "What to answer about cashback: how it works and how much this customer has.",
      inputSchema: z.object({}),
      execute: async (ctx): Promise<string> => {
        if (!ctx.threadId) {
          return "Missing thread ID"
        }

        const chat = await loadChat(ctx, ctx.threadId)
        const phone = phoneGiven(chat)
        const bonus: ContactBonus | null = await ctx.runQuery(
          (internal as any).system.loyalty.forContact,
          {
            organizationId,
            threadId: ctx.threadId,
            ...(phone ? { phone } : {}),
          }
        )
        const speech = speechOf(chat)

        if (!bonus) {
          return "This business gives no cashback."
        }

        const terms = `${bonus.percent}% of every delivered order comes back as cashback and can pay for up to ${bonus.maxShare}% of the products in the next order.`

        if (!bonus.isProven) {
          return `A cashback amount is only told in the chat where an order of theirs was already delivered. Never say whether a phone number has any. ${terms}${sendThis(speech && bonusSentences(speech).unproven(bonus))}`
        }

        return `They have ${formatSom(bonus.balance)} of cashback. ${terms} Do not work out what an order would cost with it.${sendThis(speech && bonusSentences(speech).balance(bonus))}`
      },
    })
  }

  if (monthlyTerms) {
    tools[MONTHLY_TOOL] = createTool({
      description:
        "What to answer about paying monthly (muddatli to'lov, nasiya, рассрочка): the shop's terms, and the sums for a product.",
      inputSchema: z.object({
        product: z
          .string()
          .optional()
          .describe("The product's name exactly as listed, if one is meant"),
        quantity: z.number().int().optional(),
        asks_approval: z
          .boolean()
          .optional()
          .describe(
            "true when they ask if it is certain, approved, or a loan or credit"
          ),
      }),
      execute: async (ctx, args): Promise<string> => {
        const chat = ctx.threadId ? await loadChat(ctx, ctx.threadId) : []
        const speech = speechOf(chat)
        const last = chat[chat.length - 1]
        // "Is it certain?" gets an answer of its own, "how much?" the sums.
        const asksApproval =
          args.asks_approval && !(last && asksForSum(last.text))
        const answer: { text: string } | { problem: string } | null =
          await ctx.runQuery((internal as any).system.shop.monthlyAnswer, {
            organizationId,
            ...(args.product?.trim() ? { product: args.product.trim() } : {}),
            ...(args.quantity ? { quantity: args.quantity } : {}),
            ...(asksApproval ? { asksApproval } : {}),
            ...(speech ? { speech } : {}),
          })

        return !answer
          ? "This shop does not offer paying monthly. Say so."
          : "problem" in answer
            ? answer.problem
            : sendThis(answer.text).trim()
      },
    })
  }

  if (shop.orders.length > 0) {
    tools[CHECK_ORDER_TOOL] = createTool({
      description:
        "Where this customer's order is: accepted, on its way, delivered or cancelled.",
      inputSchema: z.object({
        order_number: z
          .number()
          .int()
          .optional()
          .describe("Only if the customer named one"),
      }),
      execute: async (ctx, args): Promise<string> => {
        const open = shop.orders.filter(
          (order) => order.status === "new" || order.status === "sent"
        )
        const asked =
          args.order_number === undefined
            ? open.length
              ? open
              : shop.orders.slice(0, 1)
            : shop.orders.filter((order) => order.number === args.order_number)

        if (asked.length === 0) {
          return "This chat has no order with that number. Never say whether somebody else has one. Ask them to check the number, or offer to pass the chat to a person."
        }

        const speech = ctx.threadId
          ? speechOf(await loadChat(ctx, ctx.threadId))
          : null

        return `${asked.map((order) => `Order ${order.number}: ${STATUS_WORDS[order.status]}.`).join(" ")} Never name a day or an hour it will arrive.${sendThis(speech && orderStatusLines(speech, asked))}`
      },
    })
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
    deliveryFee
      ? `Delivery costs ${formatSom(deliveryFee)}`
      : "Delivery is free",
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
    shop.cashback
      ? `\n- Delivered orders give cashback for the next one. For anything about cashback call **${CHECK_CASHBACK_TOOL}**; never name an amount yourself.${
          shop.cashback.hasBalance
            ? ` Never take cashback off a price yourself: only **${PLACE_ORDER_TOOL}** works out that total, and offers the cashback too. Their answer to that offer goes in use_cashback; a no is only to the cashback, and the order goes on.`
            : ""
        }`
      : ""
  }${
    shop.hasSale
      ? `\n- For discounts and what is on sale (chegirma, aksiya, скидки, акции), call **${FIND_PRODUCTS_TOOL}** with that word. Nothing it does not name as on sale is.`
      : ""
  }${
    shop.hasReviews
      ? `\n- If the customer asks whether a product is good, about its quality or reviews (yaxshimi, sifati, отзывы), call **${FIND_PRODUCTS_TOOL}** with its name.`
      : ""
  }${
    activeMonthly(shop.settings.monthly)
      ? `\n- If the customer asks about paying monthly (muddatli to'lov, nasiya, bo'lib to'lash, рассрочка, кредит), or whether it is certain or is a credit, call **${MONTHLY_TOOL}** every time and send what it gives. Never work out a sum, promise it, approve it, or say yourself that it is or is not a credit: a person of the shop agrees it. They can still order here; pass their months in monthly_months.`
      : ""
  }${
    orders.length
      ? `\n- If they ask where their order is, or when it comes (buyurtmam qayerda, qachon keladi, где мой заказ), call **${CHECK_ORDER_TOOL}**, not the knowledge base.\n\nThis customer's orders, newest first (already placed, do not place them again):\n${orders.join("\n")}`
      : ""
  }`
}
