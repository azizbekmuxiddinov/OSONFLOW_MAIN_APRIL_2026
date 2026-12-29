import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"

/** Who is behind a Telegram chat, and which shops that lets them touch. */

type Ctx = QueryCtx | MutationCtx

export type TeamLink = Doc<"teamTelegramLinks">

export const listChatLinks = async (ctx: Ctx, chatId: string) =>
  await ctx.db
    .query("teamTelegramLinks")
    .withIndex("by_chat_id", (q) => q.eq("chatId", chatId))
    .take(20)

/**
 * This chat's link to one shop. Every id that comes from Telegram is looked up
 * and then taken through here with the shop it belongs to, so a button can only
 * ever reach a shop its owner is linked to.
 */
export const findChatLink = async (
  ctx: Ctx,
  chatId: string,
  organizationId: string
): Promise<TeamLink | null> => {
  const links = (await listChatLinks(ctx, chatId)).filter(
    (link) => link.organizationId === organizationId
  )

  return links.find((link) => link.canManageShop) ?? links[0] ?? null
}

/** The same, but only for someone allowed to change things. */
export const findManagerLink = async (
  ctx: Ctx,
  chatId: string,
  organizationId: string
) => {
  const link = await findChatLink(ctx, chatId, organizationId)

  return link?.canManageShop ? link : null
}

export const getChatRow = async (ctx: Ctx, chatId: string) =>
  await ctx.db
    .query("ownerBotChats")
    .withIndex("by_chat_id", (q) => q.eq("chatId", chatId))
    .unique()

export const patchChatRow = async (
  ctx: MutationCtx,
  chatId: string,
  changes: Partial<
    Pick<
      Doc<"ownerBotChats">,
      "organizationId" | "question" | "askedAt" | "held" | "menu"
    >
  >
) => {
  const row = await getChatRow(ctx, chatId)
  const updatedAt = Date.now()

  if (row) {
    await ctx.db.patch(row._id, { ...changes, updatedAt })
  } else {
    await ctx.db.insert("ownerBotChats", { chatId, ...changes, updatedAt })
  }
}

export type ChatShop = {
  link: TeamLink
  /** Null when nobody has given the business a name we know of. */
  name: string | null
}

/** The shops this chat is linked to, each once, always in the same order. */
export const listChatShops = async (
  ctx: Ctx,
  chatId: string
): Promise<ChatShop[]> => {
  const links = await listChatLinks(ctx, chatId)
  const organizationIds = [...new Set(links.map((link) => link.organizationId))]

  return await Promise.all(
    organizationIds.map(async (organizationId) => {
      const own = links.filter((link) => link.organizationId === organizationId)
      const link = own.find((item) => item.canManageShop) ?? own[0]!
      const page = await ctx.db
        .query("shopPages")
        .withIndex("by_organization_id", (q) =>
          q.eq("organizationId", organizationId)
        )
        .first()

      return { link, name: page?.name.trim() || link.shopName || null }
    })
  )
}

/** Set only for someone in several shops: everyone else knows where they are. */
export const shopNameIn = (
  shops: ChatShop[],
  organizationId: string,
  numbered: (number: number) => string
) => {
  const index = shops.findIndex(
    ({ link }) => link.organizationId === organizationId
  )

  return shops.length > 1 && index >= 0
    ? (shops[index]!.name ?? numbered(index + 1))
    : undefined
}

export const getLastMove = async (ctx: Ctx, orderId: Id<"orders">) =>
  await ctx.db
    .query("ownerBotMoves")
    .withIndex("by_order_id", (q) => q.eq("orderId", orderId))
    .unique()
