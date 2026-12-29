import { requireOrganizationIdentity } from "../lib/organizationIdentity"
import { getTelegramWebhookBaseUrl } from "../lib/webhookBaseUrl"
import { ConvexError, v } from "convex/values"
import { internal } from "../_generated/api"
import { action, query } from "../_generated/server"
import { menuButtonBody } from "../system/shopCheckout"
import { callTelegram, telegramApiUrl } from "../system/telegram"

type TelegramGetMeResponse = {
  ok: boolean
  description?: string
  result?: {
    id: number
    is_bot: boolean
    first_name?: string
    username?: string
  }
}

type TelegramApiResponse = {
  ok: boolean
  description?: string
}

const getAuthContext = async (
  ctx: Parameters<typeof requireOrganizationIdentity>[0]
) => {
  const { identity, orgId } = await requireOrganizationIdentity(ctx)

  return {
    organizationId: orgId,
    actorId: identity.subject as string | undefined,
  }
}

const registerTelegramWebhook = async ({
  ctx,
  integrationId,
  organizationId,
  botToken,
  webhookSecret,
  botUsername,
}: {
  ctx: { runMutation: (ref: any, args: any) => Promise<any> }
  integrationId: string
  organizationId: string
  botToken: string
  webhookSecret: string
  botUsername?: string
}) => {
  const webhookBaseUrl = getTelegramWebhookBaseUrl()

  if (!webhookBaseUrl) {
    await ctx.runMutation(
      (internal as any).system.telegram.markIntegrationSetup,
      {
        integrationId,
        organizationId,
        status: "needs_webhook_url",
      }
    )

    return {
      integrationId,
      botUsername,
      status: "needs_webhook_url" as const,
    }
  }

  const webhookUrl = `${webhookBaseUrl}/telegram/webhook/${webhookSecret}`
  const setWebhookResponse = await fetch(
    telegramApiUrl(botToken, "setWebhook"),
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        url: webhookUrl,
        secret_token: webhookSecret,
        allowed_updates: ["message", "edited_message", "callback_query"],
      }),
    }
  )
  const setWebhook = (await setWebhookResponse.json()) as TelegramApiResponse

  if (!setWebhookResponse.ok || !setWebhook.ok) {
    const message = setWebhook.description || "Telegram webhook setup failed"
    await ctx.runMutation(
      (internal as any).system.telegram.markIntegrationSetup,
      {
        integrationId,
        organizationId,
        status: "error",
        webhookUrl,
        setupError: message,
      }
    )
    throw new ConvexError({
      code: "BAD_REQUEST",
      message,
    })
  }

  await ctx.runMutation(
    (internal as any).system.telegram.markIntegrationSetup,
    {
      integrationId,
      organizationId,
      status: "connected",
      webhookUrl,
    }
  )

  return {
    integrationId,
    botUsername,
    status: "connected" as const,
    webhookUrl,
  }
}

export const getDashboard = query({
  args: {},
  handler: async (ctx) => {
    const { organizationId } = await getAuthContext(ctx)

    const integration = await ctx.db
      .query("telegramIntegrations")
      .withIndex("by_organization_id", (q) =>
        q.eq("organizationId", organizationId)
      )
      .unique()

    if (!integration) {
      return { integration: null }
    }

    return {
      integration: {
        _id: integration._id,
        _creationTime: integration._creationTime,
        botUsername: integration.botUsername,
        botFirstName: integration.botFirstName,
        webhookUrl: integration.webhookUrl,
        isEnabled: integration.isEnabled,
        status: integration.status,
        setupError: integration.setupError,
        lastWebhookAt: integration.lastWebhookAt,
        updatedAt: integration.updatedAt,
      },
    }
  },
})

export const connect = action({
  args: {
    botToken: v.string(),
  },
  handler: async (ctx, args) => {
    const { organizationId, actorId } = await getAuthContext(ctx)
    const botToken = args.botToken.trim()

    if (!botToken) {
      throw new ConvexError({
        code: "BAD_REQUEST",
        message: "Bot token is required",
      })
    }

    const getMeResponse = await fetch(telegramApiUrl(botToken, "getMe"))
    const getMe = (await getMeResponse.json()) as TelegramGetMeResponse

    if (!getMeResponse.ok || !getMe.ok || !getMe.result?.is_bot) {
      throw new ConvexError({
        code: "BAD_REQUEST",
        message: getMe.description || "Invalid Telegram bot token",
      })
    }

    const { integrationId, webhookSecret } = (await ctx.runMutation(
      (internal as any).system.telegram.upsertIntegration,
      {
        organizationId,
        actorId,
        botToken,
        botId: getMe.result.id,
        botUsername: getMe.result.username,
        botFirstName: getMe.result.first_name,
      }
    )) as { integrationId: string; webhookSecret: string }

    const result = await registerTelegramWebhook({
      ctx,
      integrationId,
      organizationId,
      botToken,
      webhookSecret,
      botUsername: getMe.result.username,
    })

    // A new bot starts without the shop's button, if the owner has it on.
    await ctx.scheduler.runAfter(
      0,
      internal.system.shopCheckout.syncMenuButton,
      { organizationId }
    )

    return result
  },
})

export const disconnect = action({
  args: {},
  handler: async (ctx) => {
    const { organizationId } = await getAuthContext(ctx)
    const integration = await ctx.runQuery(
      (internal as any).system.telegram.getIntegrationByOrganizationId,
      {
        organizationId,
      }
    )

    if (!integration) {
      return { removed: false }
    }

    const { applied } = await ctx.runQuery(
      internal.system.shopCheckout.getMenuState,
      { organizationId }
    )

    if (applied) {
      await callTelegram(
        integration.botToken,
        "setChatMenuButton",
        menuButtonBody(null)
      )
    }

    // The next bot may be another one, not set up in @BotFather yet.
    await ctx.runMutation(internal.system.shopCheckout.saveMenuState, {
      organizationId,
      menuButton: null,
      menuError: null,
      hasDirectLink: false,
    })

    try {
      await fetch(telegramApiUrl(integration.botToken, "deleteWebhook"), {
        method: "POST",
      })
    } catch {
      // The local integration can still be removed if Telegram is unreachable.
    }

    await ctx.runMutation((internal as any).system.telegram.removeIntegration, {
      integrationId: integration._id,
      organizationId,
    })

    return { removed: true }
  },
})
