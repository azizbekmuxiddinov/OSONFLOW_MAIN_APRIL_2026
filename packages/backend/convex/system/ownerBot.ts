import { ConvexError, v } from "convex/values"
import { internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import {
  internalAction,
  internalMutation,
  internalQuery,
  type ActionCtx,
  type QueryCtx,
} from "../_generated/server"
import { dayOf } from "../lib/bookingTimes"
import { readMembership } from "../lib/ownerBotAccess"
import {
  UNDO_MS,
  canUndo,
  describeState,
  draftCard,
  hasCountedStock,
  orderCard,
  productCard,
  productList,
  soldOutOptions,
  type Card,
} from "../lib/ownerBotCards"
import { ownerCopy, type OwnerCopy } from "../lib/ownerBotCopy"
import {
  findChatLink,
  findManagerLink,
  getChatRow,
  getLastMove,
  listChatShops,
  patchChatRow,
  shopNameIn,
  type ChatShop,
  type TeamLink,
} from "../lib/ownerBotStore"
import {
  MAX_READ_BYTES,
  PHOTOS_PER_CALL,
  readPrice,
  type ProductDraft,
} from "../lib/productPhotos"
import { normalPriceOf, priceNow } from "../lib/sale"
import {
  MAX_PRODUCTS,
  groupDigits,
  normalizeWords,
  searchProducts,
} from "../lib/shop"
import { listProducts } from "../lib/shopStore"
import { ownerBotQuestionValidator } from "../lib/tables/ownerBot"
import {
  callTeamBot,
  downloadTeamPhoto,
  editTeamMessage,
  escapeTelegramHtml,
  getTeamBotToken,
  sendTeamMessage,
  teamCopy,
  truncateText,
  type TeamLanguage,
} from "../lib/teamTelegram"
import { setOrderStatusForOrganization } from "../private/orders"
import { readPhotosForOrganization } from "../private/productImport"
import {
  createProductForOrganization,
  setProductActive,
  updateProductForOrganization,
} from "../private/products"
import { buildDailySummary } from "./earnings"

/**
 * Running the shop from the team bot: orders, products and the day so far.
 *
 * A chat is only ever an address. What it may touch is decided in the database
 * each time: the thing a button names is looked up, and the chat has to be
 * linked, with permission, to the shop that thing belongs to.
 */

const ORDERS_PER_PAGE = 10
const PRODUCTS_SHOWN = 8
const COUNTED_ORDERS = 100
/** An album's photos arrive one by one; this is how long to wait for the next. */
const ALBUM_PAUSE_MS = 2_500
/** After this a number typed is no longer taken as the answer to a question. */
const QUESTION_MS = 30 * 60 * 1000
const FORGET_UPDATES_MS = 2 * 24 * 60 * 60 * 1000
const FORGET_DRAFTS_MS = 7 * 24 * 60 * 60 * 1000
const MAX_STOCK = 1_000_000
/** Large enough for a shop page, small enough to be read cheaply. */
const PHOTO_SIDE = 1280

type Question = NonNullable<Doc<"ownerBotChats">["question"]>

const bot = internal.system.ownerBot

/* ── who is asking ──────────────────────────────────────────────────────── */

/** False when Telegram already sent this update once. */
export const claimUpdate = internalMutation({
  args: { updateId: v.number() },
  handler: async (ctx, args) => {
    const seen = await ctx.db
      .query("ownerBotUpdates")
      .withIndex("by_update_id", (q) => q.eq("updateId", args.updateId))
      .first()

    if (seen) {
      return false
    }

    const old = await ctx.db
      .query("ownerBotUpdates")
      .withIndex("by_creation_time", (q) =>
        q.lt("_creationTime", Date.now() - FORGET_UPDATES_MS)
      )
      .take(5)

    for (const row of old) {
      await ctx.db.delete(row._id)
    }

    await ctx.db.insert("ownerBotUpdates", { updateId: args.updateId })

    return true
  },
})

type ChatState = { shops: ChatShop[]; chat: Doc<"ownerBotChats"> | null }

export const getChat = internalQuery({
  args: { chatId: v.string() },
  handler: async (ctx, args): Promise<ChatState> => ({
    shops: await listChatShops(ctx, args.chatId),
    chat: await getChatRow(ctx, args.chatId),
  }),
})

export const saveAccess = internalMutation({
  args: {
    linkId: v.id("teamTelegramLinks"),
    canManageShop: v.boolean(),
    shopName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const link = await ctx.db.get(args.linkId)

    // An answer somebody gave on the page meanwhile is not overwritten.
    if (link && link.canManageShop === undefined) {
      await ctx.db.patch(link._id, {
        canManageShop: args.canManageShop,
        ...(args.shopName ? { shopName: args.shopName } : {}),
      })
    }
  },
})

export const setAccess = internalMutation({
  args: {
    organizationId: v.string(),
    linkId: v.id("teamTelegramLinks"),
    canManageShop: v.boolean(),
  },
  handler: async (ctx, args) => {
    const link = await ctx.db.get(args.linkId)

    if (link?.organizationId !== args.organizationId) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "This person is no longer connected.",
      })
    }

    await ctx.db.patch(link._id, {
      canManageShop: args.canManageShop,
      updatedAt: Date.now(),
    })
    await ctx.scheduler.runAfter(0, bot.refreshMenu, { chatId: link.chatId })
  },
})

export const listLinksWithoutAccess = internalQuery({
  args: { organizationId: v.string() },
  handler: async (ctx, args) =>
    (
      await ctx.db
        .query("teamTelegramLinks")
        .withIndex("by_organization_id", (q) =>
          q.eq("organizationId", args.organizationId)
        )
        .take(50)
    ).filter((link) => link.canManageShop === undefined),
})

/** Someone who left the business stops getting its customers' messages. */
export const removeMember = internalMutation({
  args: { organizationId: v.string(), userId: v.string() },
  handler: async (ctx, args) => {
    const link = await ctx.db
      .query("teamTelegramLinks")
      .withIndex("by_organization_id_and_user_id", (q) =>
        q.eq("organizationId", args.organizationId).eq("userId", args.userId)
      )
      .unique()

    if (link) {
      await ctx.db.delete(link._id)
      await ctx.scheduler.runAfter(0, bot.refreshMenu, { chatId: link.chatId })
    }
  },
})

type Admission = "ok" | "removed" | "not_allowed" | "unsure"

/**
 * Whether this person still works there and may change things, asked anew for
 * every tap and message.
 */
export const admit = async (
  ctx: ActionCtx,
  link: TeamLink
): Promise<Admission> => {
  const { role, shopName } = await readMembership(
    link.organizationId,
    link.userId
  )

  if (role === "none") {
    await ctx.runMutation(bot.removeMember, {
      organizationId: link.organizationId,
      userId: link.userId,
    })
    return "removed"
  }

  if (role === "unknown") {
    return "unsure"
  }

  if (link.canManageShop === undefined && role !== "unchecked") {
    await ctx.runMutation(bot.saveAccess, {
      linkId: link._id,
      canManageShop: role === "admin",
      shopName,
    })
    return role === "admin" ? "ok" : "not_allowed"
  }

  return link.canManageShop ? "ok" : "not_allowed"
}

