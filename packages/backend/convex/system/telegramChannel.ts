import { v } from "convex/values"
import { internal } from "../_generated/api"
import {
  internalAction,
  internalMutation,
  internalQuery,
  type ActionCtx,
} from "../_generated/server"
import {
  readChannelProducts,
  type ChannelReading,
} from "../lib/channelProducts"
import { getOpenAIChatModelFromSecretValue } from "../lib/openai"
import { normalizeWords } from "../lib/shop"
import { normalPriceOf } from "../lib/sale"
import { listProducts } from "../lib/shopStore"
import { channelDraftValidator } from "../lib/tables/telegramChannel"
import {
  MAX_CHANNEL_HTML,
  channelNameFrom,
  parseChannelPage,
  readLimited,
  whyNoPosts,
  type ChannelInfo,
  type ChannelPage,
  type ChannelPost,
  type ChannelProblem,
} from "../lib/telegramChannel"

/**
 * Reading a public Telegram channel from the server.
 *
 *   ctx.runAction(internal.system.telegramChannel.readPage, {
 *     channel: "whatever the owner typed",
 *     before,          // optional: `older` of the page before
 *   }) → ChannelPage   // see lib/telegramChannel.ts
 *
 * It never throws: `{ ok: false, problem }` says why there are no posts. Only
 * t.me is asked, and the same page is kept for ten minutes. To turn posts into
 * product drafts call `readChannelProducts` from lib/channelProducts.ts, and
 * `fetchChannelPhoto` from lib/telegramChannel.ts for a photo.
 */

const KEEP_PAGE_MS = 10 * 60 * 1000
const FORGET_PAGE_MS = 24 * 60 * 60 * 1000
const TIMEOUT_MS = 12_000
const NAME_MODEL = "gpt-4.1-mini"
/** More than this at once and the owner is not going to look through them. */
const MAX_WAITING = 30
const READ_EVERY_MS = 6 * 60 * 60 * 1000

const readWebPage = async (path: string) => {
  const response = await fetch(`https://t.me/${path}`, {
    // A channel without posts to show sends the reader elsewhere.
    redirect: "manual",
    headers: { "accept-language": "en" },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })

  if (response.status >= 300 && response.status < 400) {
    return { isRedirect: true, html: "" }
  }

  const body = response.ok
    ? await readLimited(response, MAX_CHANNEL_HTML)
    : null

  return body ? { isRedirect: false, html: await body.text() } : null
}

const fetchPage = async (
  name: string,
  before: number
): Promise<ChannelPage> => {
  const failed = (problem: ChannelProblem) => ({ ok: false, problem }) as const

  try {
    const page = await readWebPage(
      `s/${name}${before ? `?before=${before}` : ""}`
    )

    if (!page) {
      return failed("unreachable")
    }

    if (page.isRedirect) {
      const card = await readWebPage(name)
      return failed(card?.html ? whyNoPosts(card.html) : "unreachable")
    }

    return parseChannelPage(page.html)
  } catch {
    return failed("unreachable")
  }
}

