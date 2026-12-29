import { v } from "convex/values"
import { GoogleGenAI, Modality } from "@google/genai"
import { internal } from "../_generated/api"
import { action } from "../_generated/server"
import { Doc } from "../_generated/dataModel"
import { parseSecretValue } from "../lib/secrets"
import { checkRateLimit } from "../lib/rateLimits"
import {
  buildGeminiVoiceTools,
  buildOpenAIVoiceTools,
  buildVoiceToolInstructions,
} from "../lib/voiceToolDeclarations"
import { filterAssistantToolsByIds } from "../system/assistantTools/getChatTools"
import type { VoiceCallSettings } from "../lib/voiceCallSettings"
import type { VoiceSelling } from "../lib/voiceShopTools"
import {
  GEMINI_ACCENT_INSTRUCTION,
  backupGeminiLiveModel,
  geminiSpeechLanguage,
  resolveGeminiLiveModel,
} from "../lib/geminiLive"

type RealtimeSettings = {
  enabled?: boolean
  model?: string
  voice?: string
}

type SecretApiKeyPayload = {
  apiKey?: string
}

type TokenActionResponse = {
  status: number
  body: Record<string, unknown>
}

const openAIRealtimeInstructions = (
  prompt: string | undefined,
  tools: Doc<"assistantTools">[],
  voiceCallSettings?: VoiceCallSettings,
  selling?: VoiceSelling | null
) => buildVoiceToolInstructions(prompt, tools, voiceCallSettings, selling)

const geminiLiveInstructions = (
  prompt: string | undefined,
  tools: Doc<"assistantTools">[],
  voiceCallSettings?: VoiceCallSettings,
  selling?: VoiceSelling | null
) =>
  [
    buildVoiceToolInstructions(prompt, tools, voiceCallSettings, selling),
    GEMINI_ACCENT_INSTRUCTION,
  ]
    .filter(Boolean)
    .join("\n\n")

const defaultVoiceTools = (): Doc<"assistantTools">[] => [
  {
    _id: "default_search" as Doc<"assistantTools">["_id"],
    _creationTime: 0,
    organizationId: "",
    name: "search_knowledge_base",
    description:
      "Search the organization's knowledge base for accurate product, pricing, policy, support, or company information before answering the user.",
    type: "query",
    isBuiltin: true,
    isEnabled: true,
    enabledForChat: true,
    enabledForVoice: true,
    parameters: [
      {
        name: "query",
        description:
          "The user's question or the specific information to search for.",
        type: "string",
        required: true,
      },
    ],
    config: undefined,
    sortOrder: 0,
    updatedAt: 0,
  },
]

/**
 * Only for a widget that can show products: an older one, still open in
 * somebody's browser, would call these tools and get nowhere.
 */
const loadSelling = async (
  ctx: any,
  args: { organizationId: string; agentId?: string; canSell?: boolean }
): Promise<VoiceSelling | null> =>
  args.canSell
    ? await ctx.runQuery(internal.system.voiceShop.getSelling, {
        organizationId: args.organizationId,
        agentId: args.agentId,
      })
    : null

const getProviderApiKey = async (
  ctx: any,
  organizationId: string,
  service: "openai_realtime" | "gemini_live",
  fallbackEnvKey?: string
): Promise<string> => {
  const plugin: Doc<"plugins"> | null = await ctx.runQuery(
    internal.system.plugins.getByOrganizationIdAndService,
    { organizationId, service }
  )

  const secretPayload: SecretApiKeyPayload | null = plugin?.secretValue
    ? parseSecretValue<SecretApiKeyPayload>(plugin.secretValue)
    : null

  return secretPayload?.apiKey || fallbackEnvKey || ""
}

