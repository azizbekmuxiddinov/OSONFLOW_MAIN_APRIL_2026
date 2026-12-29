import { Doc } from "../_generated/dataModel"
import { Behavior, Type } from "@google/genai"
import {
  buildGoogleSheetsToolGuidance,
  buildOpenAIToolParameters,
} from "./assistantTools"
import { resolveGoogleSheetsToolParameters } from "./googleSheetsColumns"
import {
  buildEndCallGeminiDeclaration,
  buildEndCallInstruction,
  buildEndCallOpenAITool,
  resolveVoiceCallSettings,
  type VoiceCallSettings,
} from "./voiceCallSettings"
import {
  buildVoiceShopGuidance,
  geminiVoiceShopTools,
  openAIVoiceShopTools,
  VOICE_SHOP_TOOL_NAMES,
  type VoiceSelling,
} from "./voiceShopTools"

export const buildOpenAIVoiceTools = (
  tools: Doc<"assistantTools">[],
  voiceCallSettings?: VoiceCallSettings,
  selling?: VoiceSelling | null
) => {
  const resolved = resolveVoiceCallSettings(voiceCallSettings)
  const configuredTools = [
    ...tools.map((tool) => ({
      type: "function" as const,
      name: tool.name,
      description: tool.description,
      parameters: buildOpenAIToolParameters(
        resolveGoogleSheetsToolParameters(tool)
      ),
    })),
    ...(selling ? openAIVoiceShopTools() : []),
  ]

  if (!resolved.autoEndOnGoodbye) {
    return configuredTools
  }

  return [...configuredTools, buildEndCallOpenAITool()]
}

export const buildGeminiVoiceTools = (
  tools: Doc<"assistantTools">[],
  voiceCallSettings?: VoiceCallSettings,
  selling?: VoiceSelling | null
) => [
  {
    functionDeclarations: [
      ...tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        // Newer models talk on while a tool runs unless told to wait for it.
        behavior: Behavior.BLOCKING,
        parameters: {
          type: Type.OBJECT,
          properties: Object.fromEntries(
            resolveGoogleSheetsToolParameters(tool).map((parameter) => [
              parameter.name,
              {
                type:
                  parameter.type === "number"
                    ? Type.NUMBER
                    : parameter.type === "boolean"
                      ? Type.BOOLEAN
                      : Type.STRING,
                description: parameter.description,
              },
            ])
          ),
          required: resolveGoogleSheetsToolParameters(tool)
            .filter((parameter) => parameter.required)
            .map((parameter) => parameter.name),
        },
      })),
      ...(selling ? geminiVoiceShopTools() : []),
      ...(resolveVoiceCallSettings(voiceCallSettings).autoEndOnGoodbye
        ? [{ ...buildEndCallGeminiDeclaration(), behavior: Behavior.BLOCKING }]
        : []),
    ],
  },
]

export const buildVoiceToolInstructions = (
  basePrompt: string | undefined,
  tools: Doc<"assistantTools">[],
  voiceCallSettings?: VoiceCallSettings,
  selling?: VoiceSelling | null
) => {
  const resolved = resolveVoiceCallSettings(voiceCallSettings)
  const toolNames = [
    ...tools.map((tool) => tool.name),
    ...(selling ? VOICE_SHOP_TOOL_NAMES : []),
    ...(resolved.autoEndOnGoodbye ? ["end_call"] : []),
  ].join(", ")

  const sections = [basePrompt || ""]

  if (tools.length > 0 || resolved.autoEndOnGoodbye) {
    sections.push(
      `Available tools: ${toolNames}.
Use the appropriate tool when you need external data or knowledge before answering.
If a tool returns no useful information, say you could not find that information.`
    )
  }

  const sheetsGuidance = buildGoogleSheetsToolGuidance(tools)

  if (sheetsGuidance) {
    sections.push(sheetsGuidance)
  }

  if (selling) {
    sections.push(buildVoiceShopGuidance(selling))
  }

  const endCallInstruction = buildEndCallInstruction(resolved.autoEndOnGoodbye)
  if (endCallInstruction) {
    sections.push(endCallInstruction)
  }

  return sections.filter(Boolean).join("\n\n")
}
