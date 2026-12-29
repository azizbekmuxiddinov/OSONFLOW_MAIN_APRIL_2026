import { paginationOptsValidator } from "convex/server"
import { ConvexError, v } from "convex/values"
import type { Doc } from "../_generated/dataModel"
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server"
import { extractAgentMessageText } from "../lib/agentMessageText"
import { DAY_MS } from "../lib/autopilotRules"
import {
  autopilotSettingsOf,
  describeContact,
  findAutopilotRow,
  planReminder,
} from "../lib/autopilotStore"
import {
  AUTOPILOT_LANGUAGES,
  checkAutopilotText,
  DEFAULT_AUTOPILOT_TEXTS,
  DELAY_HOURS,
  MAX_AUTOPILOT_TEXT,
  QUIET_DAYS,
  type AutopilotKind,
  type AutopilotTexts,
} from "../lib/autopilotTexts"
import { requireOrganizationIdentity } from "../lib/organizationIdentity"
import { MAX_PROMO_CODES } from "../lib/promos"
import { isAvailable, quoteOrder } from "../lib/shop"
import { getShopSettings, listProducts } from "../lib/shopStore"
import { autopilotKindValidator } from "../lib/tables/autopilot"
import { supportAgent } from "../system/ai/agents/supportAgent"
import { getCurrentIntegrationId } from "../system/broadcasts"

const WON_DAYS = 30
const WON_LIMIT = 500
const LEFT_DAYS = 3
const COUNT_LIMIT = 200

const invalid = (message: string) =>
  new ConvexError({ code: "INVALID_INPUT", message })

const isLiveCode = (promo: Doc<"promoCodes">, now: number) =>
  promo.isActive &&
  (promo.endsAt === undefined || promo.endsAt > now) &&
  (promo.maxUses === undefined || promo.usedCount < promo.maxUses)

/** A real product of this shop to show in the example, priced the real way. */
const pickExample = async (ctx: QueryCtx, organizationId: string) => {
  const products = (await listProducts(ctx, organizationId)).filter(
    (product) => product.isActive
  )
  const buyable = products.find(isAvailable)
  const soldOut = products.find((product) => !isAvailable(product)) ?? buyable

  if (!buyable || !soldOut) {
    return null
  }

  const priced = quoteOrder(
    [buyable],
    [
      {
        product: buyable.name,
        option: buyable.options?.find((option) => option.stock !== 0)?.name,
        quantity: 1,
      },
    ],
    await getShopSettings(ctx, organizationId)
  )

  return "quote" in priced
    ? {
        lines: priced.quote.lines.map(({ name, option, quantity }) => ({
          name,
          option,
          quantity,
        })),
        subtotal: priced.quote.subtotal,
        total: priced.quote.total,
        soldOut: { name: soldOut.name, price: soldOut.price },
      }
    : null
}

/** Everything the three automations need to be read and set up. */
export const getSetup = query({
  args: { now: v.number() },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const row = await findAutopilotRow(ctx, orgId)
    const [shop, example, promos, telegram, waits] = await Promise.all([
      getShopSettings(ctx, orgId),
      pickExample(ctx, orgId),
      ctx.db
        .query("promoCodes")
        // A code won on the website's wheel is one person's own.
        .withIndex("by_organization_id_and_from_offer_id_and_is_active", (q) =>
          q
            .eq("organizationId", orgId)
            .eq("fromOfferId", undefined)
            .eq("isActive", true)
        )
        .take(MAX_PROMO_CODES),
      getCurrentIntegrationId(ctx, orgId, "telegram"),
      ctx.db
        .query("autopilotWaits")
        .withIndex("by_organization_id_and_status", (q) =>
          q.eq("organizationId", orgId).eq("status", "waiting")
        )
        .take(COUNT_LIMIT),
    ])

    return {
      settings: autopilotSettingsOf(row),
      /** One nobody has set up yet shows its message before it goes on. */
      wasSetUp: {
        unfinished: row?.unfinished !== undefined,
        back_in_stock: row?.back_in_stock !== undefined,
        win_back: row?.win_back !== undefined,
      },
      /** Customers only order where the assistant takes orders. */
      isSelling: shop.takesOrders && example !== null,
      hasTelegram: telegram !== null,
      example,
      codes: promos
        .filter((promo) => isLiveCode(promo, args.now))
        .map((promo) => ({
          _id: promo._id,
          code: promo.code,
          kind: promo.kind,
          value: promo.value,
          minOrder: promo.minOrder,
          endsAt: promo.endsAt,
        })),
      waitingCount: waits.length,
    }
  },
})

