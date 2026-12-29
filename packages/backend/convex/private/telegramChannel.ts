import { ConvexError, v } from "convex/values"
import { internal } from "../_generated/api"
import type { Doc } from "../_generated/dataModel"
import {
  action,
  internalMutation,
  internalQuery,
  mutation,
  query,
  type ActionCtx,
  type MutationCtx,
} from "../_generated/server"
import type { ChannelDraft } from "../lib/channelProducts"
import { MAX_POST_WORDS, isOrderable, postParts } from "../lib/channelPost"
import { requireOrganizationIdentity } from "../lib/organizationIdentity"
import type { OrderUpdateLanguage } from "../lib/orderUpdates"
import { enforceRateLimit } from "../lib/rateLimits"
import { getTelegramIntegration } from "../lib/shopCheckoutStore"
import { listProducts } from "../lib/shopStore"
import { channelLanguageValidator } from "../lib/tables/telegramChannel"
import {
  channelNameFrom,
  fetchChannelPhoto,
  isTelegramPhoto,
  type ChannelPage,
  type ChannelProblem,
} from "../lib/telegramChannel"
import {
  getChannelSettings,
  nextDailyTime,
  nextForDaily,
  orderPlaceOf,
  schedulePost,
} from "../system/channelPosts"
import type { ShopReading } from "../system/telegramChannel"
import { callTelegram } from "../system/telegram"

/** The page "Telegram channel": the owner's side of reading and posting. */

const POSTS_SHOWN = 20
const MAX_SERIES = 10
const MAX_AHEAD_MS = 60 * 24 * 60 * 60 * 1000
const HOUR_MS = 60 * 60 * 1000
/** A post nobody has heard back about for this long. */
const LOST_MS = 2 * 60 * 1000

const invalid = (message: string) =>
  new ConvexError({ code: "INVALID_INPUT", message })

const requireSettings = async (ctx: MutationCtx, organizationId: string) => {
  const settings = await getChannelSettings(ctx, organizationId)

  if (!settings) {
    throw invalid("Write your channel's name first.")
  }

  return settings
}

/* ── the channel ────────────────────────────────────────────────────────── */

export const get = query({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const [settings, integration, place, products] = await Promise.all([
      getChannelSettings(ctx, orgId),
      getTelegramIntegration(ctx, orgId),
      orderPlaceOf(ctx, orgId),
      listProducts(ctx, orgId),
    ])
    const waiting = settings
      ? await ctx.db
          .query("channelDrafts")
          .withIndex("by_status", (q) =>
            q.eq("organizationId", orgId).eq("status", "waiting")
          )
          .take(100)
      : []
    const next =
      settings?.nextDailyAt && settings.bot
        ? await nextForDaily(ctx, orgId)
        : null

    return {
      channel: settings
        ? {
            name: settings.channel,
            title: settings.title ?? null,
            language: settings.language,
            words: settings.words ?? "",
            canPost:
              Boolean(settings.bot) &&
              Boolean(integration?.isEnabled) &&
              settings.bot?.id === integration?.botId,
            bringsPosts: settings.nextReadAt !== undefined,
            readProblem: settings.readProblem ?? null,
            daily: settings.nextDailyAt
              ? {
                  hour: settings.dailyHour ?? 18,
                  nextAt: settings.nextDailyAt,
                  nextProduct: next?.name ?? null,
                }
              : null,
          }
        : null,
      bot: integration?.isEnabled ? (integration.botUsername ?? "") : null,
      place: place.kind,
      hasProducts: products.length > 0,
      waiting: waiting.length,
    }
  },
})

type Saved =
  | { ok: true; name: string; title: string }
  | { ok: false; problem: ChannelProblem }