const refusal = (copy: OwnerCopy, admission: Exclude<Admission, "ok">) =>
  ({
    removed: copy.removed,
    not_allowed: copy.notAllowed,
    unsure: copy.unsure,
  })[admission]

/* ── the command menu ───────────────────────────────────────────────────── */

/** Telegram's own menu button, in the person's language. Sent only on change. */
export const refreshMenu = internalAction({
  args: { chatId: v.string() },
  handler: async (ctx, args): Promise<void> => {
    const token = getTeamBotToken()

    if (!token) {
      return
    }

    const { shops, chat }: ChatState = await ctx.runQuery(bot.getChat, args)
    const scope = { type: "chat", chat_id: args.chatId }

    if (shops.length === 0) {
      if (chat?.menu) {
        await callTeamBot(token, "deleteMyCommands", { scope })
        await ctx.runMutation(bot.saveMenu, { chatId: args.chatId })
      }
      return
    }

    const { menu } = ownerCopy(shops[0]!.link.language)
    const canManage = shops.some(({ link }) => link.canManageShop)
    const commands = [
      ...(canManage
        ? [
            { command: "orders", description: menu.orders },
            { command: "products", description: menu.products },
          ]
        : []),
      { command: "today", description: menu.today },
      ...(shops.length > 1
        ? [{ command: "shop", description: menu.shop }]
        : []),
      { command: "help", description: menu.help },
    ]
    const wanted = JSON.stringify(commands)

    if (chat?.menu === wanted) {
      return
    }

    const { ok } = await callTeamBot(token, "setMyCommands", {
      commands,
      scope,
    })

    if (ok) {
      await ctx.runMutation(bot.saveMenu, {
        chatId: args.chatId,
        menu: wanted,
      })
    }
  },
})

export const saveMenu = internalMutation({
  args: { chatId: v.string(), menu: v.optional(v.string()) },
  handler: async (ctx, args) =>
    await patchChatRow(ctx, args.chatId, { menu: args.menu }),
})

/* ── which shop ─────────────────────────────────────────────────────────── */

export const holdForShop = internalMutation({
  args: {
    chatId: v.string(),
    text: v.optional(v.string()),
    album: v.optional(v.string()),
  },
  handler: async (ctx, { chatId, text, album }) =>
    await patchChatRow(ctx, chatId, { held: { text, album } }),
})

/** Null when that shop is not one of this chat's. */
export const chooseShop = internalMutation({
  args: { chatId: v.string(), linkId: v.string() },
  handler: async (ctx, args) => {
    const linkId = ctx.db.normalizeId("teamTelegramLinks", args.linkId)
    const link = linkId ? await ctx.db.get(linkId) : null

    if (link?.chatId !== args.chatId) {
      return null
    }

    const held = (await getChatRow(ctx, args.chatId))?.held ?? null
    await patchChatRow(ctx, args.chatId, {
      organizationId: link.organizationId,
      question: undefined,
      held: undefined,
    })

    return { organizationId: link.organizationId, held }
  },
})

const sendShopChoice = async (
  token: string,
  chatId: string,
  shops: ChatShop[]
) => {
  const copy = ownerCopy(shops[0]!.link.language)

  await sendTeamMessage(token, {
    chatId,
    html: copy.chooseShop,
    buttons: shops.map(({ link, name }, index) => [
      {
        text: truncateText(name ?? copy.shopNumber(index + 1), 40),
        callback_data: `s:${link._id}`,
      },
    ]),
  })
}

/** The shop somebody works in now, or null when they first have to say which. */
const currentShop = ({ shops, chat }: ChatState) =>
  shops.length === 1
    ? shops[0]!
    : (shops.find(({ link }) => link.organizationId === chat?.organizationId) ??
      null)

/* ── orders ─────────────────────────────────────────────────────────────── */

const targetStatus = v.union(
  v.literal("sent"),
  v.literal("delivered"),
  v.literal("cancelled")
)

const MOVES_FROM: Record<
  "sent" | "delivered" | "cancelled",
  Doc<"orders">["status"][]
> = {
  sent: ["new"],
  delivered: ["new", "sent"],
  cancelled: ["new", "sent"],
}

/** The order a button names, if it belongs to a shop this chat is linked to. */
const findOrder = async (ctx: QueryCtx, chatId: string, id: string) => {
  const orderId = ctx.db.normalizeId("orders", id)
  const order = orderId ? await ctx.db.get(orderId) : null
  const link = order
    ? await findChatLink(ctx, chatId, order.organizationId)
    : null

  return order && link ? { order, link } : null
}

export const getOrder = internalQuery({
  args: { chatId: v.string(), orderId: v.string() },
  handler: async (ctx, args) => {
    const found = await findOrder(ctx, args.chatId, args.orderId)

    return found
      ? {
          ...found,
          move: await getLastMove(ctx, found.order._id),
          shops: await listChatShops(ctx, args.chatId),
        }
      : null
  },
})

export const moveOrder = internalMutation({
  args: {
    chatId: v.string(),
    messageId: v.number(),
    orderId: v.string(),
    to: targetStatus,
  },
  handler: async (
    ctx,
    args
  ): Promise<"done" | "already" | "changed" | "refused"> => {
    const order = (await findOrder(ctx, args.chatId, args.orderId))?.order
    const link = order
      ? await findManagerLink(ctx, args.chatId, order.organizationId)
      : null

    if (!order || !link) {
      return "refused"
    }

    if (order.status === args.to) {
      return "already"
    }

    if (!MOVES_FROM[args.to].includes(order.status)) {
      return "changed"
    }

    await setOrderStatusForOrganization(ctx, order, args.to, UNDO_MS)

    const move = {
      organizationId: order.organizationId,
      orderId: order._id,
      from: order.status,
      to: args.to,
      userName: link.userName,
      at: Date.now(),
    }
    const previous = await getLastMove(ctx, order._id)

    if (previous) {
      await ctx.db.replace(previous._id, move)
    } else {
      await ctx.db.insert("ownerBotMoves", move)
    }

    await ctx.scheduler.runAfter(UNDO_MS, bot.closeUndo, {
      chatId: args.chatId,
      messageId: args.messageId,
      orderId: order._id,
      at: move.at,
    })

    return "done"
  },
})