/* ── what came back ─────────────────────────────────────────────────────── */

/** The customer's own first words after the message, when they wrote any. */
const findReply = async (
  ctx: QueryCtx,
  message: Doc<"autopilotMessages">,
  order: Doc<"orders">
) => {
  const conversation = await ctx.db.get(order.conversationId)

  if (!conversation) {
    return null
  }

  const { page } = await supportAgent.listMessages(ctx, {
    threadId: conversation.threadId,
    excludeToolMessages: true,
    paginationOpts: { numItems: 60, cursor: null },
  })
  const reply = page
    .filter(
      (item) =>
        item.message?.role === "user" &&
        item._creationTime > message.at &&
        item._creationTime <= order.createdAt
    )
    .at(-1)

  return reply
    ? extractAgentMessageText(reply).trim().slice(0, 160) || null
    : null
}

/**
 * Orders that followed a message, at what they are worth now: a cancelled one
 * is no longer a sale that came back.
 */
export const getWon = query({
  args: { now: v.number() },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const messages = await ctx.db
      .query("autopilotMessages")
      .withIndex("by_organization_id_and_won_at", (q) =>
        q.eq("organizationId", orgId).gt("wonAt", args.now - WON_DAYS * DAY_MS)
      )
      .order("desc")
      .take(WON_LIMIT)
    const pairs = await Promise.all(
      messages.map(async (message) => ({
        message,
        order: message.orderId ? await ctx.db.get(message.orderId) : null,
      }))
    )
    const won = pairs.flatMap(({ message, order }) =>
      order && order.organizationId === orgId && order.status !== "cancelled"
        ? [{ message, order }]
        : []
    )
    const latest = won[0]

    if (!latest) {
      return null
    }

    return {
      total: won.reduce((sum, { order }) => sum + order.total, 0),
      orders: won.length,
      latest: {
        kind: latest.message.kind,
        customerName: latest.message.customerName,
        text: latest.message.text ?? "",
        reply: await findReply(ctx, latest.message, latest.order),
        orderNumber: latest.order.number,
        orderTotal: latest.order.total,
        orderedAt: latest.order.createdAt,
        conversationId: latest.order.conversationId,
      },
    }
  },
})

/** Customers who saw their total and left, with what they left behind. */
export const getLeftBehind = query({
  args: { now: v.number() },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const quotes = await ctx.db
      .query("autopilotQuotes")
      .withIndex("by_organization_id_and_status_and_quoted_at", (q) =>
        q
          .eq("organizationId", orgId)
          .eq("status", "open")
          .gt("quotedAt", args.now - LEFT_DAYS * DAY_MS)
      )
      .order("desc")
      .take(COUNT_LIMIT)
    const shown = await Promise.all(
      quotes.slice(0, 20).map(async (quote) => {
        const session = await ctx.db.get(quote.contactSessionId)

        return {
          _id: quote._id,
          conversationId: quote.conversationId,
          customerName: session
            ? (await describeContact(ctx, session)).name
            : "",
          phone: quote.phone,
          items: quote.items,
          total: quote.total,
          quotedAt: quote.quotedAt,
          remindAt: quote.remindAt,
        }
      })
    )

    return {
      count: quotes.length,
      total: quotes.reduce((sum, quote) => sum + quote.total, 0),
      quotes: shown,
    }
  },
})

/** Every message, newest first, with what became of it. */
export const getMessages = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const messages = await ctx.db
      .query("autopilotMessages")
      .withIndex("by_organization_id_and_at", (q) =>
        q.eq("organizationId", orgId)
      )
      .order("desc")
      .paginate(args.paginationOpts)

    return {
      ...messages,
      page: await Promise.all(
        messages.page.map(async (message) => {
          const order = message.orderId
            ? await ctx.db.get(message.orderId)
            : null

          return {
            _id: message._id,
            kind: message.kind,
            status: message.status,
            reason: message.reason,
            channel: message.channel,
            customerName: message.customerName,
            phone: message.phone,
            about: message.about,
            at: message.at,
            conversationId: message.conversationId,
            order:
              order && order.organizationId === orgId
                ? {
                    number: order.number,
                    total: order.total,
                    isCancelled: order.status === "cancelled",
                  }
                : null,
          }
        })
      ),
    }
  },
})

/* ── setting up ─────────────────────────────────────────────────────────── */