/** Kept only once Telegram has shown its posts. */
export const saveChannel = action({
  args: { channel: v.string() },
  handler: async (ctx, args): Promise<Saved> => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    await enforceRateLimit(ctx, "channelReadByOrg", { key: orgId })

    const page: ChannelPage = await ctx.runAction(
      internal.system.telegramChannel.readPage,
      { channel: args.channel.slice(0, 200) }
    )

    // Posting works without the web page, and an empty channel is still theirs.
    if (!page.ok && page.problem !== "no_preview" && page.problem !== "empty") {
      return page
    }

    const typed = channelNameFrom(args.channel)
    const name = page.ok
      ? page.channel.name
      : "name" in typed
        ? typed.name
        : ""
    const title = page.ok ? page.channel.title : name

    await ctx.runMutation(internal.private.telegramChannel.storeChannel, {
      organizationId: orgId,
      channel: name,
      title,
      language: await ctx.runQuery(
        internal.system.productImport.getShopLanguage,
        { organizationId: orgId }
      ),
    })
    await checkBot(ctx, orgId)

    return { ok: true, name, title }
  },
})

export const storeChannel = internalMutation({
  args: {
    organizationId: v.string(),
    channel: v.string(),
    title: v.string(),
    language: channelLanguageValidator,
  },
  handler: async (ctx, { organizationId, channel, title, language }) => {
    const known = await getChannelSettings(ctx, organizationId)
    const updatedAt = Date.now()

    if (!known) {
      await ctx.db.insert("channelSettings", {
        organizationId,
        channel,
        title,
        language,
        updatedAt,
      })
    } else if (known.channel.toLowerCase() === channel.toLowerCase()) {
      await ctx.db.patch(known._id, { channel, title, updatedAt })
    } else {
      // Another channel: nothing that ran by itself goes on there unasked.
      await ctx.db.patch(known._id, {
        channel,
        title,
        bot: undefined,
        nextReadAt: undefined,
        lastPostId: undefined,
        readProblem: undefined,
        dailyHour: undefined,
        nextDailyAt: undefined,
        updatedAt,
      })
    }
  },
})

type BotCheck = "ok" | "no_bot" | "no_channel" | "not_admin" | "unreachable"

/** Asks Telegram whether the shop's bot may post to the channel. */
const checkBot = async (
  ctx: ActionCtx,
  organizationId: string
): Promise<BotCheck> => {
  const { settings, integration } = await ctx.runQuery(
    internal.private.telegramChannel.getForCheck,
    { organizationId }
  )

  if (!settings) return "no_channel"
  if (!integration) return "no_bot"

  const answer = await callTelegram<{
    status?: string
    can_post_messages?: boolean
  }>(integration.botToken, "getChatMember", {
    chat_id: `@${settings.channel}`,
    user_id: integration.botId,
  })
  const canPost =
    answer.ok &&
    (answer.result.status === "creator" ||
      (answer.result.status === "administrator" &&
        answer.result.can_post_messages === true))

  if (!answer.ok && /could not be reached/i.test(answer.description)) {
    return "unreachable"
  }

  const chat = canPost
    ? await callTelegram<{ id?: number; type?: string }>(
        integration.botToken,
        "getChat",
        { chat_id: `@${settings.channel}` }
      )
    : null
  const chatId = chat?.ok && chat.result.type === "channel" && chat.result.id

  await ctx.runMutation(internal.private.telegramChannel.storeBot, {
    organizationId,
    channel: settings.channel,
    bot: chatId ? { id: integration.botId, chatId: String(chatId) } : null,
  })

  return chatId ? "ok" : "not_admin"
}

export const getForCheck = internalQuery({
  args: { organizationId: v.string() },
  handler: async (ctx, args) => {
    const [settings, integration] = await Promise.all([
      getChannelSettings(ctx, args.organizationId),
      getTelegramIntegration(ctx, args.organizationId),
    ])

    return {
      settings,
      integration: integration?.isEnabled ? integration : null,
    }
  },
})

export const storeBot = internalMutation({
  args: {
    organizationId: v.string(),
    channel: v.string(),
    bot: v.union(v.null(), v.object({ id: v.number(), chatId: v.string() })),
  },
  handler: async (ctx, args) => {
    const settings = await getChannelSettings(ctx, args.organizationId)

    if (settings?.channel === args.channel) {
      await ctx.db.patch(settings._id, { bot: args.bot ?? undefined })
    }
  },
})

