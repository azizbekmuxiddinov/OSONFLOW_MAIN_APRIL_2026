import { ConvexError, v } from "convex/values"
import { internal } from "../_generated/api"
import {
  action,
  mutation,
  query,
  type MutationCtx,
} from "../_generated/server"
import { requireOrganizationIdentity } from "../lib/organizationIdentity"
import { enforceRateLimit } from "../lib/rateLimits"
import {
  callTeamBot,
  getTeamBotToken,
  getTeamBotWebhookSecret,
} from "../lib/teamTelegram"
import { readMembership, type Membership } from "../lib/ownerBotAccess"
import { getWebhookBaseUrl } from "../lib/webhookBaseUrl"
import { admit } from "../system/ownerBot"

/** Long enough to switch to the phone and tap Start; short enough to be moot if it leaks. */
const LINK_CODE_TTL_MS = 15 * 60 * 1000

const languageValidator = v.union(
  v.literal("en"),
  v.literal("uz"),
  v.literal("ru")
)

const alertsValidator = v.object({
  order: v.optional(v.boolean()),
  handoff: v.boolean(),
  waiting: v.boolean(),
  upset: v.boolean(),
  lead: v.boolean(),
  digest: v.boolean(),
  daily: v.optional(v.boolean()),
})

const displayNameOf = (identity: {
  name?: string
  givenName?: string
  familyName?: string
  email?: string
}) =>
  identity.name?.trim() ||
  [identity.givenName, identity.familyName].filter(Boolean).join(" ") ||
  identity.email ||
  "Team member"

const readRole = async (
  orgId: string,
  identity: { subject: string; [claim: string]: unknown }
): Promise<Membership> => {
  const membership = await readMembership(orgId, identity.subject)

  // Without a key to ask with, the sign-in itself may still say.
  return membership.role === "unchecked" && identity.org_role === "org:admin"
    ? { ...membership, role: "admin" }
    : membership
}

const getMyLink = async (ctx: any) => {
  const { identity, orgId } = await requireOrganizationIdentity(ctx)
  const link = await ctx.db
    .query("teamTelegramLinks")
    .withIndex("by_organization_id_and_user_id", (q: any) =>
      q.eq("organizationId", orgId).eq("userId", identity.subject)
    )
    .unique()

  return { identity, orgId, link }
}

/** The bot's menu follows the person's language and what they may do. */
const refreshMenu = async (ctx: MutationCtx, chatId: string) => {
  if (getTeamBotToken()) {
    await ctx.scheduler.runAfter(0, internal.system.ownerBot.refreshMenu, {
      chatId,
    })
  }
}

export const getState = query({
  args: {},
  handler: async (ctx) => {
    const { identity, orgId } = await requireOrganizationIdentity(ctx)
    const links = await ctx.db
      .query("teamTelegramLinks")
      .withIndex("by_organization_id", (q) => q.eq("organizationId", orgId))
      .take(50)
    const mine = links.find((link) => link.userId === identity.subject)

    return {
      isBotConfigured: Boolean(getTeamBotToken()),
      myLink: mine
        ? {
            telegramUsername: mine.telegramUsername,
            telegramName: mine.telegramName,
            alerts: mine.alerts,
            isPaused: mine.isPaused === true,
            language: mine.language,
            connectedAt: mine.createdAt,
          }
        : null,
      team: links.map((link) => ({
        id: link._id,
        userName: link.userName,
        telegramUsername: link.telegramUsername,
        isPaused: link.isPaused === true,
        isMe: link.userId === identity.subject,
        /** Null until somebody's role in the business has been looked up. */
        canManageShop: link.canManageShop ?? null,
      })),
    }
  },
})

/**
 * A one-time t.me link that connects the person's own Telegram. Also points the
 * bot's webhook at this deployment, which makes the first connection the whole
 * setup — there is no separate install step.
 */
