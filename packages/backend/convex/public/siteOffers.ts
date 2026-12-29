import { v } from "convex/values"
import { internal } from "../_generated/api"
import type { Doc } from "../_generated/dataModel"
import { mutation, query, type MutationCtx } from "../_generated/server"
import {
  isAnonymousContactSession,
  rememberVisitor,
} from "../lib/contactSessionIdentity"
import {
  getContactLink,
  saveCustomer,
  syncContactCustomer,
} from "../lib/customerStore"
import { customerPhone } from "../lib/customers"
import {
  countOffer,
  getStock,
  offerParts,
  offerProblem,
  offerWindow,
  sellsInWebChat,
  wonCount,
  type OfferCount,
} from "../lib/offerStore"
import {
  CODE_DAYS,
  drawPrize,
  endOfDayAfter,
  MAX_OFFERS,
  noLuckChance,
  prizesLeft,
  type OfferPrize,
} from "../lib/offers"
import { checkRateLimit } from "../lib/rateLimits"
import { scheduleTeamAlert } from "../lib/teamAlertHooks"
import { requireContactSession } from "../lib/widgetAuth"
import { createWonCode } from "../private/promos"

/**
 * Website offers, as strangers' browsers see them. Reachable by anyone who
 * knows an organization id, so the answer holds only what the page shows: no
 * odds, no counts, no limits.
 */

/** Everything a visitor could be shown now, newest first. */
export const getLive = query({
  args: { organizationId: v.string() },
  handler: async (ctx, args) => {
    const offers = await ctx.db
      .query("siteOffers")
      .withIndex("by_organization_id_and_is_active", (q) =>
        q.eq("organizationId", args.organizationId).eq("isActive", true)
      )
      .order("desc")
      .take(MAX_OFFERS)

    if (offers.length === 0) {
      return []
    }

    const sells = await sellsInWebChat(ctx, args.organizationId)
    const live = await Promise.all(
      offers.map(async (offer) => {
        const parts = await offerParts(ctx, offer)

        if (offerProblem(offer, { sells, ...parts })) {
          return null
        }

        const { product, promo } = parts

        return {
          id: offer._id,
          kind: offer.kind,
          title: offer.title,
          text: offer.text,
          button: offer.button,
          question: offer.question,
          product: product && {
            id: product._id,
            name: product.name,
            price: product.price,
            imageUrl: product.imageStorageId
              ? await ctx.storage.getUrl(product.imageStorageId)
              : null,
          },
          code: promo && {
            code: promo.code,
            kind: promo.kind,
            value: promo.value,
            minOrder: promo.minOrder,
            endsAt: promo.endsAt,
          },
          slices:
            offer.kind === "wheel"
              ? [
                  ...prizesLeft(offer).map((prize) => ({
                    id: prize.id as string | null,
                    kind: prize.kind as OfferPrize["kind"] | "none",
                    value: prize.value,
                    text: prize.text,
                  })),
                  ...(noLuckChance(offer.prizes ?? []) > 0
                    ? [{ id: null, kind: "none" as const }]
                    : []),
                ]
              : undefined,
          when: offer.when,
          seconds: offer.seconds,
          page: offer.page,
          newOnly: offer.newOnly,
          quietDays: offer.quietDays,
          ...offerWindow(offer, promo),
        }
      })
    )

    return live.filter((offer) => offer !== null)
  },
})

const isShowing = (offer: Doc<"siteOffers">, now: number) =>
  offer.isActive &&
  (offer.startsAt === undefined || offer.startsAt <= now) &&
  (offer.endsAt === undefined || now < offer.endsAt)

/**
 * What happened to an offer during one visit. The browser gathers it and calls
 * once or twice per visit, never per page. Nothing about the visitor is kept.
 */