export const undoOrder = internalMutation({
  args: { chatId: v.string(), orderId: v.string() },
  handler: async (
    ctx,
    args
  ): Promise<"done" | "nothing" | "late" | "refused"> => {
    const order = (await findOrder(ctx, args.chatId, args.orderId))?.order

    if (
      !order ||
      !(await findManagerLink(ctx, args.chatId, order.organizationId))
    ) {
      return "refused"
    }

    const move = await getLastMove(ctx, order._id)

    // Undone a moment ago: the second of two quick taps.
    if (!move) {
      return "nothing"
    }

    // Also when the customer or a teammate has moved it on since.
    if (!canUndo(order, move, Date.now())) {
      return "late"
    }

    await setOrderStatusForOrganization(ctx, order, move.from)
    await ctx.db.delete(move._id)

    return "done"
  },
})

export const listToSend = internalQuery({
  args: {
    chatId: v.string(),
    organizationId: v.string(),
    /** Go on after this one. */
    afterOrderId: v.optional(v.id("orders")),
  },
  handler: async (ctx, args) => {
    if (!(await findManagerLink(ctx, args.chatId, args.organizationId))) {
      return null
    }

    const after = args.afterOrderId ? await ctx.db.get(args.afterOrderId) : null
    const waiting = await ctx.db
      .query("orders")
      .withIndex("by_organization_id_and_status", (q) =>
        q
          .eq("organizationId", args.organizationId)
          .eq("status", "new")
          .gt("_creationTime", after?._creationTime ?? 0)
      )
      .take(COUNTED_ORDERS + ORDERS_PER_PAGE)

    return {
      orders: waiting.slice(0, ORDERS_PER_PAGE),
      left: Math.max(0, waiting.length - ORDERS_PER_PAGE),
      shops: await listChatShops(ctx, args.chatId),
    }
  },
})

const renderOrder = async (
  ctx: ActionCtx,
  token: string,
  target: { chatId: string; messageId: number; orderId: string },
  isAskingToCancel = false
) => {
  const found = await ctx.runQuery(bot.getOrder, {
    chatId: target.chatId,
    orderId: target.orderId,
  })

  if (!found) {
    return
  }

  const { order, link, move, shops } = found

  await editTeamMessage(token, {
    chatId: target.chatId,
    messageId: target.messageId,
    ...orderCard(order, {
      language: link.language,
      move,
      shopName: shopNameIn(
        shops,
        order.organizationId,
        ownerCopy(link.language).shopNumber
      ),
      canManage: link.canManageShop === true,
      isAskingToCancel,
      now: Date.now(),
    }),
  })
}

/** Takes the Undo button away once it no longer does anything. */
export const closeUndo = internalAction({
  args: {
    chatId: v.string(),
    messageId: v.number(),
    orderId: v.id("orders"),
    at: v.number(),
  },
  handler: async (ctx, args): Promise<void> => {
    const token = getTeamBotToken()
    const found = await ctx.runQuery(bot.getOrder, {
      chatId: args.chatId,
      orderId: args.orderId,
    })

    if (token && found?.move?.at === args.at) {
      await renderOrder(ctx, token, args)
    }
  },
})

const sendOrders = async (
  ctx: ActionCtx,
  token: string,
  chatId: string,
  link: TeamLink,
  afterOrderId?: Id<"orders">
) => {
  const copy = ownerCopy(link.language)
  const list = await ctx.runQuery(bot.listToSend, {
    chatId,
    organizationId: link.organizationId,
    afterOrderId,
  })

  if (!list) {
    return
  }

  const shopName = shopNameIn(list.shops, link.organizationId, copy.shopNumber)
  const title = (html: string) =>
    shopName ? `${escapeTelegramHtml(shopName)}\n${html}` : html

  if (list.orders.length === 0) {
    await sendTeamMessage(token, {
      chatId,
      html: title(afterOrderId ? copy.noMore : copy.nothingToSend),
    })
    return
  }

  const count = (orders: number) =>
    copy.toSend(Math.min(orders, COUNTED_ORDERS), orders > COUNTED_ORDERS)

  if (!afterOrderId) {
    await sendTeamMessage(token, {
      chatId,
      html: title(count(list.orders.length + list.left)),
    })
  }

  const rows = []

  for (const order of list.orders) {
    const messageId = await sendTeamMessage(token, {
      chatId,
      ...orderCard(order, {
        language: link.language,
        shopName,
        canManage: true,
        now: Date.now(),
      }),
    })

    if (messageId !== null) {
      rows.push({
        organizationId: order.organizationId,
        chatId,
        messageId,
        alertType: "order" as const,
        conversationId: order.conversationId,
      })
    }
  }

  // A reply to one of these reaches the customer, as with any alert.
  await ctx.runMutation(internal.system.teamAlerts.recordMessages, { rows })

  if (list.left > 0) {
    await sendTeamMessage(token, {
      chatId,
      html: title(count(list.left)),
      buttons: [
        [
          {
            text: copy.moreButton,
            callback_data: `o:m:${list.orders[list.orders.length - 1]!._id}`,
          },
        ],
      ],
    })
  }
}

/* ── questions the bot has asked ────────────────────────────────────────── */

/** Asks, and remembers what the next message will be the answer to. */
export const setQuestion = internalMutation({
  args: {
    chatId: v.string(),
    question: v.optional(ownerBotQuestionValidator),
  },
  handler: async (ctx, args) =>
    await patchChatRow(ctx, args.chatId, {
      question: args.question,
      askedAt: Date.now(),
    }),
})

/* ── products from a photo ──────────────────────────────────────────────── */

type TelegramPhoto = {
  file_id: string
  width: number
  height: number
  file_size?: number
}

/** Telegram sends every size it made; the best one that is still cheap to read. */
const choosePhoto = (sizes: TelegramPhoto[]) => {
  const bySize = [...sizes].sort((left, right) => right.width - left.width)

  return (
    bySize.find(
      (size) =>
        Math.max(size.width, size.height) <= PHOTO_SIDE &&
        (size.file_size ?? 0) <= MAX_READ_BYTES
    ) ?? bySize[bySize.length - 1]
  )
}

export const savePhoto = internalMutation({
  args: {
    chatId: v.string(),
    album: v.string(),
    messageId: v.number(),
    fileId: v.string(),
    caption: v.optional(v.string()),
    isAlbum: v.boolean(),
  },
  handler: async (ctx, { isAlbum, ...photo }) => {
    // Left behind by someone who was asked for the shop and never said.
    for (const old of await ctx.db
      .query("ownerBotPhotos")
      .withIndex("by_chat_id_and_album", (q) => q.eq("chatId", photo.chatId))
      .take(20)) {
      if (old._creationTime < Date.now() - FORGET_UPDATES_MS) {
        await ctx.db.delete(old._id)
      }
    }

    const photoId = await ctx.db.insert("ownerBotPhotos", photo)

    await ctx.scheduler.runAfter(isAlbum ? ALBUM_PAUSE_MS : 0, bot.readAlbum, {
      chatId: photo.chatId,
      album: photo.album,
      photoId,
    })
  },
})

