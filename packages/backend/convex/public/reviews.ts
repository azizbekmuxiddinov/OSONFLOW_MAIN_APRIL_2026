import { v } from "convex/values"
import { internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import {
  action,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server"
import { sniffImageMediaType } from "../lib/chatAttachments"
import { hashLinkToken, newLinkToken } from "../lib/courierLink"
import {
  cleanReviewText,
  cleanShownName,
  defaultShownName,
  MAX_REVIEW_PHOTO_BYTES,
  MAX_REVIEW_PHOTOS,
  REVIEW_CHANGE_MS,
} from "../lib/reviewRules"
import {
  canChangeReview,
  findReviewAsk,
  listOrderReviews,
  listShownReviews,
  openReviewLink,
  reviewableItems,
  writeReview,
  type ShownReview,
} from "../lib/reviewStore"
import { publishedPage } from "../lib/shopCheckoutStore"
import { getProductOnSale } from "../lib/shopWindow"

/**
 * The page where a customer says how their order was. The link is the whole
 * key and opens this one order, so nothing here tells more than what they
 * bought: no phone, no address, no full name.
 */

const SHOWN_AT_ONCE = 3
const SHOWN_MOST = 30
const readPage = async (ctx: MutationCtx, order: Doc<"orders">) => {
  const now = Date.now()
  const [reviews, ask, shop] = await Promise.all([
    listOrderReviews(ctx, order._id),
    findReviewAsk(ctx, order._id),
    ctx.db
      .query("shopPages")
      .withIndex("by_organization_id", (q) =>
        q.eq("organizationId", order.organizationId)
      )
      .unique(),
  ])

  return {
    shop: shop?.name ?? null,
    slug: shop?.isPublished ? shop.slug : null,
    /** What they write in, when it is known. */
    language: ask?.language ?? null,
    number: order.number,
    name: reviews[0]?.shownName ?? defaultShownName(order.customerName),
    items: await Promise.all(
      reviewableItems(order).map(async (item) => {
        const review = reviews.find((row) => row.productId === item.productId)
        const product = await ctx.db.get(item.productId)

        return {
          productId: item.productId,
          name: item.name,
          option: item.option ?? null,
          imageUrl: product?.imageStorageId
            ? await ctx.storage.getUrl(product.imageStorageId)
            : null,
          stars: review?.stars ?? 0,
          text: review?.text ?? "",
          photos: await Promise.all(
            (review?.photos ?? []).map(async (id) => ({
              id,
              url: await ctx.storage.getUrl(id),
            }))
          ),
          answer: review?.answer ?? null,
          /** Null when it was never written. */
          state: review
            ? canChangeReview(review, now)
              ? ("open" as const)
              : ("closed" as const)
            : null,
          changeUntil: review ? review.writtenAt + REVIEW_CHANGE_MS : null,
        }
      })
    ),
  }
}

export type ReviewPage = Awaited<ReturnType<typeof readPage>>

/** A mutation, so that reading is counted too. */
export const open = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const opened = await openReviewLink(
      ctx,
      (await hashLinkToken(args.token)) ?? ""
    )

    return opened.status === "ok"
      ? {
          status: "ok" as const,
          page: await readPage(ctx, opened.order),
        }
      : { status: opened.status }
  },
})

