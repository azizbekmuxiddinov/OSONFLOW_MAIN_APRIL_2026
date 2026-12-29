import { ConvexError, v } from "convex/values"
import { internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import {
  action,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server"
import {
  MAX_COMMENT_RULES,
  MAX_OWN_MESSAGE,
  MAX_PUBLIC_REPLY,
  MAX_RULE_WORD_LENGTH,
  MAX_RULE_WORDS,
} from "../lib/commentRules"
import { fetchPosts } from "../lib/instagramApi"
import { requireOrganizationIdentity } from "../lib/organizationIdentity"
import { normalizeWords } from "../lib/shop"
import { priceNow } from "../lib/sale"
import { getShopSettings } from "../lib/shopStore"

const RECENT_COMMENTS = 20

const invalid = (message: string) =>
  new ConvexError({ code: "INVALID_INPUT", message })

const getInstagram = async (
  ctx: QueryCtx | MutationCtx,
  organizationId: string
) => {
  const integration = await ctx.db
    .query("instagramIntegrations")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .unique()

  return integration?.isEnabled ? integration : null
}

const getDelivery = (ctx: QueryCtx | MutationCtx, organizationId: string) =>
  ctx.db
    .query("commentDelivery")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .unique()

const listRules = (ctx: QueryCtx | MutationCtx, organizationId: string) =>
  ctx.db
    .query("commentRules")
    .withIndex("by_organization_id", (q) =>
      q.eq("organizationId", organizationId)
    )
    .take(MAX_COMMENT_RULES)

export const getPage = query({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const [instagram, delivery, rules, settings, widget, recent] =
      await Promise.all([
        getInstagram(ctx, orgId),
        getDelivery(ctx, orgId),
        listRules(ctx, orgId),
        getShopSettings(ctx, orgId),
        ctx.db
          .query("widgetSettings")
          .withIndex("by_organization_id", (q) => q.eq("organizationId", orgId))
          .first(),
        ctx.db
          .query("commentReplies")
          .withIndex("by_organization_id_and_created_at", (q) =>
            q.eq("organizationId", orgId)
          )
          .order("desc")
          .take(RECENT_COMMENTS),
      ])

    return {
      instagram: instagram ? { username: instagram.username } : null,
      delivery: delivery
        ? {
            isSubscribed: delivery.isSubscribed,
            lastCommentAt: delivery.lastCommentAt,
          }
        : null,
      takesOrders: settings.takesOrders,
      greeting: widget?.greetMessage ?? "",
      rules: await Promise.all(
        rules.map(async (rule) => {
          const stored = rule.productId
            ? await ctx.db.get(rule.productId)
            : null
          const product = stored && priceNow(stored)

          return {
            _id: rule._id,
            isEnabled: rule.isEnabled,
            mediaId: rule.post?.mediaId,
            post: rule.post
              ? {
                  mediaId: rule.post.mediaId,
                  caption: rule.post.caption,
                  permalink: rule.post.permalink,
                  imageUrl: rule.post.imageStorageId
                    ? await ctx.storage.getUrl(rule.post.imageStorageId)
                    : null,
                }
              : null,
            anyComment: rule.anyComment,
            asksPrice: rule.asksPrice,
            words: rule.words,
            productId: rule.productId,
            product:
              product?.organizationId === orgId
                ? {
                    _id: product._id,
                    name: product.name,
                    price: product.price,
                    regularPrice: product.regularPrice,
                    saleEndsAt: product.saleEndsAt,
                    stock: product.stock,
                    options: product.options,
                    isActive: product.isActive,
                  }
                : null,
            message: rule.message,
            publicReply: rule.publicReply,
            answeredCount: rule.answeredCount,
            wroteBackCount: rule.wroteBackCount,
            orderCount: rule.orderCount,
            createdAt: rule.createdAt,
          }
        })
      ),
      recent: recent.map((reply) => ({
        _id: reply._id,
        username: reply.username,
        commentText: reply.commentText,
        status: reply.status,
        reason: reply.reason,
        publicReplyStatus: reply.publicReplyStatus,
        hasWrittenBack: reply.status === "sent" && Boolean(reply.wroteBackAt),
        hasOrdered: Boolean(reply.orderId),
        createdAt: reply.createdAt,
      })),
    }
  },
})

const ruleFields = {
  /** Null is every post. */
  post: v.union(
    v.null(),
    v.object({
      mediaId: v.string(),
      caption: v.optional(v.string()),
      permalink: v.optional(v.string()),
    })
  ),
  anyComment: v.boolean(),
  asksPrice: v.boolean(),
  words: v.array(v.string()),
  productId: v.optional(v.id("products")),
  message: v.optional(v.string()),
  publicReply: v.optional(v.string()),
}

type RuleInput = {
  post: { mediaId: string; caption?: string; permalink?: string } | null
  anyComment: boolean
  asksPrice: boolean
  words: string[]
  productId?: Id<"products">
  message?: string
  publicReply?: string
}

const cleanRule = async (
  ctx: MutationCtx,
  organizationId: string,
  input: RuleInput
) => {
  const words = new Map<string, string>()

  for (const word of input.words) {
    const clean = word
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, MAX_RULE_WORD_LENGTH)

    if (clean) {
      const key = normalizeWords(clean) || clean
      words.set(key, words.get(key) ?? clean)
    }
  }

  if (words.size > MAX_RULE_WORDS) {
    throw invalid(`One rule can have up to ${MAX_RULE_WORDS} words.`)
  }

  if (!input.anyComment && !input.asksPrice && words.size === 0) {
    throw invalid("Say which comments to answer.")
  }

  const product = input.productId ? await ctx.db.get(input.productId) : null

  if (input.productId && product?.organizationId !== organizationId) {
    throw invalid("Choose the product again.")
  }

  const message = input.message?.trim() || undefined
  const publicReply =
    input.publicReply?.replace(/\s+/g, " ").trim() || undefined

  if (!product && !message) {
    throw invalid("Choose a product or write the message.")
  }

  if (
    (message?.length ?? 0) > MAX_OWN_MESSAGE ||
    (publicReply?.length ?? 0) > MAX_PUBLIC_REPLY
  ) {
    throw invalid("The message is too long.")
  }

  if (input.post && !/^\d{5,40}$/.test(input.post.mediaId)) {
    throw invalid("Choose the post again.")
  }

  return {
    anyComment: input.anyComment,
    asksPrice: !input.anyComment && input.asksPrice,
    words: input.anyComment ? [] : [...words.values()],
    productId: product?._id,
    message,
    publicReply,
    post: input.post
      ? {
          mediaId: input.post.mediaId,
          caption: input.post.caption?.trim().slice(0, 500) || undefined,
          permalink: /^https:\/\/(www\.)?instagram\.com\//.test(
            input.post.permalink ?? ""
          )
            ? input.post.permalink?.slice(0, 300)
            : undefined,
        }
      : undefined,
  }
}

