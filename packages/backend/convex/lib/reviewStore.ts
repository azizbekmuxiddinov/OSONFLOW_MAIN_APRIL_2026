import { internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { checkRateLimit } from "./rateLimits"
import {
  BAD_STARS,
  ratingOf,
  REVIEW_CHANGE_MS,
  reviewWeight,
  showsByItself,
} from "./reviewRules"

/** Reviews and what they add up to. */

type Ctx = QueryCtx | MutationCtx
type Review = Doc<"reviews">

const DEFAULTS = {
  asking: false,
  afterDays: 2,
  publish: "good",
} as const

export const getReviewSettings = async (
  ctx: Ctx,
  organizationId: string
): Promise<Pick<Doc<"reviewSettings">, "asking" | "afterDays" | "publish">> => {
  const row = await ctx.db
    .query("reviewSettings")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .unique()

  return row
    ? { asking: row.asking, afterDays: row.afterDays, publish: row.publish }
    : DEFAULTS
}

/** An order has as many as it has different products. */
export const listOrderReviews = async (ctx: Ctx, orderId: Id<"orders">) =>
  await ctx.db
    .query("reviews")
    .withIndex("by_order_id", (q) => q.eq("orderId", orderId))
    .take(100)

export const findReviewAsk = async (ctx: Ctx, orderId: Id<"orders">) =>
  await ctx.db
    .query("reviewAsks")
    .withIndex("by_order_id", (q) => q.eq("orderId", orderId))
    .unique()

/** Each product of an order once: two sizes of one thing get one review. */
export const reviewableItems = (order: Doc<"orders">) =>
  order.items.filter(
    (item, index) =>
      order.items.findIndex((other) => other.productId === item.productId) ===
      index
  )

export const canChangeReview = (review: Review, now: number) =>
  now < review.writtenAt + REVIEW_CHANGE_MS

/**
 * The one place a review is written, whoever changes it. What it adds to its
 * product moves in the same transaction, so the sums always equal a recount.
 */
export const storeReview = async (
  ctx: MutationCtx,
  change:
    | { reviewId: Id<"reviews">; fields: Partial<Omit<Review, "productId">> }
    | { insert: Omit<Review, "_id" | "_creationTime"> }
): Promise<Review> => {
  const before = "reviewId" in change ? await ctx.db.get(change.reviewId) : null
  let reviewId: Id<"reviews">

  if ("insert" in change) {
    reviewId = await ctx.db.insert("reviews", change.insert)
  } else {
    reviewId = change.reviewId
    await ctx.db.patch(reviewId, change.fields)
  }

  const review = (await ctx.db.get(reviewId))!
  const was = reviewWeight(before)
  const is = reviewWeight(review)

  if (was.stars !== is.stars || was.count !== is.count) {
    const product = await ctx.db.get(review.productId)

    if (product) {
      const ratingCount = (product.ratingCount ?? 0) + is.count - was.count

      await ctx.db.patch(product._id, {
        ratingCount: ratingCount || undefined,
        ratingSum: ratingCount
          ? (product.ratingSum ?? 0) + is.stars - was.stars
          : undefined,
      })
    }
  }

  return review
}

/** Photos go with the review that took them, or with nothing at all. */
const dropPhotos = async (ctx: MutationCtx, storageIds: Id<"_storage">[]) => {
  for (const storageId of storageIds) {
    const row = await ctx.db
      .query("reviewPhotos")
      .withIndex("by_storage_id", (q) => q.eq("storageId", storageId))
      .unique()

    if (row) {
      await ctx.db.delete(row._id)
      await ctx.storage.delete(storageId)
    }
  }
}

const isSame = (left: Review, right: { text?: string; photos: string[] }) =>
  left.text === right.text &&
  left.photos.length === right.photos.length &&
  left.photos.every((photo, index) => photo === right.photos[index])

/**
 * What the customer says about one product of their order. The caller has
 * checked that it is their order and cleaned the words.
 */
export const writeReview = async (
  ctx: MutationCtx,
  order: Doc<"orders">,
  said: {
    productId: Id<"products">
    stars: number
    text?: string
    photos: Id<"_storage">[]
    shownName: string
  },
  /** Longer in Telegram, where the words come after the stars. */
  alertDelayMs = 0
): Promise<"saved" | "too_late" | "not_delivered"> => {
  const now = Date.now()
  const { publish } = await getReviewSettings(ctx, order.organizationId)
  const reviews = await listOrderReviews(ctx, order._id)
  const existing = reviews.find((review) => review.productId === said.productId)
  const status = showsByItself(publish, said)
    ? ("published" as const)
    : ("waiting" as const)
  let review: Review

  if (existing) {
    if (existing.stars === said.stars && isSame(existing, said)) {
      if (
        existing.shownName !== said.shownName &&
        canChangeReview(existing, now)
      ) {
        await ctx.db.patch(existing._id, { shownName: said.shownName })
      }

      return "saved"
    }

    if (!canChangeReview(existing, now)) {
      return "too_late"
    }

    review = await storeReview(ctx, {
      reviewId: existing._id,
      fields: {
        stars: said.stars,
        text: said.text,
        photos: said.photos,
        shownName: said.shownName,
        changedAt: now,
        // Once taken down for what it said, new words are looked at first.
        // New stars under words the owner already let through change nothing.
        status:
          existing.status === "hidden"
            ? "waiting"
            : existing.status === "published" && isSame(existing, said)
              ? "published"
              : status,
        hiddenReason: undefined,
      },
    })
    await dropPhotos(
      ctx,
      existing.photos.filter((photo) => !said.photos.includes(photo))
    )
  } else {
    const item = order.items.find((line) => line.productId === said.productId)

    if (order.status !== "delivered" || !item) {
      return "not_delivered"
    }

    review = await storeReview(ctx, {
      insert: {
        ...said,
        organizationId: order.organizationId,
        orderId: order._id,
        productName: item.name,
        ...(item.option ? { option: item.option } : {}),
        status,
        writtenAt: now,
        changedAt: now,
      },
    })
  }

  // One call to the team for one order, however many products were bad.
  if (
    review.stars <= BAD_STARS &&
    !reviews.some((item) => item.alertedAt !== undefined)
  ) {
    await ctx.db.patch(review._id, { alertedAt: now })
    await ctx.scheduler.runAfter(
      alertDelayMs,
      internal.system.reviews.alertBad,
      { orderId: order._id }
    )
  }

  return "saved"
}

/* ── the link ───────────────────────────────────────────────────────────── */

type Opened =
  | { status: "gone" | "expired" | "busy" }
  | { status: "ok"; order: Doc<"orders"> }

/** What a link opens. A wrong one and a withdrawn one look the same. */
export const openReviewLink = async (
  ctx: MutationCtx,
  hash: string,
  limit: "reviewPageByOrder" | "reviewPhotoByOrder" = "reviewPageByOrder"
): Promise<Opened> => {
  const link = await ctx.db
    .query("reviewLinks")
    .withIndex("by_hash", (q) => q.eq("hash", hash))
    .unique()
  const order = link ? await ctx.db.get(link.orderId) : null

  if (!link || !order) {
    return { status: "gone" }
  }

  if (!(await checkRateLimit(ctx, limit, { key: order._id })).ok) {
    return { status: "busy" }
  }

  if (link.expiresAt < Date.now()) {
    return { status: "expired" }
  }

  // Not theirs to rate after all, unless they already did.
  return order.status === "delivered" ||
    (await listOrderReviews(ctx, order._id)).length > 0
    ? { status: "ok", order }
    : { status: "gone" }
}

/* ── what everybody may read ────────────────────────────────────────────── */

export type ShownReview = {
  id: string
  name: string
  stars: number
  text: string | null
  photos: string[]
  answer: string | null
  writtenAt: number
}

/**
 * Newest first. Names each field it lets out: whose order it was, their phone
 * and the reason a review is hidden stay here.
 */
export const listShownReviews = async (
  ctx: QueryCtx,
  productId: Id<"products">,
  limit: number
): Promise<ShownReview[]> => {
  const reviews = await ctx.db
    .query("reviews")
    .withIndex("by_product_id_and_status_and_written_at", (q) =>
      q.eq("productId", productId).eq("status", "published")
    )
    .order("desc")
    .take(limit)

  return await Promise.all(
    reviews.map(async (review) => ({
      id: review._id,
      name: review.shownName,
      stars: review.stars,
      text: review.text ?? null,
      photos: (
        await Promise.all(
          review.photos.map((photo) => ctx.storage.getUrl(photo))
        )
      ).filter((url) => url !== null),
      answer: review.answer ?? null,
      writtenAt: review.writtenAt,
    }))
  )
}

const QUOTE_LENGTH = 140

/**
 * Words of a buyer for the assistant to pass on: a short review whose stars
 * are nearest to the average, so that one voice stands for the rest.
 */
export const quoteReview = async (
  ctx: QueryCtx,
  product: Doc<"products">
): Promise<{ name: string; text: string } | null> => {
  const rating = ratingOf(product)

  if (!rating) {
    return null
  }

  const [best] = (
    await ctx.db
      .query("reviews")
      .withIndex("by_product_id_and_status_and_written_at", (q) =>
        q.eq("productId", product._id).eq("status", "published")
      )
      .order("desc")
      .take(30)
  )
    .filter((review) => review.text && review.text.length <= QUOTE_LENGTH)
    .sort(
      (left, right) =>
        Math.abs(left.stars - rating.average) -
        Math.abs(right.stars - rating.average)
    )

  return best
    ? { name: best.shownName, text: best.text!.replace(/\s+/g, " ") }
    : null
}