/** Hands the photos over once. Null when more of the album has come since. */
export const takePhotos = internalMutation({
  args: {
    chatId: v.string(),
    album: v.string(),
    photoId: v.optional(v.id("ownerBotPhotos")),
  },
  handler: async (ctx, args) => {
    const photos = await ctx.db
      .query("ownerBotPhotos")
      .withIndex("by_chat_id_and_album", (q) =>
        q.eq("chatId", args.chatId).eq("album", args.album)
      )
      .take(20)

    if (
      photos.length === 0 ||
      (args.photoId && photos[photos.length - 1]!._id !== args.photoId)
    ) {
      return null
    }

    for (const photo of photos) {
      await ctx.db.delete(photo._id)
    }

    return photos.sort((left, right) => left.messageId - right.messageId)
  },
})

export const isLatestPhoto = internalQuery({
  args: {
    chatId: v.string(),
    album: v.string(),
    photoId: v.id("ownerBotPhotos"),
  },
  handler: async (ctx, args) => {
    const latest = await ctx.db
      .query("ownerBotPhotos")
      .withIndex("by_chat_id_and_album", (q) =>
        q.eq("chatId", args.chatId).eq("album", args.album)
      )
      .order("desc")
      .first()

    return latest?._id === args.photoId
  },
})

export const createDrafts = internalMutation({
  args: {
    chatId: v.string(),
    organizationId: v.string(),
    album: v.string(),
    drafts: v.array(
      v.object({
        fileId: v.string(),
        name: v.string(),
        description: v.optional(v.string()),
        price: v.optional(v.number()),
        priceText: v.optional(v.string()),
        sizes: v.array(v.string()),
      })
    ),
  },
  handler: async (ctx, args) => {
    if (!(await findManagerLink(ctx, args.chatId, args.organizationId))) {
      return []
    }

    const old = await ctx.db
      .query("ownerBotDrafts")
      .withIndex("by_chat_id", (q) =>
        q
          .eq("chatId", args.chatId)
          .lt("_creationTime", Date.now() - FORGET_DRAFTS_MS)
      )
      .take(20)

    for (const draft of old) {
      await ctx.db.delete(draft._id)
    }

    const drafts: Doc<"ownerBotDrafts">[] = []

    for (const draft of args.drafts) {
      const id = await ctx.db.insert("ownerBotDrafts", {
        ...draft,
        organizationId: args.organizationId,
        chatId: args.chatId,
        album: args.album,
        status: "open",
      })
      drafts.push((await ctx.db.get(id))!)
    }

    return drafts
  },
})

const findDraft = async (ctx: QueryCtx, chatId: string, id: string) => {
  const draftId = ctx.db.normalizeId("ownerBotDrafts", id)
  const draft = draftId ? await ctx.db.get(draftId) : null

  return draft?.chatId === chatId ? draft : null
}

export const getDraft = internalQuery({
  args: {
    chatId: v.string(),
    draftId: v.optional(v.string()),
    messageId: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const draft = args.draftId
      ? await findDraft(ctx, args.chatId, args.draftId)
      : await ctx.db
          .query("ownerBotDrafts")
          .withIndex("by_chat_id_and_message_id", (q) =>
            q.eq("chatId", args.chatId).eq("messageId", args.messageId)
          )
          .first()
    const link = draft
      ? await findChatLink(ctx, args.chatId, draft.organizationId)
      : null

    return draft && link
      ? { draft, link, shops: await listChatShops(ctx, args.chatId) }
      : null
  },
})

export const changeDraft = internalMutation({
  args: {
    chatId: v.string(),
    draftId: v.string(),
    name: v.optional(v.string()),
    price: v.optional(v.number()),
    messageId: v.optional(v.number()),
    isDropped: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const draft = await findDraft(ctx, args.chatId, args.draftId)

    if (
      draft?.status !== "open" ||
      !(await findManagerLink(ctx, args.chatId, draft.organizationId))
    ) {
      return null
    }

    await ctx.db.patch(draft._id, {
      ...(args.name ? { name: args.name } : {}),
      ...(args.price ? { price: args.price, priceText: undefined } : {}),
      ...(args.messageId ? { messageId: args.messageId } : {}),
      ...(args.isDropped ? { status: "dropped" as const } : {}),
    })

    const chat = await getChatRow(ctx, args.chatId)

    if (
      chat?.question &&
      "draftId" in chat.question &&
      chat.question.draftId === draft._id &&
      (args.name || args.price || args.isDropped)
    ) {
      await ctx.db.patch(chat._id, { question: undefined })
    }

    // The next product of the same album that still has no price.
    const next =
      args.price || args.isDropped
        ? await ctx.db
            .query("ownerBotDrafts")
            .withIndex("by_chat_id", (q) =>
              q
                .eq("chatId", args.chatId)
                .gt("_creationTime", draft._creationTime)
            )
            .take(PHOTOS_PER_CALL)
        : []

    return {
      nextWithoutPrice:
        next.find(
          (item) =>
            item.album === draft.album &&
            item.status === "open" &&
            item.price === undefined
        ) ?? null,
    }
  },
})

export const addDraft = internalMutation({
  args: {
    chatId: v.string(),
    draftId: v.string(),
    storageId: v.id("_storage"),
  },
  handler: async (
    ctx,
    args
  ): Promise<"added" | "closed" | "no_price" | "name_taken" | "full"> => {
    const draft = await findDraft(ctx, args.chatId, args.draftId)

    if (
      draft?.status !== "open" ||
      !(await findManagerLink(ctx, args.chatId, draft.organizationId))
    ) {
      return "closed"
    }

    if (draft.price === undefined) {
      return "no_price"
    }

    const products = await listProducts(ctx, draft.organizationId)

    if (products.length >= MAX_PRODUCTS) {
      return "full"
    }

    if (
      products.some(
        (product) => normalizeWords(product.name) === normalizeWords(draft.name)
      )
    ) {
      return "name_taken"
    }

    const productId = await createProductForOrganization(
      ctx,
      draft.organizationId,
      {
        name: draft.name,
        description: draft.description,
        price: draft.price,
        options: draft.sizes.map((name) => ({ name })),
        imageStorageId: args.storageId,
      }
    )
    await ctx.db.patch(draft._id, { status: "added", productId })

    return "added"
  },
})

const askAboutDraft = async (
  ctx: ActionCtx,
  token: string,
  draft: Doc<"ownerBotDrafts">,
  language: TeamLanguage,
  about: "price" | "name"
) => {
  const copy = ownerCopy(language)
  const name = escapeTelegramHtml(draft.name)

  await ctx.runMutation(bot.setQuestion, {
    chatId: draft.chatId,
    question: {
      kind: about === "price" ? "draft_price" : "draft_name",
      draftId: draft._id,
    },
  })
  await sendTeamMessage(token, {
    chatId: draft.chatId,
    html: about === "price" ? copy.askPrice(name) : copy.askName(name),
    forceReply: true,
    placeholder:
      about === "price" ? copy.priceExample : truncateText(draft.name, 60),
    // Two products of one album can look alike by name.
    replyToMessageId: draft.messageId,
  })
}