const getOwnRule = async (ctx: MutationCtx, ruleId: Id<"commentRules">) => {
  const { orgId } = await requireOrganizationIdentity(ctx)
  const rule = await ctx.db.get(ruleId)

  if (!rule || rule.organizationId !== orgId) {
    throw new ConvexError({ code: "NOT_FOUND", message: "Rule not found" })
  }

  return rule
}

const releasePicture = async (ctx: MutationCtx, rule: Doc<"commentRules">) => {
  const storageId = rule.post?.imageStorageId

  if (!storageId) {
    return
  }

  const owner = await ctx.db
    .query("storageObjects")
    .withIndex("by_storage_id", (q) => q.eq("storageId", storageId))
    .unique()

  if (owner) {
    await ctx.db.delete(owner._id)
  }

  await ctx.storage.delete(storageId)
}

/** A rule only goes on when it can work; the first one asks for the comments. */
const readyToAnswer = async (ctx: MutationCtx, organizationId: string) => {
  if (!(await getInstagram(ctx, organizationId))) {
    throw invalid("Connect Instagram first.")
  }

  if (!(await getDelivery(ctx, organizationId))?.isSubscribed) {
    await ctx.scheduler.runAfter(
      0,
      internal.system.instagramComments.subscribe,
      { organizationId }
    )
  }
}