export const checkPosting = action({
  args: {},
  handler: async (ctx): Promise<BotCheck> => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    await enforceRateLimit(ctx, "channelReadByOrg", { key: orgId })

    return await checkBot(ctx, orgId)
  },
})

/* ── products out of the channel ────────────────────────────────────────── */

/** One page of posts as product drafts. Nothing is saved. */
export const readProducts = action({
  args: { channel: v.string(), before: v.optional(v.number()) },
  handler: async (ctx, args): Promise<ShopReading> => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    await enforceRateLimit(ctx, "channelReadByOrg", { key: orgId })

    return await ctx.runAction(internal.system.telegramChannel.findProducts, {
      organizationId: orgId,
      channel: args.channel.slice(0, 200),
      before: args.before,
    })
  },
})

/** For the browser, which may not read a picture from Telegram's servers. */
export const getPhoto = action({
  args: { url: v.string() },
  handler: async (
    ctx,
    args
  ): Promise<{ data: ArrayBuffer; type: string } | null> => {
    const { orgId } = await requireOrganizationIdentity(ctx)

    if (!isTelegramPhoto(args.url)) {
      throw invalid("Telegram didn't give us that photo.")
    }

    await enforceRateLimit(ctx, "channelPhotoByOrg", { key: orgId })
    const photo = await fetchChannelPhoto(args.url)

    return photo
      ? { data: await photo.arrayBuffer(), type: photo.type }
      : null
  },
})

/** What was found while nobody was looking, with addresses that still work. */
export const readWaiting = action({
  args: {},
  handler: async (ctx): Promise<ChannelDraft[]> => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    await enforceRateLimit(ctx, "channelReadByOrg", { key: orgId })
    const waiting: Doc<"channelDrafts">[] = await ctx.runQuery(
      internal.private.telegramChannel.listWaiting,
      { organizationId: orgId }
    )
    const found = new Map<string, ChannelDraft>()
    let pages = 0

    // Newest first: a page read for one post holds the twenty before it too.
    for (const row of waiting) {
      if (found.has(`${row.channel}/${row.postId}`) || !row.draft) {
        continue
      }

      const page: ChannelPage | null =
        pages < 6
          ? await ctx.runAction(internal.system.telegramChannel.readPage, {
              channel: row.channel,
              before: row.postId + 1,
            })
          : null
      pages += 1

      for (const other of waiting) {
        const post =
          page?.ok && other.channel === row.channel
            ? page.posts.find((item) => item.id === other.postId)
            : undefined

        if (other.draft && (post || other === row)) {
          found.set(`${other.channel}/${other.postId}`, {
            ...other.draft,
            postId: other.postId,
            at: post?.at ?? other.createdAt,
            photos: (post?.photos.length
              ? post.photos
              : (post?.stills ?? [])
            ).slice(0, 4),
          })
        }
      }
    }

    return Array.from(found.values()).sort((a, b) => b.postId - a.postId)
  },
})

export const listWaiting = internalQuery({
  args: { organizationId: v.string() },
  handler: async (ctx, args) =>
    await ctx.db
      .query("channelDrafts")
      .withIndex("by_status", (q) =>
        q.eq("organizationId", args.organizationId).eq("status", "waiting")
      )
      .order("desc")
      .take(50),
})

/** Posts the owner has dealt with; they are not offered again. */
export const settlePosts = mutation({
  args: {
    channel: v.string(),
    added: v.array(v.number()),
    skipped: v.array(v.number()),
  },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const channel = args.channel.toLowerCase().slice(0, 40)

    for (const [status, ids] of [
      ["added", args.added],
      ["skipped", args.skipped],
    ] as const) {
      for (const postId of ids.slice(0, 100)) {
        const known = await ctx.db
          .query("channelDrafts")
          .withIndex("by_post", (q) =>
            q
              .eq("organizationId", orgId)
              .eq("channel", channel)
              .eq("postId", postId)
          )
          .first()

        if (known) {
          await ctx.db.patch(known._id, { status, draft: undefined })
        } else {
          await ctx.db.insert("channelDrafts", {
            organizationId: orgId,
            channel,
            postId,
            status,
            createdAt: Date.now(),
          })
        }
      }
    }
  },
})