const sendDraft = async (
  ctx: ActionCtx,
  token: string,
  draft: Doc<"ownerBotDrafts">,
  language: TeamLanguage,
  shopName?: string
) => {
  const messageId = await sendTeamMessage(token, {
    chatId: draft.chatId,
    photo: draft.fileId,
    ...draftCard(draft, { language, shopName }),
  })

  if (messageId !== null) {
    await ctx.runMutation(bot.changeDraft, {
      chatId: draft.chatId,
      draftId: draft._id,
      messageId,
    })
  }

  return messageId ?? undefined
}

/** Reads one photo or one album and shows what was found, to be checked. */
export const readAlbum = internalAction({
  args: {
    chatId: v.string(),
    album: v.string(),
    photoId: v.optional(v.id("ownerBotPhotos")),
  },
  handler: async (ctx, args): Promise<void> => {
    const token = getTeamBotToken()
    const { chatId, album } = args

    if (
      !token ||
      (args.photoId &&
        !(await ctx.runQuery(bot.isLatestPhoto, {
          chatId,
          album,
          photoId: args.photoId,
        })))
    ) {
      return
    }

    const state: ChatState = await ctx.runQuery(bot.getChat, { chatId })

    if (state.shops.length === 0) {
      await ctx.runMutation(bot.takePhotos, { chatId, album })
      return
    }

    const shop = currentShop(state)

    if (!shop) {
      await ctx.runMutation(bot.holdForShop, { chatId, album })
      await sendShopChoice(token, chatId, state.shops)
      return
    }

    const { link } = shop
    const copy = ownerCopy(link.language)
    const say = (html: string) => sendTeamMessage(token, { chatId, html })
    const admission = await admit(ctx, link)
    const photos = await ctx.runMutation(bot.takePhotos, {
      chatId,
      album,
      photoId: args.photoId,
    })

    if (!photos) {
      return
    }

    if (admission !== "ok") {
      await say(refusal(copy, admission))
      return
    }

    await callTeamBot(token, "sendChatAction", {
      chat_id: chatId,
      action: "typing",
    })

    const opened = (
      await Promise.all(
        photos.slice(0, PHOTOS_PER_CALL).map(async (photo) => ({
          photo,
          data: await downloadTeamPhoto(token, photo.fileId, MAX_READ_BYTES),
        }))
      )
    ).flatMap(({ photo, data }) => (data ? [{ photo, data }] : []))

    if (opened.length === 0) {
      await say(copy.photoFailed)
      return
    }

    let products: ProductDraft[]

    try {
      products = await readPhotosForOrganization(
        ctx,
        link.organizationId,
        opened.map(({ photo, data }) => ({ data, caption: photo.caption }))
      )
    } catch (error) {
      const code =
        error instanceof ConvexError
          ? (error.data as { code?: string }).code
          : undefined

      await say(
        code === "RATE_LIMITED"
          ? copy.photoLimit
          : code === "INVALID_INPUT"
            ? copy.photoFailed
            : copy.failed
      )
      return
    }

    if (products.length === 0) {
      await say(copy.nothingOnPhoto)
      return
    }

    const drafts = await ctx.runMutation(bot.createDrafts, {
      chatId,
      organizationId: link.organizationId,
      album,
      drafts: products.map((product) => ({
        fileId: opened[product.photos[0]!]!.photo.fileId,
        name: product.name,
        description: product.description || undefined,
        price: product.price,
        priceText: product.priceText,
        sizes: product.sizes,
      })),
    })
    const shopName = shopNameIn(
      state.shops,
      link.organizationId,
      copy.shopNumber
    )

    for (const draft of drafts) {
      draft.messageId = await sendDraft(
        ctx,
        token,
        draft,
        link.language,
        shopName
      )
    }

    if (photos.length > PHOTOS_PER_CALL) {
      await say(copy.tooManyPhotos(PHOTOS_PER_CALL))
    }

    const unpriced = drafts.find((draft) => draft.price === undefined)

    if (unpriced) {
      await askAboutDraft(ctx, token, unpriced, link.language, "price")
    }
  },
})

/* ── products on the list ───────────────────────────────────────────────── */

const findProduct = async (ctx: QueryCtx, chatId: string, id: string) => {
  const productId = ctx.db.normalizeId("products", id)
  const product = productId ? await ctx.db.get(productId) : null
  const link = product
    ? await findChatLink(ctx, chatId, product.organizationId)
    : null

  return product && link ? { product: priceNow(product), link } : null
}

export const getProduct = internalQuery({
  args: { chatId: v.string(), productId: v.string() },
  handler: async (ctx, args) => {
    const found = await findProduct(ctx, args.chatId, args.productId)

    return found
      ? { ...found, shops: await listChatShops(ctx, args.chatId) }
      : null
  },
})

export const findProducts = internalQuery({
  args: { chatId: v.string(), organizationId: v.string(), word: v.string() },
  handler: async (ctx, args) => {
    if (!(await findManagerLink(ctx, args.chatId, args.organizationId))) {
      return []
    }

    const products = await listProducts(ctx, args.organizationId)

    return (
      args.word
        ? searchProducts(products, args.word)
        : products.sort((left, right) => right.createdAt - left.createdAt)
    )
      .slice(0, PRODUCTS_SHOWN)
      .map(({ _id, name, price }) => ({ _id, name, price }))
  },
})

export const changeProduct = internalMutation({
  args: {
    chatId: v.string(),
    productId: v.string(),
    change: v.union(
      v.object({ kind: v.literal("price") }),
      /** Null: in stock, not counted. */
      v.object({
        kind: v.literal("back"),
        stock: v.union(v.number(), v.null()),
      }),
      v.object({ kind: v.literal("sold_out") }),
      v.object({ kind: v.literal("active"), isActive: v.boolean() })
    ),
  },
  handler: async (ctx, args): Promise<"done" | "expired" | "refused"> => {
    const found = await findProduct(ctx, args.chatId, args.productId)

    if (
      !found ||
      !(await findManagerLink(ctx, args.chatId, found.product.organizationId))
    ) {
      return "refused"
    }

    const { product } = found
    const { change } = args

    if (change.kind === "active") {
      if (product.isActive !== change.isActive) {
        await setProductActive(ctx, product, change.isActive)
      }
      return "done"
    }

    const save = async (
      changes: Partial<Pick<Doc<"products">, "price" | "stock" | "options">>
    ) =>
      await updateProductForOrganization(ctx, product, {
        name: product.name,
        description: product.description,
        price: normalPriceOf(product),
        stock: product.stock,
        options: product.options,
        ...changes,
      })

    if (change.kind === "sold_out") {
      await save(
        product.options?.length
          ? { options: product.options.map(({ name }) => ({ name, stock: 0 })) }
          : { stock: 0 }
      )
      return "done"
    }

    const chat = await getChatRow(ctx, args.chatId)
    const question = chat?.question

    if (change.kind === "back") {
      const stock = change.stock ?? undefined

      if (question?.kind === "product_stock") {
        await ctx.db.patch(chat!._id, { question: undefined })
      }

      if (product.options?.length) {
        await save({
          options: product.options.map((option) =>
            option.stock === 0 ? { name: option.name, stock } : option
          ),
        })
      } else if (product.stock === 0) {
        await save({ stock })
      }
      return "done"
    }

    // The price that was shown back, for the price it was shown against.
    if (
      question?.kind !== "confirm_price" ||
      question.productId !== product._id ||
      question.from !== product.price ||
      product.regularPrice !== undefined
    ) {
      return "expired"
    }

    await ctx.db.patch(chat!._id, { question: undefined })
    await save({ price: question.price })

    return "done"
  },
})