export const createRule = mutation({
  args: { ...ruleFields, isEnabled: v.boolean() },
  handler: async (ctx, { isEnabled, ...input }) => {
    const { orgId } = await requireOrganizationIdentity(ctx)

    if ((await listRules(ctx, orgId)).length >= MAX_COMMENT_RULES) {
      throw invalid(`You can have up to ${MAX_COMMENT_RULES} rules.`)
    }

    const rule = await cleanRule(ctx, orgId, input)

    if (isEnabled) {
      await readyToAnswer(ctx, orgId)
    }

    const now = Date.now()
    const ruleId = await ctx.db.insert("commentRules", {
      organizationId: orgId,
      ...rule,
      isEnabled,
      answeredCount: 0,
      wroteBackCount: 0,
      orderCount: 0,
      createdAt: now,
      updatedAt: now,
    })

    if (rule.post) {
      await ctx.scheduler.runAfter(
        0,
        internal.system.instagramComments.keepPostPicture,
        { ruleId }
      )
    }

    return ruleId
  },
})

export const updateRule = mutation({
  args: { ruleId: v.id("commentRules"), ...ruleFields },
  handler: async (ctx, { ruleId, ...input }) => {
    const rule = await getOwnRule(ctx, ruleId)
    const next = await cleanRule(ctx, rule.organizationId, input)
    const isSamePost = rule.post?.mediaId === next.post?.mediaId

    if (!isSamePost) {
      await releasePicture(ctx, rule)
    }

    await ctx.db.patch(rule._id, {
      ...next,
      post: isSamePost ? rule.post : next.post,
      updatedAt: Date.now(),
    })

    if (next.post && !(isSamePost && rule.post?.imageStorageId)) {
      await ctx.scheduler.runAfter(
        0,
        internal.system.instagramComments.keepPostPicture,
        { ruleId }
      )
    }
  },
})

export const setEnabled = mutation({
  args: { ruleId: v.id("commentRules"), isEnabled: v.boolean() },
  handler: async (ctx, args) => {
    const rule = await getOwnRule(ctx, args.ruleId)

    if (args.isEnabled) {
      await readyToAnswer(ctx, rule.organizationId)
    }

    await ctx.db.patch(rule._id, {
      isEnabled: args.isEnabled,
      updatedAt: Date.now(),
    })
  },
})

export const removeRule = mutation({
  args: { ruleId: v.id("commentRules") },
  handler: async (ctx, args) => {
    const rule = await getOwnRule(ctx, args.ruleId)
    await releasePicture(ctx, rule)
    await ctx.db.delete(rule._id)
  },
})

/** The shop's own posts, newest first, to choose one from. */
export const listPosts = action({
  args: { after: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const integration: Doc<"instagramIntegrations"> | null = await ctx.runQuery(
      internal.system.instagram.getIntegrationByOrganizationId,
      { organizationId: orgId }
    )

    if (!integration?.isEnabled) {
      throw invalid("Connect Instagram first.")
    }

    const result = await fetchPosts({
      accessToken: integration.accessToken,
      instagramUserId: integration.instagramUserId,
      after: args.after,
    })

    if ("error" in result) {
      console.error("Instagram posts could not be listed", result.error)
      throw new ConvexError({
        code: "INSTAGRAM",
        message:
          result.error.code === 190
            ? "Instagram has signed you out. Connect it again in Integrations."
            : "Instagram didn't show your posts. Try again in a minute.",
      })
    }

    return result
  },
})

/** "Check again": asks Instagram once more to send us the comments. */
export const checkDelivery = action({
  args: {},
  handler: async (ctx): Promise<{ isSubscribed: boolean }> => {
    const { orgId } = await requireOrganizationIdentity(ctx)

    return await ctx.runAction(internal.system.instagramComments.subscribe, {
      organizationId: orgId,
    })
  },
})