/** Only the owner's own words are kept; ours can still improve. */
const cleanTexts = (
  kind: AutopilotKind,
  input: AutopilotTexts,
  isOn: boolean
) => {
  const texts: Partial<AutopilotTexts> = {}

  for (const language of AUTOPILOT_LANGUAGES) {
    const text = input[language].trim()
    const problem = checkAutopilotText(kind, language, text)

    switch (problem?.problem) {
      case "empty":
        // An empty text on a message that is off just means ours.
        if (!isOn) {
          continue
        }
        throw invalid("Write the message, or switch it off.")
      case "too_long":
        throw invalid(
          `Keep the message under ${MAX_AUTOPILOT_TEXT} characters.`
        )
      case "unknown_blank":
        throw invalid(
          `We can't fill in “${problem.blank}”. Use the buttons below the message.`
        )
      case "missing_blank":
        throw invalid(
          `Keep “${problem.blank}” in the message, so the customer knows what it is about.`
        )
    }

    if (text !== DEFAULT_AUTOPILOT_TEXTS[kind][language]) {
      texts[language] = text
    }
  }

  return texts
}

const saveRow = async (
  ctx: MutationCtx,
  organizationId: string,
  userId: string,
  change: Partial<
    Pick<Doc<"autopilotSettings">, "unfinished" | "back_in_stock" | "win_back">
  >
) => {
  const now = Date.now()
  const before = await findAutopilotRow(ctx, organizationId)
  const fields = { ...change, updatedAt: now, updatedBy: userId }

  if (before) {
    await ctx.db.patch(before._id, fields)
  } else {
    await ctx.db.insert("autopilotSettings", { organizationId, ...fields })
  }

  const { unfinished } = change

  // Orders whose reminder would still be ahead get one. The rest are left be,
  // so switching this on never sends a burst.
  if (
    unfinished?.enabled &&
    (!before?.unfinished?.enabled ||
      before.unfinished.delayHours !== unfinished.delayHours)
  ) {
    const quotes = await ctx.db
      .query("autopilotQuotes")
      .withIndex("by_organization_id_and_status_and_quoted_at", (q) =>
        q
          .eq("organizationId", organizationId)
          .eq("status", "open")
          .gt("quotedAt", now - unfinished.delayHours * 60 * 60 * 1000)
      )
      .take(COUNT_LIMIT)

    for (const quote of quotes) {
      await planReminder(ctx, quote, unfinished.delayHours, quote.quotedAt)
    }
  }
}

export const save = mutation({
  args: {
    kind: autopilotKindValidator,
    enabled: v.boolean(),
    texts: v.object({ uz: v.string(), ru: v.string(), en: v.string() }),
    delayHours: v.optional(v.number()),
    quietDays: v.optional(v.number()),
    promoCodeId: v.optional(v.id("promoCodes")),
  },
  handler: async (ctx, args) => {
    const { identity, orgId } = await requireOrganizationIdentity(ctx)
    const base = {
      enabled: args.enabled,
      texts: cleanTexts(args.kind, args.texts, args.enabled),
    }

    if (args.kind === "back_in_stock") {
      await saveRow(ctx, orgId, identity.subject, { back_in_stock: base })
      return
    }

    const promo = args.promoCodeId ? await ctx.db.get(args.promoCodeId) : null

    if (args.promoCodeId && promo?.organizationId !== orgId) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Code not found" })
    }

    if (promo && (promo.fromOfferId || !isLiveCode(promo, Date.now()))) {
      throw invalid("This code no longer works. Choose another one.")
    }

    const code = promo ? { promoCodeId: promo._id } : {}

    if (args.kind === "unfinished") {
      const delayHours = DELAY_HOURS.find((hours) => hours === args.delayHours)

      if (!delayHours) {
        throw invalid("Choose one of the listed waiting times.")
      }

      await saveRow(ctx, orgId, identity.subject, {
        unfinished: { ...base, ...code, delayHours },
      })
      return
    }

    const quietDays = QUIET_DAYS.find((days) => days === args.quietDays)

    if (!quietDays) {
      throw invalid("Choose one of the listed waiting times.")
    }

    await saveRow(ctx, orgId, identity.subject, {
      win_back: { ...base, ...code, quietDays },
    })
  },
})

/** The switch in the list, for an automation that was set up before. */
export const setEnabled = mutation({
  args: { kind: autopilotKindValidator, enabled: v.boolean() },
  handler: async (ctx, args) => {
    const { identity, orgId } = await requireOrganizationIdentity(ctx)
    const current = (await findAutopilotRow(ctx, orgId))?.[args.kind]

    if (!current) {
      throw invalid("Look at the message first, then switch it on.")
    }

    await saveRow(ctx, orgId, identity.subject, {
      [args.kind]: { ...current, enabled: args.enabled },
    })
  },
})