export const save = mutation({
  args: {
    token: v.string(),
    name: v.string(),
    items: v.array(
      v.object({
        productId: v.string(),
        stars: v.number(),
        text: v.string(),
        photos: v.array(v.string()),
      })
    ),
  },
  handler: async (ctx, args) => {
    const opened = await openReviewLink(
      ctx,
      (await hashLinkToken(args.token)) ?? ""
    )

    if (opened.status !== "ok") {
      return { status: opened.status }
    }

    const { order } = opened
    const own = (
      await ctx.db
        .query("reviewPhotos")
        .withIndex("by_order_id", (q) => q.eq("orderId", order._id))
        .take(500)
    ).map((photo) => photo.storageId)
    const taken = new Set<string>()
    let isTooLate = false

    for (const item of reviewableItems(order)) {
      const said = args.items.find((row) => row.productId === item.productId)

      if (!said || ![1, 2, 3, 4, 5].includes(said.stars)) {
        continue
      }

      // Only photos sent for this very order, each in one review.
      const photos = own
        .filter((id) => said.photos.includes(id) && !taken.has(id))
        .sort(
          (left, right) =>
            said.photos.indexOf(left) - said.photos.indexOf(right)
        )
        .slice(0, MAX_REVIEW_PHOTOS)

      photos.forEach((id) => taken.add(id))

      const text = cleanReviewText(said.text)
      const outcome = await writeReview(ctx, order, {
        productId: item.productId,
        stars: said.stars,
        ...(text ? { text } : {}),
        photos,
        shownName: cleanShownName(args.name, order.customerName),
      })

      isTooLate ||= outcome === "too_late"
    }

    return {
      status: isTooLate ? ("too_late" as const) : ("ok" as const),
      page: await readPage(ctx, order),
    }
  },
})

/**
 * Takes one photo, already made small by the page. The bytes come through here
 * and never through an upload address, so nothing unchecked is ever stored.
 */
export const addPhoto = action({
  args: { token: v.string(), photo: v.bytes() },
  handler: async (
    ctx,
    args
  ): Promise<
    | { status: "gone" | "expired" | "busy" | "full" | "not_a_photo" }
    | { status: "ok"; id: string; url: string | null }
  > => {
    if (
      args.photo.byteLength > MAX_REVIEW_PHOTO_BYTES ||
      sniffImageMediaType(args.photo) !== "image/jpeg"
    ) {
      return { status: "not_a_photo" }
    }

    // Asked first, so that a made-up link never puts anything in storage.
    const { status, orderId } = await ctx.runMutation(
      internal.system.reviews.admitPhoto,
      { hash: (await hashLinkToken(args.token)) ?? "" }
    )

    if (status !== "ok" || !orderId) {
      return { status: status === "ok" ? "gone" : status }
    }

    const id = await ctx.storage.store(
      new Blob([args.photo], { type: "image/jpeg" })
    )
    await ctx.runMutation(internal.system.reviews.keepPhoto, {
      orderId,
      storageId: id,
    })

    return { status: "ok", id, url: await ctx.storage.getUrl(id) }
  },
})

/** From "your orders" on the shop page. Null when it is not theirs to rate. */
export const linkFromOrder = action({
  args: {
    slug: v.string(),
    token: v.string(),
    initData: v.optional(v.string()),
    number: v.number(),
  },
  handler: async (ctx, args): Promise<{ token: string } | null> => {
    const token = newLinkToken()

    return (await ctx.runMutation(internal.system.reviews.linkFromOrder, {
      ...args,
      hash: (await hashLinkToken(token))!,
    }))
      ? { token }
      : null
  },
})

/* ── what everybody may read ────────────────────────────────────────────── */

const reviewsOf = async (
  ctx: QueryCtx,
  organizationId: string,
  productId: string,
  all: boolean | undefined
): Promise<{ reviews: ShownReview[]; hasMore: boolean }> => {
  // Only for a product a stranger can see anyway.
  const product = await getProductOnSale(ctx, organizationId, productId)

  if (!product?.rating) {
    return { reviews: [], hasMore: false }
  }

  const limit = all ? SHOWN_MOST : SHOWN_AT_ONCE
  const reviews = await listShownReviews(
    ctx,
    product.id as Id<"products">,
    limit + 1
  )

  return {
    reviews: reviews.slice(0, limit),
    hasMore: !all && reviews.length > limit,
  }
}

/** Under a product in the widget. */
export const listForProduct = query({
  args: {
    organizationId: v.string(),
    productId: v.string(),
    all: v.optional(v.boolean()),
  },
  handler: async (ctx, args) =>
    await reviewsOf(ctx, args.organizationId, args.productId, args.all),
})

/** Under a product on the shop page. */
export const listForPage = query({
  args: {
    slug: v.string(),
    productId: v.string(),
    all: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const page = await publishedPage(ctx, args.slug)

    return page
      ? await reviewsOf(ctx, page.organizationId, args.productId, args.all)
      : { reviews: [], hasMore: false }
  },
})