const showProduct = async (
  ctx: ActionCtx,
  token: string,
  chatId: string,
  productId: string,
  options: { messageId?: number; question?: "sold_out" } = {}
) => {
  const found = await ctx.runQuery(bot.getProduct, { chatId, productId })

  if (!found) {
    return
  }

  const { product, link, shops } = found
  const card: Card = productCard(product, {
    language: link.language,
    shopName: shopNameIn(
      shops,
      product.organizationId,
      ownerCopy(link.language).shopNumber
    ),
    question: options.question,
  })

  if (options.messageId) {
    await editTeamMessage(token, {
      chatId,
      messageId: options.messageId,
      ...card,
    })
  } else {
    await sendTeamMessage(token, { chatId, ...card })
  }
}

/* ── commands ───────────────────────────────────────────────────────────── */

const COMMANDS = ["/orders", "/products", "/today", "/shop", "/help"] as const

const readCommand = (text: string) => {
  const [first = "", ...rest] = text.split(/\s+/)
  const name = first.toLowerCase().split("@")[0]
  const command = COMMANDS.find((item) => item === name)

  return command ? { command, word: rest.join(" ").slice(0, 100) } : null
}

/** False when the text is not one of these commands. */
export const runOwnerCommand = async (
  ctx: ActionCtx,
  token: string,
  chatId: string,
  text: string
): Promise<boolean> => {
  const asked = readCommand(text)

  if (!asked) {
    return false
  }

  const state: ChatState = await ctx.runQuery(bot.getChat, { chatId })

  if (state.shops.length === 0) {
    return false
  }

  const say = (html: string) => sendTeamMessage(token, { chatId, html })

  // Whatever was being asked, the person has moved on.
  if (state.chat?.question) {
    await ctx.runMutation(bot.setQuestion, { chatId })
  }

  if (asked.command === "/help") {
    await say(
      ownerCopy(state.shops[0]!.link.language).help(
        state.shops.some(({ link }) => link.canManageShop !== false),
        state.shops.length > 1
      )
    )
    return true
  }

  const shop = currentShop(state)

  if (asked.command === "/shop") {
    if (state.shops.length > 1) {
      await sendShopChoice(token, chatId, state.shops)
    } else {
      await say(ownerCopy(state.shops[0]!.link.language).oneShop)
    }
    return true
  }

  if (!shop) {
    await ctx.runMutation(bot.holdForShop, { chatId, text })
    await sendShopChoice(token, chatId, state.shops)
    return true
  }

  const { link } = shop
  const copy = ownerCopy(link.language)
  const shopName = shopNameIn(state.shops, link.organizationId, copy.shopNumber)
  const titled = (html: string) =>
    shopName ? `${escapeTelegramHtml(shopName)}\n${html}` : html
  const admission = await admit(ctx, link)

  if (asked.command === "/today") {
    // Anyone on the team may see the day; the evening summary says the same.
    if (admission === "removed" || admission === "unsure") {
      await say(refusal(copy, admission))
      return true
    }

    const summary = await ctx.runQuery(
      internal.system.earnings.getDailySummary,
      {
        organizationId: link.organizationId,
        today: dayOf(Date.now()),
        isAsked: true,
      }
    )

    if (!summary) {
      return true
    }

    const card = buildDailySummary(
      summary,
      teamCopy(link.language),
      link.language
    )

    await sendTeamMessage(token, {
      chatId,
      html: titled(card.html),
      buttons: card.buttons,
    })
    return true
  }

  if (admission !== "ok") {
    await say(refusal(copy, admission))
    return true
  }

  if (asked.command === "/orders") {
    await sendOrders(ctx, token, chatId, link)
    return true
  }

  const products = await ctx.runQuery(bot.findProducts, {
    chatId,
    organizationId: link.organizationId,
    word: asked.word,
  })

  if (products.length === 0) {
    await say(
      titled(
        asked.word
          ? copy.noneFound(escapeTelegramHtml(asked.word))
          : copy.noProducts
      )
    )
  } else if (asked.word && products.length === 1) {
    await showProduct(ctx, token, chatId, products[0]!._id)
  } else {
    await sendTeamMessage(token, {
      chatId,
      ...productList(products, {
        language: link.language,
        title: titled(
          asked.word
            ? copy.found(products.length)
            : `${copy.newest}\n${copy.findHint}`
        ),
      }),
    })
  }

  return true
}

/* ── messages that are not commands ─────────────────────────────────────── */

export type OwnerMessage = {
  message_id: number
  text?: string
  caption?: string
  photo?: TelegramPhoto[]
  document?: { mime_type?: string }
  media_group_id?: string
  reply_to_message?: { message_id: number }
}

/** False when the message is nothing to do with the shop. */
export const answerOwnerMessage = async (
  ctx: ActionCtx,
  token: string,
  chatId: string,
  message: OwnerMessage,
  language: TeamLanguage
): Promise<boolean> => {
  const photo = message.photo?.length ? choosePhoto(message.photo) : undefined

  if (photo) {
    await ctx.runMutation(bot.savePhoto, {
      chatId,
      album: message.media_group_id ?? `message-${message.message_id}`,
      messageId: message.message_id,
      fileId: photo.file_id,
      caption: message.caption?.trim().slice(0, 600) || undefined,
      isAlbum: Boolean(message.media_group_id),
    })
    return true
  }

  if (message.document?.mime_type?.startsWith("image/")) {
    await sendTeamMessage(token, {
      chatId,
      html: ownerCopy(language).sendAsPhoto,
    })
    return true
  }

  const text = message.text?.trim()

  // A command we do not know is not somebody's answer.
  if (!text || text.startsWith("/")) {
    return false
  }

  const { chat }: ChatState = await ctx.runQuery(bot.getChat, { chatId })
  const asked =
    chat?.question && Date.now() - (chat.askedAt ?? 0) < QUESTION_MS
      ? chat.question
      : null
  // Replying to a product's photo says which one is meant, whatever was asked.
  const replied = message.reply_to_message
    ? await ctx.runQuery(bot.getDraft, {
        chatId,
        messageId: message.reply_to_message.message_id,
      })
    : null
  const question: Question | null =
    replied?.draft.status === "open" &&
    !(asked && "draftId" in asked && asked.draftId === replied.draft._id)
      ? { kind: "draft_price", draftId: replied.draft._id }
      : asked

  return question
    ? await answerQuestion(ctx, token, chatId, question, text)
    : false
}