export const createOpenAIRealtimeSession = action({
  args: {
    organizationId: v.string(),
    contactSessionId: v.id("contactSessions"),
    agentId: v.optional(v.string()),
    // The widget knows how to show products during the call.
    canSell: v.optional(v.boolean()),
  },
  handler: async (
    ctx: any,
    args: {
      organizationId: string
      contactSessionId: string
      agentId?: string
      canSell?: boolean
    }
  ): Promise<TokenActionResponse> => {
    const widgetSettings: any = await ctx.runQuery(
      internal.system.widgetSettings.getByOrganizationId,
      {
        organizationId: args.organizationId,
        agentId: args.agentId,
      }
    )

    const realtimeSettings = widgetSettings?.openaiRealtimeSettings as
      | RealtimeSettings
      | undefined

    if (!realtimeSettings?.enabled) {
      return {
        status: 403,
        body: { error: "OpenAI voice is disabled for this widget." },
      }
    }

    const contactSession = await ctx.runQuery(
      internal.system.contactSessions.getOne,
      {
        contactSessionId: args.contactSessionId,
      }
    )

    if (
      !contactSession ||
      contactSession.expiresAt < Date.now() ||
      contactSession.organizationId !== args.organizationId
    ) {
      return {
        status: 401,
        body: { error: "Invalid session." },
      }
    }

    const sessionLimit = await checkRateLimit(ctx, "voiceTokenBySession", {
      key: `${args.organizationId}:${args.contactSessionId}:token`,
    })
    const orgLimit = await checkRateLimit(ctx, "voiceTokenByOrg", {
      key: args.organizationId,
    })

    if (!sessionLimit.ok || !orgLimit.ok) {
      return {
        status: 429,
        body: {
          error: "Too many voice sessions started. Please wait a moment.",
          retryAfter: !sessionLimit.ok
            ? sessionLimit.retryAfter
            : orgLimit.retryAfter,
        },
      }
    }

    const apiKey = await getProviderApiKey(
      ctx,
      args.organizationId,
      "openai_realtime",
      process.env.OPENAI_API_KEY
    )

    if (!apiKey) {
      return {
        status: 500,
        body: {
          error:
            "OpenAI voice is not configured. Add an organization key or set OPENAI_API_KEY on the backend.",
        },
      }
    }

    const configuredVoiceTools: Doc<"assistantTools">[] = await ctx.runQuery(
      internal.system.assistantTools.listEnabledForOrganization,
      {
        organizationId: args.organizationId,
        channel: "voice",
      }
    )
    // The agent's own tool selection applies to voice as well as chat. Without
    // it, a tool a moderator had unticked for this agent was still declared to
    // the realtime model, and so still callable.
    const agentVoiceTools = filterAssistantToolsByIds(
      configuredVoiceTools,
      widgetSettings?.enabledToolIds
    )
    const voiceTools =
      agentVoiceTools.length > 0 ? agentVoiceTools : defaultVoiceTools()
    const voiceCallSettings = widgetSettings?.voiceCallSettings
    const selling = await loadSelling(ctx, args)

    const response: Response = await fetch(
      "https://api.openai.com/v1/realtime/client_secrets",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          session: {
            type: "realtime",
            model: realtimeSettings.model || "gpt-realtime",
            instructions: openAIRealtimeInstructions(
              widgetSettings?.systemPrompt || widgetSettings?.greetMessage,
              voiceTools,
              voiceCallSettings,
              selling
            ),
            tools: buildOpenAIVoiceTools(
              voiceTools,
              voiceCallSettings,
              selling
            ),
            tool_choice: "auto",
            audio: {
              output: {
                voice: realtimeSettings.voice || "marin",
              },
              input: {
                transcription: {
                  model: "gpt-4o-mini-transcribe",
                },
              },
            },
          },
        }),
      }
    )

    const data = await response.json().catch(() => null)

    if (!response.ok) {
      return {
        status: response.status,
        body: {
          error:
            data?.error?.message || "Unable to create OpenAI realtime session.",
        },
      }
    }

    return { status: 200, body: data }
  },
})