export const createLinkCode = action({
  args: { language: languageValidator },
  handler: async (ctx, args): Promise<{ url: string; botUsername: string }> => {
    const { identity, orgId } = await requireOrganizationIdentity(ctx)

    await enforceRateLimit(ctx, "teamTelegramLinkByUser", {
      key: `${orgId}:${identity.subject}`,
      message: "Too many connection links. Please wait a little and try again.",
    })

    const token = getTeamBotToken()

    if (!token) {
      throw new ConvexError({
        code: "BAD_REQUEST",
        message: "Telegram alerts are not set up on this server yet.",
      })
    }

    const bot = await callTeamBot<{ username?: string }>(token, "getMe", {})
    const botUsername = bot.result?.username

    if (!bot.ok || !botUsername) {
      throw new ConvexError({
        code: "BAD_REQUEST",
        message: "Telegram did not accept the team bot's token.",
      })
    }

    const baseUrl = getWebhookBaseUrl("TEAM_TELEGRAM_WEBHOOK_BASE_URL")

    if (!baseUrl) {
      throw new ConvexError({
        code: "BAD_REQUEST",
        message: "The server's public address is not configured.",
      })
    }

    const webhook = await callTeamBot(token, "setWebhook", {
      url: `${baseUrl}/team-telegram/webhook`,
      secret_token: await getTeamBotWebhookSecret(token),
      allowed_updates: ["message", "callback_query"],
    })

    if (!webhook.ok) {
      throw new ConvexError({
        code: "BAD_REQUEST",
        message: webhook.description || "Telegram webhook setup failed.",
      })
    }

    // Telegram start payloads allow 64 characters of [A-Za-z0-9_-].
    const { role, shopName } = await readRole(orgId, identity)
    const code = `${crypto.randomUUID()}${crypto.randomUUID()}`
      .replaceAll("-", "")
      .slice(0, 48)

    await ctx.runMutation((internal as any).system.teamAlerts.storeLinkCode, {
      code,
      organizationId: orgId,
      userId: identity.subject,
      userName: displayNameOf(identity as any),
      language: args.language,
      // Not known is not yes; an admin can switch it on in the list.
      canManageShop: role === "admin",
      shopName,
      expiresAt: Date.now() + LINK_CODE_TTL_MS,
    })

    return { url: `https://t.me/${botUsername}?start=${code}`, botUsername }
  },
})

export const updateMyLink = mutation({
  args: {
    alerts: v.optional(alertsValidator),
    isPaused: v.optional(v.boolean()),
    language: v.optional(languageValidator),
  },
  handler: async (ctx, args) => {
    const { link } = await getMyLink(ctx)

    if (!link) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Connect Telegram first.",
      })
    }

    await ctx.db.patch(link._id, {
      ...(args.alerts ? { alerts: args.alerts } : {}),
      ...(args.isPaused !== undefined ? { isPaused: args.isPaused } : {}),
      ...(args.language ? { language: args.language } : {}),
      updatedAt: Date.now(),
    })

    if (args.language && args.language !== link.language) {
      await refreshMenu(ctx, link.chatId)
    }
  },
})

/**
 * Whether a team member may change orders and products from Telegram. The
 * dashboard itself has no roles, so this asks the sign-in service.
 */
export const setCanManageShop = action({
  args: { linkId: v.id("teamTelegramLinks"), canManageShop: v.boolean() },
  handler: async (ctx, args): Promise<void> => {
    const { identity, orgId } = await requireOrganizationIdentity(ctx)
    const { role } = await readRole(orgId, identity)

    if (role !== "admin") {
      throw new ConvexError({
        code: "FORBIDDEN",
        message:
          role === "unknown"
            ? "Couldn't check that you are an admin. Try again in a minute."
            : "Only an admin of your team can change this.",
      })
    }

    await ctx.runMutation(internal.system.ownerBot.setAccess, {
      organizationId: orgId,
      linkId: args.linkId,
      canManageShop: args.canManageShop,
    })
  },
})

/** Fills in the switch for people who connected before it existed. */
export const lookUpAccess = action({
  args: {},
  handler: async (ctx): Promise<void> => {
    const { orgId } = await requireOrganizationIdentity(ctx)
    const links = await ctx.runQuery(
      internal.system.ownerBot.listLinksWithoutAccess,
      { organizationId: orgId }
    )

    for (const link of links) {
      await admit(ctx, link)
    }
  },
})

export const disconnect = mutation({
  args: {},
  handler: async (ctx) => {
    const { link } = await getMyLink(ctx)

    if (link) {
      await ctx.db.delete(link._id)
      await refreshMenu(ctx, link.chatId)
    }
  },
})

export const sendTest = action({
  args: {},
  handler: async (ctx): Promise<{ delivered: number }> => {
    const { identity, orgId } = await requireOrganizationIdentity(ctx)

    await enforceRateLimit(ctx, "teamTelegramLinkByUser", {
      key: `${orgId}:${identity.subject}`,
      message: "Too many test alerts. Please wait a little and try again.",
    })

    const delivered: number = await ctx.runAction(
      (internal as any).system.teamAlerts.sendTestAlert,
      { organizationId: orgId, userId: identity.subject }
    )

    return { delivered }
  },
})