const answerQuestion = async (
  ctx: ActionCtx,
  token: string,
  chatId: string,
  question: Question,
  text: string
): Promise<boolean> => {
  const about =
    "draftId" in question
      ? await ctx.runQuery(bot.getDraft, { chatId, draftId: question.draftId })
      : await ctx.runQuery(bot.getProduct, {
          chatId,
          productId: question.productId,
        })

  if (!about) {
    return false
  }

  const { link } = about
  const copy = ownerCopy(link.language)
  const say = async (html: string) => {
    await sendTeamMessage(token, { chatId, html })
    return true
  }
  const admission = await admit(ctx, link)

  if (admission !== "ok") {
    return await say(refusal(copy, admission))
  }

  if ("draft" in about) {
    const { draft, shops } = about

    if (draft.status !== "open") {
      return await say(copy.expired)
    }

    const isName = question.kind === "draft_name"
    const name = text.replace(/\s+/g, " ")
    const price = readPrice(text)

    if (isName ? name.length > 120 : price === undefined) {
      return await say(isName ? copy.badName : copy.badPrice)
    }

    const saved = await ctx.runMutation(bot.changeDraft, {
      chatId,
      draftId: draft._id,
      ...(isName ? { name } : { price }),
    })

    if (!saved) {
      return await say(copy.expired)
    }

    // Shown again at the bottom, where the button is under the thumb.
    await sendDraft(
      ctx,
      token,
      isName ? { ...draft, name } : { ...draft, price, priceText: undefined },
      link.language,
      shopNameIn(shops, draft.organizationId, copy.shopNumber)
    )

    if (draft.messageId) {
      await callTeamBot(token, "deleteMessage", {
        chat_id: chatId,
        message_id: draft.messageId,
      })
    }

    if (saved.nextWithoutPrice) {
      await askAboutDraft(
        ctx,
        token,
        saved.nextWithoutPrice,
        link.language,
        "price"
      )
    }

    return true
  }

  const { product } = about

  if (question.kind === "product_stock") {
    const digits = text.replace(/\s/g, "")
    const stock = /^\d{1,7}$/.test(digits) ? Number(digits) : 0

    if (stock < 1 || stock > MAX_STOCK) {
      return await say(copy.badStock)
    }

    const outcome = await ctx.runMutation(bot.changeProduct, {
      chatId,
      productId: product._id,
      change: { kind: "back", stock },
    })

    if (outcome !== "done") {
      return await say(copy.notFound)
    }

    await showProduct(ctx, token, chatId, product._id)
    return true
  }

  const price = readPrice(text)

  if (price === undefined) {
    return await say(copy.badPrice)
  }

  if (product.regularPrice !== undefined) {
    return await say(copy.endSaleFirst)
  }

  await ctx.runMutation(bot.setQuestion, {
    chatId,
    question: {
      kind: "confirm_price",
      productId: product._id,
      from: product.price,
      price,
    },
  })
  await sendTeamMessage(token, {
    chatId,
    html: [
      `<b>${escapeTelegramHtml(product.name)}</b>`,
      copy.confirmPrice(
        copy.money(groupDigits(product.price)),
        copy.money(groupDigits(price))
      ),
    ].join("\n"),
    buttons: [
      [
        { text: copy.saveButton, callback_data: `p:y:${product._id}` },
        { text: copy.keepButton, callback_data: `p:k:${product._id}` },
      ],
    ],
  })

  return true
}

/* ── buttons ────────────────────────────────────────────────────────────── */

export type OwnerTap = {
  chatId: string
  messageId: number
  data: string
  language: TeamLanguage
}

/**
 * One tap. Returns the short line Telegram shows over the chat; everything
 * else has been said by changing the message itself.
 */
export const handleOwnerTap = async (
  ctx: ActionCtx,
  token: string,
  tap: OwnerTap
): Promise<string | undefined> => {
  const [kind, ...rest] = tap.data.split(":")

  try {
    switch (kind) {
      case "o":
        return await tapOrder(ctx, token, tap, rest[0]!, rest[1] ?? "")
      case "d":
        return await tapDraft(ctx, token, tap, rest[0]!, rest[1] ?? "")
      case "p":
        return await tapProduct(ctx, token, tap, rest[0]!, rest[1] ?? "")
      case "s":
        return await tapShop(ctx, token, tap, rest[0] ?? "")
      default:
        return undefined
    }
  } catch (error) {
    console.error("A tap in the team bot failed", error)
    return ownerCopy(tap.language).failed
  }
}

/** Says why not, in a message: a reason does not fit in the line over the chat. */
const turnAway = async (
  ctx: ActionCtx,
  token: string,
  chatId: string,
  link: TeamLink
) => {
  const admission = await admit(ctx, link)

  if (admission === "ok") {
    return false
  }

  await sendTeamMessage(token, {
    chatId,
    html: refusal(ownerCopy(link.language), admission),
  })
  return true
}

const tapOrder = async (
  ctx: ActionCtx,
  token: string,
  { chatId, messageId, language }: OwnerTap,
  action: string,
  orderId: string
): Promise<string | undefined> => {
  const found = await ctx.runQuery(bot.getOrder, { chatId, orderId })

  if (!found) {
    return ownerCopy(language).notFound
  }

  const { order, link } = found
  const copy = ownerCopy(link.language)
  const target = { chatId, messageId, orderId }

  if (await turnAway(ctx, token, chatId, link)) {
    return undefined
  }

  if (action === "m") {
    // The button is used up first, so a second tap has nothing to press.
    await callTeamBot(token, "editMessageReplyMarkup", {
      chat_id: chatId,
      message_id: messageId,
      reply_markup: { inline_keyboard: [] },
    })
    await sendOrders(ctx, token, chatId, link, order._id)
    return undefined
  }

  if (action === "c" || action === "k") {
    await renderOrder(ctx, token, target, action === "c")
    return undefined
  }

  if (action === "u") {
    // It throws, and changes nothing, when the goods are gone meanwhile.
    const outcome = await ctx
      .runMutation(bot.undoOrder, { chatId, orderId })
      .catch(() => "failed" as const)

    await renderOrder(ctx, token, target)
    return {
      done: copy.undone,
      nothing: undefined,
      late: copy.undoTooLate,
      failed: copy.undoFailed,
      refused: copy.notFound,
    }[outcome]
  }

  const to = ({ s: "sent", d: "delivered", x: "cancelled" } as const)[action]

  if (!to) {
    return undefined
  }

  const outcome = await ctx.runMutation(bot.moveOrder, {
    chatId,
    messageId,
    orderId,
    to,
  })
  const now = await ctx.runQuery(bot.getOrder, { chatId, orderId })

  await renderOrder(ctx, token, target)

  if (!now || outcome === "refused") {
    return copy.notFound
  }

  const state = describeState(copy, now.order)

  return outcome === "already" ? copy.already(state) : state
}