export const createGeminiLiveToken = action({
  args: {
    organizationId: v.string(),
    contactSessionId: v.id("contactSessions"),
    agentId: v.optional(v.string()),
    // The widget knows how to show products during the call.
    canSell: v.optional(v.boolean()),
    // The widget's language: "uz", "ru" or "en".
    language: v.optional(v.string()),
    // Google refused the call on the first model, so use the other one.
    backup: v.optional(v.boolean()),
  },
  handler: async (
    ctx: any,
    args: {
      organizationId: string
      contactSessionId: string
      agentId?: string
      canSell?: boolean
      language?: string
      backup?: boolean
    }
  ): Promise<TokenActionResponse> => {
    try {
      const widgetSettings: any = await ctx.runQuery(
        internal.system.widgetSettings.getByOrganizationId,
        {
          organizationId: args.organizationId,
          agentId: args.agentId,
        }
      )

      const liveSettings = widgetSettings?.geminiLiveSettings as
        | RealtimeSettings
        | undefined

      if (!liveSettings?.enabled) {
        return {
          status: 403,
          body: { error: "Gemini Live is disabled for this widget." },
        }
      }

      const contactSession = await ctx.runQuery(
        internal.system.contactSessions.getOne,
        {
          contactSessionId: args.contactSessionId,
        }
      )

      if (
        !contactSession ||
        contactSession.expiresAt < Date.now() ||
        contactSession.organizationId !== args.organizationId
      ) {
        return {
          status: 401,
          body: { error: "Invalid session." },
        }
      }

      const sessionLimit = await checkRateLimit(ctx, "voiceTokenBySession", {
        key: `${args.organizationId}:${args.contactSessionId}:token`,
      })
      const orgLimit = await checkRateLimit(ctx, "voiceTokenByOrg", {
        key: args.organizationId,
      })

      if (!sessionLimit.ok || !orgLimit.ok) {
        return {
          status: 429,
          body: {
            error: "Too many voice sessions started. Please wait a moment.",
            retryAfter: !sessionLimit.ok
              ? sessionLimit.retryAfter
              : orgLimit.retryAfter,
          },
        }
      }

      const apiKey = await getProviderApiKey(
        ctx,
        args.organizationId,
        "gemini_live",
        process.env.GEMINI_API_KEY
      )

      if (!apiKey) {
        return {
          status: 500,
          body: {
            error:
              "Gemini Live is not configured. Add an organization key or set GEMINI_API_KEY on the backend.",
          },
        }
      }

      const chosenModel = resolveGeminiLiveModel(liveSettings.model)
      const model = args.backup
        ? backupGeminiLiveModel(chosenModel)
        : chosenModel
      const voice = liveSettings.voice || "Kore"
      const configuredVoiceTools: Doc<"assistantTools">[] = await ctx.runQuery(
        internal.system.assistantTools.listEnabledForOrganization,
        {
          organizationId: args.organizationId,
          channel: "voice",
        }
      )
      // Same as the OpenAI path: the agent's tool selection governs voice too.
      const agentVoiceTools = filterAssistantToolsByIds(
        configuredVoiceTools,
        widgetSettings?.enabledToolIds
      )
      const voiceTools =
        agentVoiceTools.length > 0 ? agentVoiceTools : defaultVoiceTools()
      const voiceCallSettings = widgetSettings?.voiceCallSettings
      const selling = await loadSelling(ctx, args)
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { apiVersion: "v1alpha" },
      })
      const expireTime = new Date(Date.now() + 30 * 60 * 1000).toISOString()

      const token = await ai.authTokens.create({
        config: {
          uses: 1,
          expireTime,
          liveConnectConstraints: {
            model,
            config: {
              responseModalities: [Modality.AUDIO],
              systemInstruction: geminiLiveInstructions(
                widgetSettings?.systemPrompt || widgetSettings?.greetMessage,
                voiceTools,
                voiceCallSettings,
                selling
              ),
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: voice },
                },
                languageCode: geminiSpeechLanguage(args.language),
              },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              tools: buildGeminiVoiceTools(
                voiceTools,
                voiceCallSettings,
                selling
              ),
            },
          },
        },
      })

      if (!token.name) {
        return {
          status: 502,
          body: { error: "Gemini did not return an auth token." },
        }
      }

      return {
        status: 200,
        body: { token: token.name, model, voice },
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to create Gemini Live token."
      console.error("GEMINI_LIVE_TOKEN_ERROR", error)
      return { status: 500, body: { error: message } }
    }
  },
})