/** From now on, not from the beginning: the older posts are read by hand. */
export const setBringsPosts = action({
  args: { isOn: v.boolean() },
  handler: async (
    ctx,
    args
  ): Promise<{ ok: true } | { ok: false; problem: ChannelProblem }> => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    let newest: number | undefined

    if (args.isOn) {
      await enforceRateLimit(ctx, "channelReadByOrg", { key: orgId })
      const settings: Doc<"channelSettings"> | null = await ctx.runQuery(
        internal.system.telegramChannel.getSettings,
        { organizationId: orgId }
      )
      const page: ChannelPage = settings
        ? await ctx.runAction(internal.system.telegramChannel.readPage, {
            channel: settings.channel,
            isFresh: true,
          })
        : { ok: false, problem: "bad_name" }

      if (!page.ok && page.problem !== "empty") {
        return page
      }

      newest = page.ok ? Math.max(0, ...page.posts.map((post) => post.id)) : 0
    }

    await ctx.runMutation(internal.private.telegramChannel.storeBringsPosts, {
      organizationId: orgId,
      newest,
    })

    return { ok: true }
  },
})

export const storeBringsPosts = internalMutation({
  args: { organizationId: v.string(), newest: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const settings = await requireSettings(ctx, args.organizationId)

    await ctx.db.patch(
      settings._id,
      args.newest === undefined
        ? { nextReadAt: undefined, readProblem: undefined }
        : {
            nextReadAt: Date.now() + 6 * HOUR_MS,
            lastPostId: args.newest,
            readProblem: undefined,
          }
    )
  },
})

/* ── products into the channel ──────────────────────────────────────────── */

export const setPostStyle = mutation({
  args: { language: channelLanguageValidator, words: v.string() },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const settings = await requireSettings(ctx, orgId)

    await ctx.db.patch(settings._id, {
      language: args.language,
      words: args.words.trim().slice(0, MAX_POST_WORDS) || undefined,
      updatedAt: Date.now(),
    })
  },
})

export const setDaily = mutation({
  args: { isOn: v.boolean(), hour: v.number() },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const settings = await requireSettings(ctx, orgId)

    if (!Number.isInteger(args.hour) || args.hour < 0 || args.hour > 23) {
      throw invalid("Choose an hour.")
    }

    if (args.isOn && !settings.bot) {
      throw invalid("Let your bot post to the channel first.")
    }

    await ctx.db.patch(settings._id, {
      dailyHour: args.hour,
      nextDailyAt: args.isOn ? nextDailyTime(args.hour) : undefined,
      updatedAt: Date.now(),
    })
  },
})

