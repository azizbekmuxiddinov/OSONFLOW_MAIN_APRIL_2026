import { v } from "convex/values"
import { internal } from "../_generated/api"
import { action, mutation, query } from "../_generated/server"
import { hashLinkToken } from "../lib/courierLink"
import {
  exampleShop,
  INSTANT_SHOP_MS,
  MAX_QUESTIONS,
  openTitle,
  toInstantItem,
} from "../lib/instantShop"
import { cleanFrom, countDay, findPreview } from "../lib/instantShopStore"
import { checkRateLimit } from "../lib/rateLimits"
import { channelNameFrom } from "../lib/telegramChannel"

/**
 * A shop made of a public Telegram channel, for somebody who has not signed up.
 * Anyone can type any channel, so a preview belongs to the browser that asked
 * for it: it is found by a secret only that browser has.
 */

/** `INSTANT_SHOP=off` on the deployment closes the whole thing. */
const isClosed = () => process.env.INSTANT_SHOP === "off"

export const start = mutation({
  args: {
    /** Made by the web app's server: 32 random bytes. */
    token: v.string(),
    channel: v.string(),
    language: v.union(v.literal("uz"), v.literal("ru"), v.literal("en")),
    from: v.optional(v.string()),
    isExample: v.optional(v.boolean()),
    /** The visitor's address, hashed by the web app's server. */
    visitor: v.string(),
  },
  handler: async (
    ctx,
    args
  ): Promise<{ ok: true } | { ok: false; problem: string }> => {
    const failed = (problem: string) => ({ ok: false, problem }) as const
    const tokenHash = await hashLinkToken(args.token)

    if (isClosed() || !tokenHash) {
      return failed("closed")
    }

    const typed = args.isExample
      ? { name: "" }
      : channelNameFrom(args.channel.slice(0, 200))

    if ("problem" in typed) {
      return failed(typed.problem)
    }

    const own = await checkRateLimit(ctx, "instantShopByVisitor", {
      key: args.visitor.slice(0, 64),
    })

    if (!own.ok) {
      return failed("limit")
    }

    if (!(await checkRateLimit(ctx, "instantShopTotal")).ok) {
      return failed("busy")
    }

    const taken = await ctx.db
      .query("instantShops")
      .withIndex("by_token_hash", (q) => q.eq("tokenHash", tokenHash))
      .unique()

    if (taken) {
      return failed("closed")
    }

    const from = await cleanFrom(ctx, args.from)
    const id = await ctx.db.insert("instantShops", {
      tokenHash,
      channel: typed.name,
      language: args.language,
      step: "posts",
      posts: 0,
      from,
      questions: 0,
      expiresAt: Date.now() + INSTANT_SHOP_MS,
      ...(args.isExample
        ? {
            status: "ready" as const,
            title: "Libos Store",
            isExample: true,
            products: exampleShop(args.language),
          }
        : { status: "reading" as const, products: [] }),
    })

    if (!args.isExample) {
      await countDay(ctx, from, "tried")
      await ctx.scheduler.runAfter(0, internal.system.instantShop.read, { id })
    }

    return { ok: true }
  },
})

/** Everything the visitor may see of it, and nothing of the posts themselves. */
export const get = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const row = await findPreview(ctx, args.token)

    if (!row || isClosed()) {
      return null
    }

    return {
      status: row.status,
      step: row.step,
      channel: row.channel,
      title: openTitle(row.title ?? "", row.channel),
      language: row.language,
      posts: row.posts,
      withPhoto: row.withPhoto ?? 0,
      unclearPrice: row.unclearPrice ?? 0,
      problem: row.problem ?? null,
      found: row.products.length,
      /** Whose photos can be shown already, while the rest is being read. */
      photos: row.products.flatMap((product) =>
        product.photo ? [product.id] : []
      ),
      products:
        row.status === "ready"
          ? row.products.map((product, index) => ({
              ...toInstantItem(product, index, row.language),
              hasPhoto: Boolean(product.photo),
            }))
          : [],
      questionsLeft: Math.max(0, MAX_QUESTIONS - row.questions),
      isExample: row.isExample ?? false,
      isClaimed: row.claimedBy !== undefined,
      expiresAt: row.expiresAt,
    }
  },
})

/** Where on Telegram a photo of this preview is. No other address is given. */
export const getPhoto = query({
  args: { token: v.string(), id: v.string() },
  handler: async (ctx, args) => {
    const row = await findPreview(ctx, args.token)

    return isClosed()
      ? null
      : (row?.products.find((product) => product.id === args.id)?.photo ?? null)
  },
})

/** Telegram's addresses stop working after some hours: reads the posts again. */
export const refreshPhotos = action({
  args: { token: v.string() },
  handler: async (ctx, args): Promise<void> => {
    await ctx.runAction(internal.system.instantShop.refreshPhotos, args)
  },
})

/** Uses up one of the visitor's questions; null when there are none left. */
export const takeQuestion = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const row = await findPreview(ctx, args.token)

    if (
      isClosed() ||
      row?.status !== "ready" ||
      row.questions >= MAX_QUESTIONS ||
      !(await checkRateLimit(ctx, "instantShopQuestionTotal")).ok
    ) {
      return null
    }

    await ctx.db.patch(row._id, { questions: row.questions + 1 })

    return {
      language: row.language,
      questionsLeft: MAX_QUESTIONS - row.questions - 1,
      products: row.products.map((product, index) => {
        const item = toInstantItem(product, index, row.language)
        return {
          name: item.name,
          description: item.description,
          price: item.price,
          sizes: product.sizes,
        }
      }),
    }
  },
})
