import { atomFamily } from "jotai-family"
import { atomWithStorage } from "jotai/utils"
import { WidgetScreen } from "@/modules/widget/types"
import { CONTACT_SESSION_KEY } from "../constants"
import { Id } from "@workspace/backend/_generated/dataModel"
import { api } from "@workspace/backend/_generated/api"
import type { FunctionReturnType } from "convex/server"
import { atom } from "jotai"
import { mergeWidgetAppearance } from "@workspace/ui/lib/widget-customization"
import type { ShopLanguage } from "@workspace/ui/lib/shop-window"

export type VoiceProvider = "gemini" | "openai"
export type ChatReturnScreen = "selection" | "help" | "inbox" | "products"
export type WidgetMode = "standard" | "voice"
export type WidgetHelpArticle = {
  title: string
  excerpt: string
  body: string
}
export type WidgetHelpTopic = {
  title: string
  excerpt: string
  articles: WidgetHelpArticle[]
}
export type WidgetHomeHelpCard =
  | {
      type: "topic"
      topic: WidgetHelpTopic
    }
  | {
      type: "article"
      topic: WidgetHelpTopic
      article: WidgetHelpArticle
    }

export const screenAtom = atom<WidgetScreen>("loading")
export const widgetModeAtom = atom<WidgetMode>("standard")
export const organizationIdAtom = atom<string | null>(null)
export const agentIdAtom = atom<string | null>(null)
export const contactSessionIdAtomFamily = atomFamily(
  (organizationId: string) => {
    return atomWithStorage<Id<"contactSessions"> | null>(
      `${CONTACT_SESSION_KEY}_${organizationId}`,
      null
    )
  }
)

/** "This is not me" was pressed and waits to be confirmed. */
export const isNotMeOpenAtom = atom(false)
export const errorMessageAtom = atom<string | null>(null)
export const conversationIdAtom = atom<Id<"conversations"> | null>(null)
/**
 * Whether the visitor can see the widget. The iframe stays mounted while the
 * embed has it closed, so without this a reply arriving then would be marked
 * read and never counted on the launcher. Opened directly (not embedded), the
 * page is always visible; embedded, it starts closed until the host says so.
 */
export const isWidgetVisibleAtom = atom(
  typeof window === "undefined" || window.parent === window
)
export const chatReturnScreenAtom = atom<ChatReturnScreen>("selection")

/**
 * True when a published workflow drives this widget. The visitor is dropped
 * straight into the conversation, so there is no home screen to go back to.
 */
export const workflowOnlyAtom = atom(false)
export const pendingInitialMessageAtom = atom<string | null>(null)
export const pendingStartChatAtom = atom<{
  initialMessage?: string
  returnScreen: ChatReturnScreen
} | null>(null)
export const selectedHelpArticleAtom = atom<WidgetHelpArticle | null>(null)
export const selectedHelpTopicAtom = atom<WidgetHelpTopic | null>(null)
export const helpSearchQueryAtom = atom("")

/** The product open on the Products screen; null shows the list. */
export const selectedProductAtom = atom<NonNullable<
  FunctionReturnType<typeof api.public.shop.getProduct>
> | null>(null)
/** Text put in the composer for the visitor to send themselves. */
export const pendingDraftMessageAtom = atom<string | null>(null)
/** The language a shop page was being read in when it opened the widget. */
export const requestedLanguageAtom = atom<ShopLanguage | null>(null)

export type PublicWidgetSettings = NonNullable<
  FunctionReturnType<typeof api.public.widgetSettings.getByOrganizationId>
>

export const widgetSettingsAtom = atom<PublicWidgetSettings | null>(null)

export const activeVoiceProviderAtom = atom<VoiceProvider | null>(null)

export const hasOpenAIRealtimeVoiceAtom = atom((get) => {
  const settings = get(widgetSettingsAtom)
  return Boolean(settings?.openaiRealtimeSettings?.enabled)
})

export const hasGeminiLiveVoiceAtom = atom((get) => {
  const settings = get(widgetSettingsAtom)
  return Boolean(settings?.geminiLiveSettings?.enabled)
})

/**
 * Where "home" is for this widget. An ask-first widget treats the chat itself
 * as home; one set to open on the hub keeps the branded selection screen.
 */
export const homeScreenAtom = atom<"chat" | "selection">((get) =>
  mergeWidgetAppearance(get(widgetSettingsAtom)?.appearance).openingScreen ===
  "home"
    ? "selection"
    : "chat"
)

export const hasAnyVoiceAtom = atom(
  (get) => get(hasOpenAIRealtimeVoiceAtom) || get(hasGeminiLiveVoiceAtom)
)