export const schedule = mutation({
  args: {
    productIds: v.array(v.id("products")),
    words: v.string(),
    language: channelLanguageValidator,
    /** Unset: now. */
    sendAt: v.optional(v.number()),
    /** How far apart the products of a series go out. */
    every: v.union(v.literal("hour"), v.literal("day")),
  },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const settings = await requireSettings(ctx, orgId)
    const integration = await getTelegramIntegration(ctx, orgId)
    const ids = Array.from(new Set(args.productIds))
    const now = Date.now()

    if (!settings.bot || settings.bot.id !== integration?.botId) {
      throw invalid("Let your bot post to the channel first.")
    }

    if (ids.length === 0 || ids.length > MAX_SERIES) {
      throw invalid("Choose 1 to 10 products.")
    }

    // A minute ago is still "now" for somebody who thought about the time.
    if (
      args.sendAt !== undefined &&
      !(args.sendAt > now - 5 * 60_000 && args.sendAt < now + MAX_AHEAD_MS)
    ) {
      throw invalid("Choose a time from now up to two months ahead.")
    }

    if (args.words.length > MAX_POST_WORDS) {
      throw invalid("Make your own line shorter.")
    }

    await enforceRateLimit(ctx, "channelPostByOrg", {
      key: orgId,
      count: ids.length,
      message: "That's a lot of posts for one day. Go on tomorrow.",
    })

    const start = Math.max(now, args.sendAt ?? now)
    const step = args.every === "hour" ? HOUR_MS : 24 * HOUR_MS

    for (const [index, id] of ids.entries()) {
      const product = await ctx.db.get(id)

      if (product?.organizationId !== orgId) {
        throw invalid("Product not found")
      }

      if (!isOrderable(product)) {
        throw invalid("One of these is sold out or off sale. Take it out.")
      }

      const latest = await ctx.db
        .query("channelPosts")
        .withIndex("by_product_id", (q) => q.eq("productId", id))
        .order("desc")
        .filter((q) => q.gt(q.field("createdAt"), now - 60_000))
        .first()

      // A second tap of the same button, not a second post.
      if (latest && latest.status !== "failed") {
        continue
      }

      await schedulePost(ctx, {
        settings: { ...settings, language: args.language },
        product,
        words: args.words,
        sendAt: start + index * step,
      })
    }

    // The same line is ready under the next one.
    await ctx.db.patch(settings._id, {
      language: args.language,
      words: args.words.trim() || undefined,
      updatedAt: now,
    })
  },
})

export const cancel = mutation({
  args: { postId: v.id("channelPosts") },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const post = await ctx.db.get(args.postId)

    if (post?.organizationId !== orgId || post.status !== "waiting") {
      throw invalid("It has already gone out.")
    }

    await ctx.db.delete(post._id)
  },
})

/** The choice of products, with the post each would make. */
export const listForPosting = query({
  args: { language: v.optional(channelLanguageValidator) },
  handler: async (ctx, args) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const settings = await getChannelSettings(ctx, orgId)
    const language: OrderUpdateLanguage =
      args.language ?? settings?.language ?? "uz"
    const products = (await listProducts(ctx, orgId))
      .filter(isOrderable)
      .sort((left, right) => right.createdAt - left.createdAt)

    return await Promise.all(
      products.map(async (product) => ({
        id: product._id,
        name: product.name,
        price: product.price,
        imageUrl: product.imageStorageId
          ? await ctx.storage.getUrl(product.imageStorageId)
          : null,
        parts: postParts(product, { name: product.name, language }),
      }))
    )
  },
})

const POST_STATES = ["waiting", "sending", "sent", "failed", "gone"] as const

export const listPosts = query({
  args: {},
  handler: async (ctx) => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const posts = await ctx.db
      .query("channelPosts")
      .withIndex("by_organization_id_and_send_at", (q) =>
        q.eq("organizationId", orgId)
      )
      .order("desc")
      .take(POSTS_SHOWN)
    const now = Date.now()

    return await Promise.all(
      posts.map(async (post) => {
        const [product, links] = await Promise.all([
          ctx.db.get(post.productId),
          post.status === "sent" || post.status === "gone"
            ? ctx.db
                .query("channelPostOrders")
                .withIndex("by_post_id", (q) => q.eq("postId", post._id))
                .take(200)
            : [],
        ])
        const orders = (
          await Promise.all(links.map((link) => ctx.db.get(link.orderId)))
        ).filter((order) => order && order.status !== "cancelled")
        const status: (typeof POST_STATES)[number] | "lost" =
          post.status === "sending" && post.sendAt < now - LOST_MS
            ? "lost"
            : post.status

        return {
          id: post._id,
          name: post.productName,
          imageUrl: product?.imageStorageId
            ? await ctx.storage.getUrl(product.imageStorageId)
            : null,
          status,
          isDaily: post.isDaily ?? false,
          sendAt: post.sendAt,
          problem: post.problem ?? null,
          url: post.messageId
            ? `https://t.me/${post.channel}/${post.messageId}`
            : null,
          orders: orders.length,
          total: orders.reduce((sum, order) => sum + (order?.total ?? 0), 0),
        }
      })
    )
  },
})