export const readPage = internalAction({
  args: {
    channel: v.string(),
    before: v.optional(v.number()),
    /** Asks Telegram again, however lately it was read. */
    isFresh: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<ChannelPage> => {
    const typed = channelNameFrom(args.channel)

    if ("problem" in typed) {
      return { ok: false, problem: typed.problem }
    }

    const channel = typed.name.toLowerCase()
    const before =
      args.before && Number.isSafeInteger(args.before) && args.before > 0
        ? args.before
        : 0
    const kept: string | null = args.isFresh
      ? null
      : await ctx.runQuery(internal.system.telegramChannel.getKeptPage, {
          channel,
          before,
        })

    if (kept) {
      return JSON.parse(kept) as ChannelPage
    }

    const page = await fetchPage(channel, before)

    if (page.ok || page.problem !== "unreachable") {
      await ctx.runMutation(internal.system.telegramChannel.keepPage, {
        channel,
        before,
        page: JSON.stringify(page),
      })
    }

    if (!page.ok && page.problem === "changed") {
      console.error("Telegram's channel page is not readable any more", channel)
    }

    return page
  },
})

export const getKeptPage = internalQuery({
  args: { channel: v.string(), before: v.number() },
  handler: async (ctx, args) => {
    const kept = await ctx.db
      .query("telegramChannelPages")
      .withIndex("by_channel_and_before", (q) =>
        q.eq("channel", args.channel).eq("before", args.before)
      )
      .first()

    return kept && kept.readAt > Date.now() - KEEP_PAGE_MS ? kept.page : null
  },
})

export const keepPage = internalMutation({
  args: { channel: v.string(), before: v.number(), page: v.string() },
  handler: async (ctx, args) => {
    const now = Date.now()
    const [kept, old] = await Promise.all([
      ctx.db
        .query("telegramChannelPages")
        .withIndex("by_channel_and_before", (q) =>
          q.eq("channel", args.channel).eq("before", args.before)
        )
        .first(),
      ctx.db
        .query("telegramChannelPages")
        .withIndex("by_read_at", (q) => q.lt("readAt", now - FORGET_PAGE_MS))
        .take(10),
    ])

    for (const row of old) {
      if (row._id !== kept?._id) await ctx.db.delete(row._id)
    }

    if (kept) {
      await ctx.db.patch(kept._id, { page: args.page, readAt: now })
    } else {
      await ctx.db.insert("telegramChannelPages", { ...args, readAt: now })
    }
  },
})

/* ── product drafts for one shop ────────────────────────────────────────── */

export type ShopReading =
  | ({
      ok: true
      channel: ChannelInfo
      older: number | null
      /** The latest post looked at, whatever it was about. */
      newest: number
      /** Already in the shop, added before, or posted there by us. */
      known: number
    } & ChannelReading)
  | { ok: false; problem: ChannelProblem | "limit" | "model" }

/** Posts of this page the shop has not dealt with yet. */
export const listNewPosts = internalQuery({
  args: {
    organizationId: v.string(),
    channel: v.string(),
    postIds: v.array(v.number()),
  },
  handler: async (ctx, args) => {
    const { organizationId } = args
    const channel = args.channel.toLowerCase()
    const fresh: number[] = []

    for (const postId of args.postIds.slice(0, 60)) {
      const [seen, ours] = await Promise.all([
        ctx.db
          .query("channelDrafts")
          .withIndex("by_post", (q) =>
            q
              .eq("organizationId", organizationId)
              .eq("channel", channel)
              .eq("postId", postId)
          )
          .first(),
        ctx.db
          .query("channelPosts")
          .withIndex("by_message_id", (q) =>
            q
              .eq("organizationId", organizationId)
              .eq("channel", channel)
              .eq("messageId", postId)
          )
          .first(),
      ])

      if (!ours && (!seen || seen.status === "waiting")) {
        fresh.push(postId)
      }
    }

    return fresh
  },
})

export const listShopNames = internalQuery({
  args: { organizationId: v.string() },
  handler: async (ctx, args) =>
    (await listProducts(ctx, args.organizationId)).map((product) => ({
      name: normalizeWords(product.name),
      price: normalPriceOf(product),
    })),
})

const readForShop = async (
  ctx: ActionCtx,
  args: {
    organizationId: string
    channel: string
    before?: number
    isFresh?: boolean
    /** Only posts newer than this one. */
    after?: number
  }
): Promise<ShopReading> => {
  const { organizationId } = args
  const page: ChannelPage = await ctx.runAction(
    internal.system.telegramChannel.readPage,
    { channel: args.channel, before: args.before, isFresh: args.isFresh }
  )

  if (!page.ok) {
    return page
  }

  const wanted = page.posts.filter((post) => post.id > (args.after ?? 0))
  const newIds = new Set<number>(
    await ctx.runQuery(internal.system.telegramChannel.listNewPosts, {
      organizationId,
      channel: page.channel.name,
      postIds: wanted.map((post) => post.id),
    })
  )
  const posts: ChannelPost[] = wanted.filter((post) => newIds.has(post.id))
  const nothing: ShopReading = {
    ok: true,
    channel: page.channel,
    older: page.older,
    newest: Math.max(0, ...page.posts.map((post) => post.id)),
    known: wanted.length - posts.length,
    drafts: [],
    left: { sold: 0, several: 0, other: 0 },
  }

  if (posts.length === 0) {
    return nothing
  }

  const isAllowed = await ctx.runMutation(
    internal.system.productImport.takeAllowance,
    { organizationId, photos: posts.length }
  )

  if (!isAllowed) {
    return { ok: false, problem: "limit" }
  }

  const [language, plugin, names] = await Promise.all([
    ctx.runQuery(internal.system.productImport.getShopLanguage, {
      organizationId,
    }),
    ctx.runQuery(internal.system.plugins.getByOrganizationIdAndService, {
      organizationId,
      service: "openai_realtime",
    }) as Promise<{ secretValue?: string } | null>,
    ctx.runQuery(internal.system.telegramChannel.listShopNames, {
      organizationId,
    }),
  ])

  try {
    const { drafts, left } = await readChannelProducts({
      posts,
      language,
      model: getOpenAIChatModelFromSecretValue(plugin?.secretValue, NAME_MODEL),
    })
    const inShop = new Map<string, number>(
      names.map((product) => [product.name, product.price])
    )
    // Two pairs of shoes may both be called "Ayollar tuflisi": it is the one in
    // the shop when the name belongs to one thing, or the price is the same.
    const fresh = drafts.filter((draft) => {
      const price = inShop.get(normalizeWords(draft.name))

      return price === undefined || !(draft.isExact || draft.price === price)
    })

    return {
      ...nothing,
      known: nothing.known + drafts.length - fresh.length,
      drafts: fresh,
      left,
    }
  } catch (error) {
    console.error("Channel posts could not be read", error)
    return { ok: false, problem: "model" }
  }
}

export const findProducts = internalAction({
  args: {
    organizationId: v.string(),
    channel: v.string(),
    before: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<ShopReading> =>
    await readForShop(ctx, args),
})

/* ── new posts by themselves ────────────────────────────────────────────── */

/** Every quarter of an hour: whoever is due, and only who switched it on. */
export const startDueReads = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now()
    const due = await ctx.db
      .query("channelSettings")
      .withIndex("by_next_read_at", (q) =>
        q.gt("nextReadAt", 0).lte("nextReadAt", now)
      )
      .take(50)

    for (const row of due) {
      await ctx.db.patch(row._id, { nextReadAt: now + READ_EVERY_MS })

      const waiting = await ctx.db
        .query("channelDrafts")
        .withIndex("by_status", (q) =>
          q.eq("organizationId", row.organizationId).eq("status", "waiting")
        )
        .take(MAX_WAITING)

      if (waiting.length >= MAX_WAITING) {
        continue
      }

      await ctx.scheduler.runAfter(
        0,
        internal.system.telegramChannel.readNewPosts,
        { organizationId: row.organizationId }
      )
    }

    return due.length
  },
})