export const note = mutation({
  args: {
    organizationId: v.string(),
    offerId: v.id("siteOffers"),
    browserId: v.string(),
    seen: v.boolean(),
    taken: v.boolean(),
    closed: v.boolean(),
  },
  handler: async (ctx, args) => {
    const offer = await ctx.db.get(args.offerId)

    if (!offer?.isActive || offer.organizationId !== args.organizationId) {
      return null
    }

    const limits = [
      ["siteOfferNoteByVisitor", args.browserId.slice(0, 64)],
      ["siteOfferNoteByOrg", args.organizationId],
    ] as const

    for (const [name, key] of limits) {
      if (!(await checkRateLimit(ctx, name, { key })).ok) {
        return null
      }
    }

    await countOffer(
      ctx,
      offer,
      (["seen", "taken", "closed"] as const).filter((count) => args[count])
    )

    return null
  },
})

/** Remembers which offer opened this visitor's chat, for the order to come. */
export const arrive = mutation({
  args: {
    organizationId: v.string(),
    offerId: v.id("siteOffers"),
    contactSessionId: v.id("contactSessions"),
  },
  handler: async (ctx, args) => {
    await requireContactSession(ctx, args)

    const offer = await ctx.db.get(args.offerId)

    if (!offer || offer.organizationId !== args.organizationId) {
      return null
    }

    const row = await ctx.db
      .query("siteOfferArrivals")
      .withIndex("by_contact_session_id", (q) =>
        q.eq("contactSessionId", args.contactSessionId)
      )
      .unique()
    const arrival = { offerId: offer._id, at: Date.now() }

    if (row) {
      await ctx.db.patch(row._id, arrival)
    } else {
      await ctx.db.insert("siteOfferArrivals", {
        organizationId: args.organizationId,
        contactSessionId: args.contactSessionId,
        ...arrival,
      })
    }

    return null
  },
})

/* ── the wheel ──────────────────────────────────────────────────────────── */

type Win = {
  prizeId: string | null
  kind: OfferPrize["kind"] | "none"
  value?: number
  text?: string
  minOrder?: number
  code?: string
  endsAt?: number
}

type SpinResult =
  | { status: "won"; win: Win }
  | { status: "phone" | "already" | "over" | "busy" }

const toWin = (spin: Doc<"siteOfferSpins">): Win => ({
  prizeId: spin.prizeId,
  kind: spin.kind,
  value: spin.value,
  text: spin.text,
  minOrder: spin.minOrder,
  code: spin.code,
  endsAt: spin.endsAt,
})

/**
 * A mobile number somebody can be called on. A number from here has nine
 * digits after +998, and one digit missing is the usual slip.
 */
const spinPhone = (typed: string) => {
  const phone = customerPhone(typed.slice(0, 40))

  return phone && /^\+(?:998\d{9}|(?!998)\d{10,15})$/.test(phone) ? phone : null
}

/** The number joins Leads and Customers the way a typed email does. */
const keepPhone = async (
  ctx: MutationCtx,
  session: Doc<"contactSessions">,
  phone: string
) => {
  const isNew = isAnonymousContactSession(session)

  if (isNew) {
    const details = {
      name: phone,
      email: `${phone.slice(1)}@phone.osonflow.local`,
    }

    await ctx.db.patch(session._id, { ...details, isAnonymous: false })
    await ctx.runMutation(internal.system.integrationWebhooks.dispatchEvent, {
      organizationId: session.organizationId,
      eventType: "contact_session.created",
      payload: {
        contactSessionId: session._id,
        ...details,
        expiresAt: session.expiresAt,
        identified: true,
        metadata: session.metadata,
      },
    })
  }

  await rememberVisitor(ctx, session._id)
  await syncContactCustomer(ctx, session._id)

  const link = await getContactLink(ctx, session._id)
  const customer = link ? await ctx.db.get(link.customerId) : null

  // Nobody proved the number is theirs, so it never joins them to a customer
  // who already has it. An order with that number will.
  if (customer && !customer.phone) {
    await saveCustomer(ctx, customer, { phone })
  }

  if (isNew) {
    await scheduleTeamAlert(ctx, session.organizationId, {
      kind: "lead",
      contactSessionId: session._id,
    })
  }
}

