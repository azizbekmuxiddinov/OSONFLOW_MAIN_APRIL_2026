import { v } from "convex/values"
import { internalMutation } from "../_generated/server"
import { applyPromo } from "../lib/promoStore"
import { promoKeys } from "../lib/promos"
import { checkRateLimit, rateLimiter } from "../lib/rateLimits"
import { quoteOrder, type Quote } from "../lib/shop"
import { getShopSettings } from "../lib/shopStore"
import { bonusOnQuote, type QuoteBonus } from "../lib/loyaltyStore"
import {
  activeProducts,
  conversationOf,
  findRepeat,
  orderFields,
  suggestionFor,
  type Suggestion,
} from "./shop"

export type PromoQuoteResult =
  | { problems: string[] }
  | {
      alreadyPlaced: { number: number; total: number; withThisCode: boolean }
    }
  | {
      quote: Quote
      /** Why the code was not applied; the quote is then the full price. */
      codeProblem?: string
      shown: { total: number; turn: number; promoCode?: string } | null
      suggestion?: Suggestion
      /** What cashback they can use on `quote`. Only asked for with a phone. */
      bonus?: QuoteBonus
    }

/**
 * Prices an order with the code a customer typed. A mutation because wrong
 * codes are counted: the answer tells a guesser whether a code exists.
 */
export const quote = internalMutation({
  args: {
    ...orderFields,
    threadId: v.string(),
    promoCode: v.string(),
    phone: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<PromoQuoteResult> => {
    const conversation = await conversationOf(ctx, args.threadId)

    if (!conversation || conversation.organizationId !== args.organizationId) {
      return { problems: ["This chat was not found."] }
    }

    const products = await activeProducts(ctx, args.organizationId)
    const priced = quoteOrder(
      products,
      args.items,
      await getShopSettings(ctx, args.organizationId)
    )

    if ("problems" in priced) {
      return priced
    }

    // Before the code is judged: the order that used it up may be this one.
    const repeat = await findRepeat(
      ctx,
      conversation.contactSessionId,
      priced.quote.lines
    )

    if (repeat) {
      return {
        alreadyPlaced: {
          number: repeat.number,
          total: repeat.total,
          withThisCode:
            repeat.promoCode !== undefined &&
            promoKeys(args.promoCode).some((key) =>
              promoKeys(repeat.promoCode!).includes(key)
            ),
        },
      }
    }

    const shown = conversation.promoQuote ?? null
    const answer = async (
      quote: Quote,
      codeProblem?: string
    ): Promise<PromoQuoteResult> => {
      const suggestion = await suggestionFor(
        ctx,
        products,
        quote.lines,
        conversation._id
      )
      const bonus = args.phone
        ? await bonusOnQuote(ctx, {
            organizationId: args.organizationId,
            contactSessionId: conversation.contactSessionId,
            phone: args.phone,
            quote,
          })
        : null

      return {
        quote,
        ...(codeProblem ? { codeProblem } : {}),
        shown,
        ...(suggestion ? { suggestion } : {}),
        ...(bonus ? { bonus } : {}),
      }
    }
    const limits = [
      {
        name: "promoWrongCodeByContact" as const,
        key: conversation.contactSessionId as string,
      },
      { name: "promoWrongCodeByOrg" as const, key: args.organizationId },
    ]

    // Checked before the code is looked up, or a right guess would still show.
    for (const { name, key } of limits) {
      if (!(await rateLimiter.check(ctx, name, { key })).ok) {
        return await answer(
          priced.quote,
          "Too many wrong promo codes were tried, so codes cannot be checked for up to an hour."
        )
      }
    }

    const applied = await applyPromo(ctx, {
      organizationId: args.organizationId,
      typed: args.promoCode,
      quote: priced.quote,
      contactSessionId: conversation.contactSessionId,
      phone: args.phone,
    })

    if ("quote" in applied) {
      return await answer(applied.quote)
    }

    if (applied.isUnknown) {
      for (const { name, key } of limits) {
        await checkRateLimit(ctx, name, { key })
      }
    }

    return await answer(priced.quote, applied.problem)
  },
})

/**
 * Notes the total the assistant was just given to show. Handing over the same
 * total again does not restart the wait for the customer's answer.
 */
export const rememberQuote = internalMutation({
  args: {
    organizationId: v.string(),
    threadId: v.string(),
    total: v.number(),
    turn: v.number(),
    promoCode: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const conversation = await conversationOf(ctx, args.threadId)

    if (
      !conversation ||
      conversation.organizationId !== args.organizationId ||
      (conversation.promoQuote?.total === args.total &&
        conversation.promoQuote.promoCode === args.promoCode)
    ) {
      return
    }

    await ctx.db.patch(conversation._id, {
      promoQuote: {
        total: args.total,
        turn: args.turn,
        ...(args.promoCode ? { promoCode: args.promoCode } : {}),
      },
    })
  },
})