const tapDraft = async (
  ctx: ActionCtx,
  token: string,
  { chatId, messageId, language }: OwnerTap,
  action: string,
  draftId: string
): Promise<string | undefined> => {
  const found = await ctx.runQuery(bot.getDraft, { chatId, draftId })

  if (!found) {
    return ownerCopy(language).notFound
  }

  const { draft, link, shops } = found
  const copy = ownerCopy(link.language)
  const render = async () => {
    const now = await ctx.runQuery(bot.getDraft, { chatId, draftId })

    if (now) {
      await editTeamMessage(token, {
        chatId,
        messageId,
        isPhoto: true,
        ...draftCard(now.draft, {
          language: link.language,
          shopName: shopNameIn(shops, draft.organizationId, copy.shopNumber),
        }),
      })
    }
  }

  if (await turnAway(ctx, token, chatId, link)) {
    return undefined
  }

  if (draft.status !== "open") {
    await render()
    return draft.status === "added" ? copy.already(copy.onSale) : copy.dropped
  }

  if (action === "p" || action === "n") {
    await askAboutDraft(
      ctx,
      token,
      draft,
      link.language,
      action === "p" ? "price" : "name"
    )
    return undefined
  }

  if (action === "x") {
    const dropped = await ctx.runMutation(bot.changeDraft, {
      chatId,
      draftId,
      isDropped: true,
    })
    await render()

    if (dropped?.nextWithoutPrice) {
      await askAboutDraft(
        ctx,
        token,
        dropped.nextWithoutPrice,
        link.language,
        "price"
      )
    }
    return undefined
  }

  if (action !== "a" || draft.price === undefined) {
    return undefined
  }

  const data = await downloadTeamPhoto(token, draft.fileId, MAX_READ_BYTES)

  if (!data) {
    return copy.photoFailed
  }

  const storageId = await ctx.storage.store(
    new Blob([data], { type: "image/jpeg" })
  )
  const outcome = await ctx
    .runMutation(bot.addDraft, { chatId, draftId, storageId })
    .catch((error: unknown) => {
      console.error("A product from Telegram could not be added", error)
      return "failed" as const
    })

  // Nothing owns the photo unless the product was really added with it.
  if (outcome !== "added") {
    await ctx.storage.delete(storageId)
  }

  await render()

  if (outcome === "name_taken") {
    await sendTeamMessage(token, { chatId, html: copy.nameTaken })
    await askAboutDraft(ctx, token, draft, link.language, "name")
    return undefined
  }

  return {
    added: copy.onSale,
    closed: copy.already(copy.onSale),
    no_price: copy.needsPrice,
    full: copy.tooManyProducts,
    failed: copy.failed,
  }[outcome]
}

const tapProduct = async (
  ctx: ActionCtx,
  token: string,
  { chatId, messageId, language }: OwnerTap,
  action: string,
  productId: string
): Promise<string | undefined> => {
  const found = await ctx.runQuery(bot.getProduct, { chatId, productId })

  if (!found) {
    return ownerCopy(language).notFound
  }

  const { product, link } = found
  const copy = ownerCopy(link.language)
  const name = escapeTelegramHtml(product.name)

  if (await turnAway(ctx, token, chatId, link)) {
    return undefined
  }

  const change = async (
    what:
      | { kind: "price" }
      | { kind: "back"; stock: number | null }
      | { kind: "sold_out" }
      | { kind: "active"; isActive: boolean }
  ) => {
    const outcome = await ctx.runMutation(bot.changeProduct, {
      chatId,
      productId,
      change: what,
    })

    if (outcome !== "expired") {
      await showProduct(ctx, token, chatId, productId, { messageId })
    }

    return {
      done: copy.saved,
      expired: copy.expired,
      refused: copy.notFound,
    }[outcome]
  }

  switch (action) {
    case "o":
      await showProduct(ctx, token, chatId, productId, { messageId })
      return undefined
    // From a photo's caption, which cannot turn into a text message.
    case "m":
      await showProduct(ctx, token, chatId, productId)
      return undefined
    case "p":
      if (product.regularPrice !== undefined) {
        return copy.endSaleFirst
      }

      await ctx.runMutation(bot.setQuestion, {
        chatId,
        question: { kind: "product_price", productId: product._id },
      })
      await sendTeamMessage(token, {
        chatId,
        html: copy.askPrice(name),
        forceReply: true,
        placeholder: copy.priceExample,
      })
      return undefined
    case "y":
      return await change({ kind: "price" })
    case "k":
      await ctx.runMutation(bot.setQuestion, { chatId })
      await showProduct(ctx, token, chatId, productId, { messageId })
      return copy.priceKept
    case "z":
      if (hasCountedStock(product)) {
        await showProduct(ctx, token, chatId, productId, {
          messageId,
          question: "sold_out",
        })
        return undefined
      }
      return await change({ kind: "sold_out" })
    case "x":
      return await change({ kind: "sold_out" })
    case "b": {
      const sizes = soldOutOptions(product)

      await ctx.runMutation(bot.setQuestion, {
        chatId,
        question: { kind: "product_stock", productId: product._id },
      })
      await sendTeamMessage(token, {
        chatId,
        html:
          sizes.length > 1
            ? copy.askStockEach(name, escapeTelegramHtml(sizes.join(", ")))
            : copy.askStock(
                [name, ...sizes.map((size) => escapeTelegramHtml(size))].join(
                  ", "
                )
              ),
        buttons: [
          [
            {
              text: copy.dontCountButton,
              callback_data: `p:n:${product._id}`,
            },
          ],
        ],
      })
      return undefined
    }
    case "n":
      return await change({ kind: "back", stock: null })
    case "h":
    case "v":
      return await change({ kind: "active", isActive: action === "v" })
    default:
      return undefined
  }
}

const tapShop = async (
  ctx: ActionCtx,
  token: string,
  { chatId, messageId, language }: OwnerTap,
  linkId: string
): Promise<string | undefined> => {
  const chosen = await ctx.runMutation(bot.chooseShop, { chatId, linkId })
  const { shops }: ChatState = await ctx.runQuery(bot.getChat, { chatId })
  const copy = ownerCopy(language)

  if (!chosen) {
    return copy.notFound
  }

  await editTeamMessage(token, {
    chatId,
    messageId,
    html: copy.shopChosen(
      escapeTelegramHtml(
        shopNameIn(shops, chosen.organizationId, copy.shopNumber) ?? ""
      )
    ),
    buttons: [],
  })

  if (chosen.held?.text) {
    await runOwnerCommand(ctx, token, chatId, chosen.held.text)
  } else if (chosen.held?.album) {
    await ctx.runAction(bot.readAlbum, { chatId, album: chosen.held.album })
  }

  return undefined
}