/** Counts a win and takes the prize off the wheel when it was the last. */
const takePrize = async (
  ctx: MutationCtx,
  offer: Doc<"siteOffers">,
  prize: OfferPrize
) => {
  const stock = await getStock(ctx, offer._id)
  const count = wonCount(stock, prize.id) + 1
  const won = [
    ...(stock?.won ?? []).filter((item) => item.id !== prize.id),
    { id: prize.id, count },
  ]

  if (stock) {
    await ctx.db.patch(stock._id, { won })
  } else {
    await ctx.db.insert("siteOfferStock", { offerId: offer._id, won })
  }

  if (count >= prize.limit) {
    await ctx.db.patch(offer._id, {
      goneIds: [...(offer.goneIds ?? []), prize.id],
    })
  }
}

/**
 * One turn of the wheel, decided here in full before anything moves on the
 * page. The browser sends a phone number and nothing about a prize; everything
 * runs in one transaction, so two quick taps are one spin and the last prize
 * goes to one person.
 */
export const spin = mutation({
  args: {
    organizationId: v.string(),
    offerId: v.id("siteOffers"),
    browserId: v.string(),
    contactSessionId: v.id("contactSessions"),
    phone: v.string(),
  },
  handler: async (ctx, args): Promise<SpinResult> => {
    const session = await requireContactSession(ctx, args)
    const offer = await ctx.db.get(args.offerId)
    const now = Date.now()

    if (
      offer?.kind !== "wheel" ||
      offer.organizationId !== args.organizationId ||
      !isShowing(offer, now)
    ) {
      return { status: "over" }
    }

    const phone = spinPhone(args.phone)

    if (!phone || !/^[\w-]{16,64}$/.test(args.browserId)) {
      return { status: "phone" }
    }

    const mine = await ctx.db
      .query("siteOfferSpins")
      .withIndex("by_offer_id_and_browser_id", (q) =>
        q.eq("offerId", offer._id).eq("browserId", args.browserId)
      )
      .first()

    if (mine) {
      // The answer may have been lost on the way; the same person asking again
      // gets the same prize.
      return mine.phone === phone
        ? { status: "won", win: toWin(mine) }
        : { status: "already" }
    }

    for (const [name, key] of [
      ["siteOfferSpinByVisitor", args.browserId],
      ["siteOfferSpinByOrg", args.organizationId],
    ] as const) {
      if (!(await checkRateLimit(ctx, name, { key })).ok) {
        return { status: "busy" }
      }
    }

    // Says only that the number was used, never what it won.
    const byPhone = await ctx.db
      .query("siteOfferSpins")
      .withIndex("by_offer_id_and_phone", (q) =>
        q.eq("offerId", offer._id).eq("phone", phone)
      )
      .first()

    if (byPhone) {
      return { status: "already" }
    }

    if (
      offerProblem(offer, {
        sells: await sellsInWebChat(ctx, offer.organizationId),
        product: null,
        promo: null,
      })
    ) {
      return { status: "over" }
    }

    const prize = drawPrize(offer)
    const endsAt = prize
      ? endOfDayAfter(now, offer.codeDays ?? CODE_DAYS)
      : undefined
    const won =
      prize && prize.kind !== "gift"
        ? await createWonCode(ctx, {
            organizationId: offer.organizationId,
            offerId: offer._id,
            kind: prize.kind,
            value: prize.value!,
            minOrder: prize.minOrder,
            endsAt: endsAt!,
          })
        : null

    if (won) {
      await ctx.scheduler.runAt(
        endsAt!,
        internal.system.siteOffers.retireCode,
        { promoCodeId: won.promoCodeId }
      )
    }

    if (prize) {
      await takePrize(ctx, offer, prize)
    }

    const spinId = await ctx.db.insert("siteOfferSpins", {
      organizationId: offer.organizationId,
      offerId: offer._id,
      phone,
      browserId: args.browserId,
      prizeId: prize?.id ?? null,
      kind: prize?.kind ?? "none",
      value: prize?.value,
      text: prize?.text,
      minOrder: prize?.minOrder,
      code: won?.code,
      promoCodeId: won?.promoCodeId,
      endsAt,
      contactSessionId: session._id,
      createdAt: now,
    })

    await keepPhone(ctx, session, phone)
    await countOffer(ctx, offer, ["phones"] satisfies OfferCount[])

    return { status: "won", win: toWin((await ctx.db.get(spinId))!) }
  },
})
