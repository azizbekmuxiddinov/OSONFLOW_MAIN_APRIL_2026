import { paginationOptsValidator } from "convex/server"
import { ConvexError, v } from "convex/values"
import type { Doc } from "../_generated/dataModel"
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server"
import { DAY_MS } from "../lib/autopilotRules"
import { requireOrganizationIdentity } from "../lib/organizationIdentity"
import { cleanAnswer, ratingOf } from "../lib/reviewRules"
import { getReviewSettings, storeReview } from "../lib/reviewStore"
import { listProducts } from "../lib/shopStore"
import {
  reviewHiddenReasonValidator,
  reviewPublishValidator,
} from "../lib/tables/reviews"
import { getCurrentIntegrationId } from "../system/broadcasts"

/**
 * The owner's side of reviews: which to show, what to answer, whom to ask.
 * There is no way here to write one, or to change a customer's words or stars.
 */

const ASKED_DAYS = 30
const COUNT_LIMIT = 500
const WAITING_SHOWN = 50

const invalid = (message: string) =>
  new ConvexError({ code: "INVALID_INPUT", message })

const forOwner = async (ctx: QueryCtx, review: Doc<"reviews">) => {
  const order = await ctx.db.get(review.orderId)

  return {
    _id: review._id,
    productName: review.productName,
    option: review.option,
    stars: review.stars,
    text: review.text,
    photos: (
      await Promise.all(review.photos.map((photo) => ctx.storage.getUrl(photo)))
    ).filter((url) => url !== null),
    shownName: review.shownName,
    status: review.status,
    hiddenReason: review.hiddenReason,
    answer: review.answer,
    writtenAt: review.writtenAt,
    /** What they saw when they decided: see `getOwnedVersion`. */
    changedAt: review.changedAt,
    order: order && {
      number: order.number,
      customerName: order.customerName,
      phone: order.phone,
      conversationId: order.conversationId,
    },
  }
}

export const getOverview = query({
  args: { now: v.number() },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const [
      settings,
      products,
      waiting,
      hidden,
      asks,
      telegram,
      instagram,
      whatsapp,
      page,
    ] = await Promise.all([
      getReviewSettings(ctx, orgId),
      listProducts(ctx, orgId),
      ctx.db
        .query("reviews")
        .withIndex("by_organization_id_and_status_and_written_at", (q) =>
          q.eq("organizationId", orgId).eq("status", "waiting")
        )
        .order("desc")
        .take(WAITING_SHOWN),
      ctx.db
        .query("reviews")
        .withIndex("by_organization_id_and_status_and_written_at", (q) =>
          q.eq("organizationId", orgId).eq("status", "hidden")
        )
        .take(COUNT_LIMIT),
      ctx.db
        .query("reviewAsks")
        .withIndex("by_organization_id_and_at", (q) =>
          q.eq("organizationId", orgId).gt("at", args.now - ASKED_DAYS * DAY_MS)
        )
        .order("desc")
        .take(COUNT_LIMIT),
      getCurrentIntegrationId(ctx, orgId, "telegram"),
      getCurrentIntegrationId(ctx, orgId, "instagram"),
      getCurrentIntegrationId(ctx, orgId, "whatsapp"),
      ctx.db
        .query("shopPages")
        .withIndex("by_organization_id", (q) => q.eq("organizationId", orgId))
        .unique(),
    ])
    const example =
      products.find((product) => product.isActive) ?? products[0] ?? null

    return {
      settings,
      /** Every real rating of the shop's products, as customers see them. */
      rating: ratingOf({
        ratingSum: products.reduce(
          (sum, item) => sum + (item.ratingSum ?? 0),
          0
        ),
        ratingCount: products.reduce(
          (sum, item) => sum + (item.ratingCount ?? 0),
          0
        ),
      }),
      waiting: await Promise.all(
        waiting.map((review) => forOwner(ctx, review))
      ),
      /** Taken down as spam or an insult, and so not in the number. */
      notCounted: hidden.filter((review) => review.hiddenReason !== "personal")
        .length,
      asked: {
        sent: asks.filter((ask) => ask.status === "sent").length,
        closed: asks.filter(
          (ask) => ask.reason === "window_closed" || ask.reason === "left"
        ).length,
      },
      channels: {
        telegram: telegram !== null,
        instagram: instagram !== null,
        whatsapp: whatsapp !== null,
        page: page?.isPublished === true,
      },
      example: example?.name ?? null,
    }
  },
})

/** Those already decided, newest first. */
export const getMany = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const result = await ctx.db
      .query("reviews")
      .withIndex("by_organization_id_and_written_at", (q) =>
        q.eq("organizationId", orgId)
      )
      .order("desc")
      .filter((q) => q.neq(q.field("status"), "waiting"))
      .paginate(args.paginationOpts)

    return {
      ...result,
      page: await Promise.all(
        result.page.map((review) => forOwner(ctx, review))
      ),
    }
  },
})

export const saveSettings = mutation({
  args: {
    asking: v.optional(v.boolean()),
    afterDays: v.optional(v.union(v.literal(1), v.literal(2), v.literal(3))),
    publish: v.optional(reviewPublishValidator),
  },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const row = await ctx.db
      .query("reviewSettings")
      .withIndex("by_organization_id", (q) => q.eq("organizationId", orgId))
      .unique()
    const settings = {
      ...(await getReviewSettings(ctx, orgId)),
      ...args,
      updatedAt: Date.now(),
    }

    if (row) {
      await ctx.db.patch(row._id, settings)
    } else {
      await ctx.db.insert("reviewSettings", {
        organizationId: orgId,
        ...settings,
      })
    }
  },
})

const reviewFields = {
  reviewId: v.id("reviews"),
  /** `changedAt` of what the owner was looking at. */
  changedAt: v.number(),
}

/**
 * The review, as long as it still says what the owner read: a customer can
 * change it at any moment, also just before it is let through.
 */
const getOwnedVersion = async (
  ctx: MutationCtx,
  args: { reviewId: Doc<"reviews">["_id"]; changedAt: number }
) => {
  const { orgId } = await requireOrganizationIdentity(ctx)
  const review = await ctx.db.get(args.reviewId)

  if (!review || review.organizationId !== orgId) {
    throw new ConvexError({ code: "NOT_FOUND", message: "Review not found" })
  }

  if (review.changedAt !== args.changedAt) {
    throw invalid("The customer has just changed this review. Read it again.")
  }

  return review
}

export const publish = mutation({
  args: reviewFields,
  handler: async (ctx, args) => {
    const review = await getOwnedVersion(ctx, args)

    await storeReview(ctx, {
      reviewId: review._id,
      fields: { status: "published", hiddenReason: undefined },
    })
  },
})

export const hide = mutation({
  args: { ...reviewFields, reason: reviewHiddenReasonValidator },
  handler: async (ctx, args) => {
    const review = await getOwnedVersion(ctx, args)

    // Stars alone are nobody's phone number and insult no one.
    if (!review.text && review.photos.length === 0) {
      throw invalid("A rating without words can't be hidden.")
    }

    await storeReview(ctx, {
      reviewId: review._id,
      fields: { status: "hidden", hiddenReason: args.reason },
    })
  },
})

/** Empty words take the answer back. */
export const answer = mutation({
  args: { ...reviewFields, text: v.string() },
  handler: async (ctx, args) => {
    const review = await getOwnedVersion(ctx, args)
    const text = cleanAnswer(args.text)

    await storeReview(ctx, {
      reviewId: review._id,
      fields: { answer: text, answeredAt: text ? Date.now() : undefined },
    })
  },
})