export const getSettings = internalQuery({
  args: { organizationId: v.string() },
  handler: async (ctx, args) =>
    await ctx.db
      .query("channelSettings")
      .withIndex("by_organization_id", (q) =>
        q.eq("organizationId", args.organizationId)
      )
      .unique(),
})

export const readNewPosts = internalAction({
  args: { organizationId: v.string() },
  handler: async (ctx, args): Promise<void> => {
    const settings = await ctx.runQuery(
      internal.system.telegramChannel.getSettings,
      args
    )

    if (!settings?.nextReadAt) {
      return
    }

    const reading = await readForShop(ctx, {
      ...args,
      channel: settings.channel,
      after: settings.lastPostId,
      isFresh: true,
    })

    await ctx.runMutation(internal.system.telegramChannel.saveNewDrafts, {
      ...args,
      channel: settings.channel,
      ...(reading.ok
        ? {
            drafts: reading.drafts.map(
              ({ postId, photos: _photos, at: _at, ...draft }) => ({
                postId,
                draft,
              })
            ),
            newest: reading.newest,
          }
        : { drafts: [], problem: reading.problem }),
    })
  },
})

export const saveNewDrafts = internalMutation({
  args: {
    organizationId: v.string(),
    channel: v.string(),
    drafts: v.array(
      v.object({ postId: v.number(), draft: channelDraftValidator })
    ),
    newest: v.optional(v.number()),
    problem: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { organizationId } = args
    const settings = await ctx.db
      .query("channelSettings")
      .withIndex("by_organization_id", (q) =>
        q.eq("organizationId", organizationId)
      )
      .unique()

    // Switched off, or to another channel, while it was being read.
    if (!settings?.nextReadAt || settings.channel !== args.channel) {
      return
    }

    const channel = args.channel.toLowerCase()
    const waiting = await ctx.db
      .query("channelDrafts")
      .withIndex("by_status", (q) =>
        q.eq("organizationId", organizationId).eq("status", "waiting")
      )
      .take(MAX_WAITING)
    let room = MAX_WAITING - waiting.length
    let lastPostId = settings.lastPostId ?? 0
    let hasRoom = true

    for (const { postId, draft } of args.drafts.sort(
      (a, b) => a.postId - b.postId
    )) {
      const seen = await ctx.db
        .query("channelDrafts")
        .withIndex("by_post", (q) =>
          q
            .eq("organizationId", organizationId)
            .eq("channel", channel)
            .eq("postId", postId)
        )
        .first()

      if (!seen && room <= 0) {
        // The rest are read again once the owner has dealt with these.
        hasRoom = false
        break
      }

      lastPostId = Math.max(lastPostId, postId)

      if (!seen) {
        room -= 1
        await ctx.db.insert("channelDrafts", {
          organizationId,
          channel,
          postId,
          status: "waiting",
          draft,
          createdAt: Date.now(),
        })
      }
    }

    await ctx.db.patch(settings._id, {
      lastPostId: hasRoom ? Math.max(lastPostId, args.newest ?? 0) : lastPostId,
      readProblem: args.problem,
    })
  },
})
