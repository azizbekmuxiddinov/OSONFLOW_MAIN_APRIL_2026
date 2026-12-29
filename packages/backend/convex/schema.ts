import { defineSchema, defineTable } from "convex/server"
import { conversationPriorityValidator } from "./lib/conversationPriority"
import { v } from "convex/values"
import {
  orderBroughtByValidator,
  orderSourceValidator,
} from "./lib/orderOrigin"
import { autopilotTables } from "./lib/tables/autopilot"
import { loyaltyTables } from "./lib/tables/loyalty"
import { instagramCommentsTables } from "./lib/tables/instagramComments"
import { voiceShopTables } from "./lib/tables/voiceShop"
import { workflowShopTables } from "./lib/tables/workflowShop"
import { siteOffersTables } from "./lib/tables/siteOffers"
import { earningsTables } from "./lib/tables/earnings"
import { shopCheckoutTables } from "./lib/tables/shopCheckout"
import { ownerBotTables } from "./lib/tables/ownerBot"
import { telegramChannelTables } from "./lib/tables/telegramChannel"
import { couriersTables } from "./lib/tables/couriers"
import { reviewsTables } from "./lib/tables/reviews"
import { instantShopTables } from "./lib/tables/instantShop"

const defaultSuggestionsValidator = v.object({
  suggestion1: v.optional(v.string()),
  suggestion2: v.optional(v.string()),
  suggestion3: v.optional(v.string()),
})

const helpArticleValidator = v.object({
  title: v.string(),
  excerpt: v.string(),
  body: v.string(),
})

const legacyHelpArticlesValidator = v.object({
  article1: helpArticleValidator,
  article2: helpArticleValidator,
  article3: helpArticleValidator,
})

const helpTopicValidator = v.object({
  title: v.string(),
  excerpt: v.string(),
  articles: v.array(helpArticleValidator),
})

const legacyHelpTopicValidator = v.object({
  title: v.string(),
  excerpt: v.string(),
  articles: legacyHelpArticlesValidator,
})

const legacyHelpTopicsValidator = v.object({
  topic1: legacyHelpTopicValidator,
  topic2: legacyHelpTopicValidator,
  topic3: legacyHelpTopicValidator,
})

const helpTopicsValidator = v.array(helpTopicValidator)

const storedHelpTopicsValidator = v.union(
  helpTopicsValidator,
  legacyHelpTopicsValidator
)

const homeCardValidator = v.object({
  type: v.union(v.literal("topic"), v.literal("article")),
  topicIndex: v.number(),
  articleIndex: v.optional(v.number()),
})

const homeCardsValidator = v.array(homeCardValidator)

const chatSettingsValidator = v.object({
  model: v.optional(v.string()),
})

const openaiRealtimeSettingsValidator = v.object({
  enabled: v.optional(v.boolean()),
  model: v.optional(v.string()),
  voice: v.optional(v.string()),
})

const geminiLiveSettingsValidator = v.object({
  enabled: v.optional(v.boolean()),
  model: v.optional(v.string()),
  voice: v.optional(v.string()),
})

const voiceCallSettingsValidator = v.object({
  autoEndOnGoodbye: v.optional(v.boolean()),
  customGoodbyePhrases: v.optional(v.array(v.string())),
  idleTimeoutSeconds: v.optional(v.number()),
  maxDurationSeconds: v.optional(v.number()),
  /** Unset is on: the shop sells in calls whenever it sells in chats. */
  sellDuringCalls: v.optional(v.boolean()),
})

const aiVoiceConversationProviderValidator = v.union(
  v.literal("openai_realtime"),
  v.literal("gemini_live")
)

const aiVoiceConversationRoleValidator = v.union(
  v.literal("user"),
  v.literal("assistant")
)

const supportChannelValidator = v.union(v.literal("chat"), v.literal("voice"))

const supportSentimentValidator = v.union(
  v.literal("positive"),
  v.literal("neutral"),
  v.literal("negative")
)

const supportUrgencyValidator = v.union(
  v.literal("low"),
  v.literal("medium"),
  v.literal("high")
)

const resolutionSourceValidator = v.union(
  v.literal("ai"),
  v.literal("human"),
  v.literal("voice_ai"),
  v.literal("workflow")
)

const themeValidator = v.object({
  primaryColor: v.optional(v.string()),
  headerGradientStart: v.optional(v.string()),
  headerGradientEnd: v.optional(v.string()),
  userBubbleColor: v.optional(v.string()),
  botBubbleColor: v.optional(v.string()),
  borderRadius: v.optional(v.number()),
  logoUrl: v.optional(v.string()),
  backgroundImageUrl: v.optional(v.string()),
  assistantName: v.optional(v.string()),
  fontFamily: v.optional(
    v.union(
      v.literal("sans"),
      v.literal("serif"),
      v.literal("mono"),
      v.literal("rounded")
    )
  ),
  headerBrandMode: v.optional(
    v.union(v.literal("none"), v.literal("image"), v.literal("text"))
  ),
  headerBannerImageUrl: v.optional(v.string()),
  headerBannerText: v.optional(v.string()),
  headerBannerTextColor: v.optional(v.string()),
  headerBannerAccentColor: v.optional(v.string()),
  headerBannerFont: v.optional(
    v.union(
      v.literal("sans"),
      v.literal("serif"),
      v.literal("mono"),
      v.literal("display")
    )
  ),
  headerBannerStyle: v.optional(
    v.union(v.literal("plain"), v.literal("pill"), v.literal("gradient"))
  ),
})

const appearanceValidator = v.object({
  launcherColor: v.optional(v.string()),
  launcherLabel: v.optional(v.string()),
  voiceLauncherLabel: v.optional(v.string()),
  launcherIcon: v.optional(
    v.union(v.literal("chat"), v.literal("sparkles"), v.literal("question"))
  ),
  launcherIconUrl: v.optional(v.string()),
  launcherPromptEnabled: v.optional(v.boolean()),
  launcherPromptText: v.optional(v.string()),
  launcherPromptDelaySeconds: v.optional(v.number()),
  launcherQuickReplies: v.optional(v.array(v.string())),
  launcherAttention: v.optional(
    v.union(
      v.literal("none"),
      v.literal("pulse"),
      v.literal("bounce"),
      v.literal("wiggle"),
      v.literal("glow")
    )
  ),
  launcherBadgeEnabled: v.optional(v.boolean()),
  animation: v.optional(
    v.union(
      v.literal("slide-up"),
      v.literal("scale"),
      v.literal("fade"),
      v.literal("pop")
    )
  ),
  poweredByText: v.optional(v.string()),
  showPoweredBy: v.optional(v.boolean()),
  showHelpCenter: v.optional(v.boolean()),
  showChatHistoryDownload: v.optional(v.boolean()),
  openingScreen: v.optional(v.union(v.literal("chat"), v.literal("home"))),
  launcherPosition: v.optional(
    v.union(v.literal("bottom-right"), v.literal("bottom-left"))
  ),
  launcherOffsetX: v.optional(v.number()),
  launcherOffsetY: v.optional(v.number()),
  launcherSize: v.optional(v.number()),
  widgetWidth: v.optional(v.number()),
  widgetHeight: v.optional(v.number()),
  autoOpenEnabled: v.optional(v.boolean()),
  autoOpenDelaySeconds: v.optional(v.number()),
  autoOpenFrequency: v.optional(
    v.union(v.literal("session"), v.literal("visitor"), v.literal("always"))
  ),
  notificationSoundEnabled: v.optional(v.boolean()),
  // Visitor image attachments. Off switch lives here so a moderator can revoke
  // uploads for a widget without touching anything the operator side depends on.
  imageUploadsEnabled: v.optional(v.boolean()),
  imageUploadMaxSizeMb: v.optional(v.number()),
  imageUploadMaxPerMessage: v.optional(v.number()),
  imageUploadAiVisionEnabled: v.optional(v.boolean()),
  // Asks the customer how it went once a chat ends. Unset means on.
  ratingsEnabled: v.optional(v.boolean()),
})

// Visitor-facing strings an organization can rewrite without a code change.
const widgetCopyValidator = v.object({
  homeGreeting: v.optional(v.string()),
  homeHeadline: v.optional(v.string()),
  startChatLabel: v.optional(v.string()),
  inputPlaceholder: v.optional(v.string()),
  onlineLabel: v.optional(v.string()),
  talkToHumanLabel: v.optional(v.string()),
})

const widgetSettingsSnapshotValidator = v.object({
  greetMessage: v.string(),
  systemPrompt: v.optional(v.string()),
  enabledToolIds: v.optional(v.array(v.id("assistantTools"))),
  chatSettings: v.optional(chatSettingsValidator),
  defaultSuggestions: defaultSuggestionsValidator,
  helpArticles: v.optional(legacyHelpArticlesValidator),
  helpTopics: v.optional(storedHelpTopicsValidator),
  homeCards: v.optional(homeCardsValidator),
  openaiRealtimeSettings: v.optional(openaiRealtimeSettingsValidator),
  geminiLiveSettings: v.optional(geminiLiveSettingsValidator),
  voiceCallSettings: v.optional(voiceCallSettingsValidator),
  theme: v.optional(themeValidator),
  appearance: v.optional(appearanceValidator),
  widgetCopy: v.optional(widgetCopyValidator),
})

const webhookEventTypeValidator = v.union(
  v.literal("contact_session.created"),
  v.literal("conversation.created"),
  v.literal("conversation.status_changed"),
  v.literal("message.received"),
  v.literal("message.sent"),
  v.literal("workflow.action")
)

const webhookProviderValidator = v.union(
  v.literal("webhook"),
  v.literal("discord"),
  // Keep reading legacy Slack rows until the stored data is migrated.
  v.literal("slack"),
  v.literal("telegram"),
  v.literal("whatsapp")
)

const webhookProviderConfigValidator = v.object({
  telegramBotToken: v.optional(v.string()),
  telegramChatId: v.optional(v.string()),
  whatsappAccessToken: v.optional(v.string()),
  whatsappPhoneNumberId: v.optional(v.string()),
  whatsappRecipientPhone: v.optional(v.string()),
})

const assistantToolTypeValidator = v.union(
  v.literal("query"),
  v.literal("handoff"),
  v.literal("resolve"),
  v.literal("google_sheets"),
  v.literal("google_calendar"),
  v.literal("api_request"),
  v.literal("custom_webhook")
)

const assistantToolParameterValidator = v.object({
  name: v.string(),
  description: v.string(),
  type: v.union(v.literal("string"), v.literal("number"), v.literal("boolean")),
  required: v.boolean(),
})

const assistantToolConfigValidator = v.object({
  knowledgeBaseModel: v.optional(v.string()),
  spreadsheetId: v.optional(v.string()),
  range: v.optional(v.string()),
  operation: v.optional(
    v.union(
      v.literal("lookup"),
      v.literal("append"),
      v.literal("update"),
      v.literal("delete")
    )
  ),
  searchColumns: v.optional(v.array(v.string())),
  valueColumns: v.optional(v.array(v.string())),
  updateColumns: v.optional(v.array(v.string())),
  returnColumns: v.optional(v.array(v.string())),
  matchMode: v.optional(
    v.union(v.literal("contains"), v.literal("exact"), v.literal("equals"))
  ),
  queryStrategy: v.optional(v.union(v.literal("gviz"), v.literal("scan"))),
  headerRow: v.optional(v.number()),
  dataRange: v.optional(v.string()),
  maxLookupRows: v.optional(v.number()),
  maxScanRows: v.optional(v.number()),
  requireUniqueMatch: v.optional(v.boolean()),
  // Google Calendar — reuses `operation` above (lookup = search/list events,
  // append = create, update = update, delete = delete).
  calendarId: v.optional(v.string()),
  url: v.optional(v.string()),
  method: v.optional(v.union(v.literal("GET"), v.literal("POST"))),
  headersJson: v.optional(v.string()),
  bodyTemplate: v.optional(v.string()),
  webhookUrl: v.optional(v.string()),
  webhookMethod: v.optional(v.union(v.literal("GET"), v.literal("POST"))),
})

/**
 * Developer API limit overrides. Every field is optional: an absent value
 * falls through to the level above (key → organization → platform).
 */
const developerApiLimitsValidator = v.object({
  requestsPerMinute: v.optional(v.number()),
  requestsPerDay: v.optional(v.number()),
  writesPerMinute: v.optional(v.number()),
  aiRequestsPerMinute: v.optional(v.number()),
  aiRequestsPerDay: v.optional(v.number()),
  knowledgeImportsPerHour: v.optional(v.number()),
  maxPageSize: v.optional(v.number()),
  maxMessageChars: v.optional(v.number()),
  maxBodyKb: v.optional(v.number()),
})

const workflowDefinitionValidator = v.object({
  schemaVersion: v.number(),
  id: v.optional(v.string()),
  name: v.string(),
  description: v.optional(v.string()),
  nodes: v.array(v.any()),
  edges: v.array(v.any()),
})

const workflowButtonOptionValidator = v.object({
  id: v.string(),
  label: v.string(),
})

const workflowTraceEventValidator = v.object({
  at: v.number(),
  level: v.union(
    v.literal("info"),
    v.literal("step"),
    v.literal("branch"),
    v.literal("wait"),
    v.literal("ai"),
    v.literal("warn"),
    v.literal("error"),
    v.literal("done")
  ),
  nodeId: v.optional(v.string()),
  nodeType: v.optional(v.string()),
  title: v.string(),
  detail: v.optional(v.string()),
})

/* ── AI setup ───────────────────────────────────────────────────────────── */

/** What the crawler and the model worked out about the business. */
const aiSetupSiteProfileValidator = v.object({
  businessName: v.string(),
  /** One or two sentences, in plain language. */
  summary: v.string(),
  industry: v.string(),
  /** BCP-47-ish tags detected on the site, e.g. ["uz", "ru"]. */
  languages: v.array(v.string()),
  /** Things the assistant will be asked about most, drawn from the pages. */
  topics: v.array(v.string()),
  /** Facts worth pinning: phone numbers, addresses, hours. */
  keyFacts: v.array(v.string()),
  /** Questions the site does NOT answer, so the assistant must not guess. */
  gaps: v.array(v.string()),
})

/** One guided question, and the owner's answer to it. */
const aiSetupAnswerValidator = v.object({
  id: v.string(),
  question: v.string(),
  answer: v.string(),
})

const aiSetupToolPlanValidator = v.object({
  name: v.string(),
  description: v.string(),
  type: assistantToolTypeValidator,
  parameters: v.array(assistantToolParameterValidator),
  /** Why this tool suits this business, shown in the review step. */
  rationale: v.string(),
})

const aiSetupKnowledgeDocValidator = v.object({
  title: v.string(),
  body: v.string(),
  sourceUrl: v.optional(v.string()),
})

/** Everything AI setup proposes, before the owner applies any of it. */
const aiSetupPlanValidator = v.object({
  systemPrompt: v.string(),
  greetMessage: v.string(),
  assistantName: v.string(),
  defaultSuggestions: defaultSuggestionsValidator,
  widgetCopy: v.optional(widgetCopyValidator),
  theme: v.optional(themeValidator),
  helpTopics: v.optional(storedHelpTopicsValidator),
  tools: v.array(aiSetupToolPlanValidator),
  knowledgeDocs: v.array(aiSetupKnowledgeDocValidator),
})

/* ── team alerts, learned answers, follow-ups, replays ─────────────────── */

/** The dashboard languages; bot messages and replay notes follow the person. */
const teamLanguageValidator = v.union(
  v.literal("en"),
  v.literal("uz"),
  v.literal("ru")
)

const teamAlertTypeValidator = v.union(
  v.literal("handoff"),
  v.literal("waiting"),
  v.literal("upset"),
  v.literal("lead"),
  v.literal("order"),
  v.literal("digest"),
  v.literal("question"),
  v.literal("test")
)

const teamAlertPreferencesValidator = v.object({
  /** Unset on links made before orders existed, which means on. */
  order: v.optional(v.boolean()),
  handoff: v.boolean(),
  waiting: v.boolean(),
  upset: v.boolean(),
  lead: v.boolean(),
  digest: v.boolean(),
  /** The evening summary. Unset means off: it is asked for, never assumed. */
  daily: v.optional(v.boolean()),
})

/** Where a customer can be written to first: a messaging app, not a website. */
const broadcastChannelValidator = v.union(
  v.literal("telegram"),
  v.literal("instagram"),
  v.literal("whatsapp")
)

const followUpChannelValidator = v.union(
  v.literal("widget"),
  v.literal("telegram"),
  v.literal("instagram"),
  v.literal("whatsapp")
)

/** Bought something, only wrote, or left details without writing. */
const customerStageValidator = v.union(
  v.literal("bought"),
  v.literal("wrote"),
  v.literal("silent")
)

const orderStatusValidator = v.union(
  v.literal("new"),
  v.literal("sent"),
  v.literal("delivered"),
  v.literal("cancelled")
)

const orderUpdateKindValidator = v.union(
  v.literal("sent"),
  v.literal("delivered"),
  v.literal("cancelled")
)
const orderUpdateSettingValidator = v.object({
  enabled: v.boolean(),
  /** Only the owner's own words; a missing language uses Osonflow's text. */
  texts: v.object({
    uz: v.optional(v.string()),
    ru: v.optional(v.string()),
    en: v.optional(v.string()),
  }),
})
/** Why a customer could not be written to. */
const orderUpdateReasonValidator = v.union(
  v.literal("window_closed"),
  v.literal("not_connected"),
  v.literal("left"),
  v.literal("blocked"),
  v.literal("refused"),
  v.literal("unsure")
)
const bookingStatusValidator = v.union(
  v.literal("booked"),
  v.literal("done"),
  v.literal("no_show"),
  v.literal("cancelled")
)

const replayVerdictValidator = v.union(
  v.literal("same"),
  v.literal("better"),
  v.literal("worse"),
  v.literal("different")
)

export default defineSchema({
  ...autopilotTables,
  ...loyaltyTables,
  ...instagramCommentsTables,
  ...voiceShopTables,
  ...workflowShopTables,
  ...siteOffersTables,
  ...earningsTables,
  ...shopCheckoutTables,
  ...ownerBotTables,
  ...telegramChannelTables,
  ...couriersTables,
  ...reviewsTables,
  ...instantShopTables,
  subscriptions: defineTable({
    organizationId: v.string(),
    status: v.string(),
    provider: v.optional(v.union(v.literal("clerk"), v.literal("polar"))),
    polarCustomerId: v.optional(v.string()),
    polarProductId: v.optional(v.string()),
    polarSubscriptionId: v.optional(v.string()),
    currentPeriodEnd: v.optional(v.number()),
    updatedAt: v.optional(v.number()),
  }).index("by_organization_id", ["organizationId"]),
  widgetSettings: defineTable({
    organizationId: v.string(),
    agentId: v.optional(v.string()),
    name: v.optional(v.string()),
    isDefault: v.optional(v.boolean()),
    greetMessage: v.string(),
    systemPrompt: v.optional(v.string()),
    enabledToolIds: v.optional(v.array(v.id("assistantTools"))),
    chatSettings: v.optional(chatSettingsValidator),
    defaultSuggestions: defaultSuggestionsValidator,
    helpArticles: v.optional(legacyHelpArticlesValidator),
    helpTopics: v.optional(storedHelpTopicsValidator),
    homeCards: v.optional(homeCardsValidator),
    openaiRealtimeSettings: v.optional(openaiRealtimeSettingsValidator),
    geminiLiveSettings: v.optional(geminiLiveSettingsValidator),
    voiceCallSettings: v.optional(voiceCallSettingsValidator),
    theme: v.optional(themeValidator),
    appearance: v.optional(appearanceValidator),
    widgetCopy: v.optional(widgetCopyValidator),
    draft: v.optional(widgetSettingsSnapshotValidator),
    publishedVersion: v.optional(v.number()),
    publishedAt: v.optional(v.number()),
    publishedBy: v.optional(v.string()),
    draftUpdatedAt: v.optional(v.number()),
    draftUpdatedBy: v.optional(v.string()),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_organization_id_and_agent_id", ["organizationId", "agentId"]),
  widgetSettingsVersions: defineTable({
    organizationId: v.string(),
    agentId: v.optional(v.string()),
    version: v.number(),
    settings: widgetSettingsSnapshotValidator,
    publishedAt: v.number(),
    publishedBy: v.optional(v.string()),
    action: v.union(
      v.literal("publish"),
      v.literal("rollback"),
      v.literal("bootstrap")
    ),
    sourceVersion: v.optional(v.number()),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_organization_id_and_agent_id", ["organizationId", "agentId"])
    .index("by_organization_id_and_version", ["organizationId", "version"]),
  assistantTools: defineTable({
    organizationId: v.string(),
    name: v.string(),
    description: v.string(),
    type: assistantToolTypeValidator,
    isBuiltin: v.boolean(),
    isEnabled: v.boolean(),
    enabledForChat: v.boolean(),
    enabledForVoice: v.boolean(),
    parameters: v.array(assistantToolParameterValidator),
    config: v.optional(assistantToolConfigValidator),
    sortOrder: v.number(),
    updatedAt: v.number(),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_organization_id_and_name", ["organizationId", "name"]),
  // Binds an uploaded blob to the organization that uploaded it. Convex storage
  // ids carry no tenant information on their own, so ownership is tracked here.
  storageObjects: defineTable({
    storageId: v.id("_storage"),
    organizationId: v.string(),
    uploadedBy: v.optional(v.string()),
    purpose: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_storage_id", ["storageId"])
    .index("by_organization_id", ["organizationId"]),
  // What the business sells. Prices are whole so'm. A product with options
  // (sizes, colours) counts its stock per option; unset stock is not counted.
  products: defineTable({
    organizationId: v.string(),
    name: v.string(),
    description: v.optional(v.string()),
    price: v.number(),
    stock: v.optional(v.number()),
    options: v.optional(
      v.array(v.object({ name: v.string(), stock: v.optional(v.number()) }))
    ),
    imageStorageId: v.optional(v.id("_storage")),
    /** Products the assistant may suggest together with this one. */
    goesWith: v.optional(v.array(v.id("products"))),
    /**
     * Set only while a sale is on: what it costs without the sale. `price` is
     * always what is charged right now, so nothing that sells has to know.
     */
    regularPrice: v.optional(v.number()),
    /** When `price` goes back to `regularPrice`. Unset: when the owner says. */
    saleEndsAt: v.optional(v.number()),
    /** Published reviews, added up. */
    ratingSum: v.optional(v.number()),
    ratingCount: v.optional(v.number()),
    isActive: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_organization_id_and_active", [
      "organizationId",
      "isActive",
      "createdAt",
    ]),
  // The public page at /shop/<slug>. No row, or `isPublished` false, is a 404.
  shopPages: defineTable({
    organizationId: v.string(),
    slug: v.string(),
    name: v.string(),
    /** For visitors and link previews whose own language is not known. */
    language: teamLanguageValidator,
    isPublished: v.boolean(),
    /** When it first went live. Until then its address can be given back. */
    publishedAt: v.optional(v.number()),
    updatedAt: v.number(),
  }).index("by_organization_id", ["organizationId"]),
  // Every address a business has had, the current one included. An old one
  // stays theirs and leads to the new page, because it may be on a printed
  // QR code.
  shopAddresses: defineTable({
    slug: v.string(),
    organizationId: v.string(),
    createdAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_organization_id", ["organizationId"]),
  shopSettings: defineTable({
    organizationId: v.string(),
    /** Whether the assistant may sell. Unset row: yes, once there are products. */
    takesOrders: v.boolean(),
    deliveryFee: v.optional(v.number()),
    freeDeliveryFrom: v.optional(v.number()),
    /** Where and how fast they deliver, in the owner's words. */
    deliveryNote: v.optional(v.string()),
    /** Paying monthly, on the owner's own terms; see lib/monthly.ts. */
    monthly: v.optional(
      v.object({
        isOn: v.boolean(),
        plans: v.array(v.object({ months: v.number(), markup: v.number() })),
        minOrder: v.optional(v.number()),
        note: v.optional(v.string()),
      })
    ),
    /** When a sale last started or ended: chats may still quote its price. */
    lastSaleAt: v.optional(v.number()),
    /** Normal prices raised in the last days, so no sale can start on them. */
    raisedPrices: v.optional(
      v.array(
        v.object({
          productId: v.id("products"),
          price: v.number(),
          at: v.number(),
        })
      )
    ),
    updatedAt: v.number(),
  }).index("by_organization_id", ["organizationId"]),
  // Codes a customer types in the chat to pay less. `key` is the code folded to
  // one spelling (see lib/promos.ts) and is what makes it unique. The two
  // counters move in the same transaction as the order they count.
  promoCodes: defineTable({
    organizationId: v.string(),
    code: v.string(),
    key: v.string(),
    kind: v.union(v.literal("percent"), v.literal("fixed")),
    /** 1 to 100 for a percent, whole so'm for a fixed amount. */
    value: v.number(),
    /** Judged on the goods before the discount. */
    minOrder: v.optional(v.number()),
    /** The first moment it no longer works. */
    endsAt: v.optional(v.number()),
    maxUses: v.optional(v.number()),
    oncePerCustomer: v.boolean(),
    isActive: v.boolean(),
    usedCount: v.number(),
    soldTotal: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
    /** Won on a website offer's wheel: one person's, not the owner's. */
    fromOfferId: v.optional(v.id("siteOffers")),
  })
    .index("by_organization_id_and_key", ["organizationId", "key"])
    .index("by_organization_id_and_is_active", ["organizationId", "isActive"])
    .index("by_organization_id_and_from_offer_id_and_is_active", [
      "organizationId",
      "fromOfferId",
      "isActive",
    ]),
  // Paid in cash on delivery, so "delivered" also means paid. Lines keep the
  // name and price they were sold at; later edits to a product leave them be.
  orders: defineTable({
    organizationId: v.string(),
    number: v.number(),
    status: orderStatusValidator,
    items: v.array(
      v.object({
        productId: v.id("products"),
        name: v.string(),
        option: v.optional(v.string()),
        price: v.number(),
        quantity: v.number(),
      })
    ),
    subtotal: v.number(),
    /** Set together when the customer used a promo code. */
    promoCodeId: v.optional(v.id("promoCodes")),
    promoCode: v.optional(v.string()),
    discount: v.optional(v.number()),
    deliveryFee: v.number(),
    total: v.number(),
    customerName: v.string(),
    phone: v.string(),
    address: v.string(),
    note: v.optional(v.string()),
    /**
     * The customer asked to pay monthly. Only a request for the team to agree
     * with them: `total` stays the cash total.
     */
    monthlyAsk: v.optional(
      v.object({ months: v.number(), perMonth: v.number() })
    ),
    channel: followUpChannelValidator,
    conversationId: v.id("conversations"),
    contactSessionId: v.id("contactSessions"),
    cancelledBy: v.optional(v.union(v.literal("customer"), v.literal("team"))),
    /** Whose order it is, and what it currently adds to their total spent. */
    customerId: v.optional(v.id("customers")),
    customerCounted: v.optional(v.number()),
    /** Where the customer placed it. Unset: in a chat with the assistant. */
    source: v.optional(orderSourceValidator),
    /** What brought them back or in, when Osonflow can tell. */
    broughtBy: v.optional(orderBroughtByValidator),
    /** Cashback spent on this order, already taken off `total`. */
    bonusUsed: v.optional(v.number()),
    /** Cashback this order put on the customer's balance once delivered. */
    bonusEarned: v.optional(v.number()),
    /** Who is taking it to the customer. */
    courierId: v.optional(v.id("couriers")),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_customer_id", ["customerId", "createdAt"])
    .index("by_organization_id_and_number", ["organizationId", "number"])
    .index("by_organization_id_and_status", ["organizationId", "status"])
    .index("by_courier_id_and_status", ["courierId", "status"])
    .index("by_organization_id_and_created_at", ["organizationId", "createdAt"])
    .index("by_contact_session_id", ["contactSessionId"])
    .index("by_promo_code_id_and_phone", ["promoCodeId", "phone"])
    .index("by_promo_code_id_and_contact_session_id", [
      "promoCodeId",
      "contactSessionId",
    ])
    .index("by_conversation_id", ["conversationId"]),
  // What a customer is told, in their chat, when the team moves their order.
  orderUpdateSettings: defineTable({
    organizationId: v.string(),
    sent: orderUpdateSettingValidator,
    delivered: orderUpdateSettingValidator,
    cancelled: orderUpdateSettingValidator,
    updatedAt: v.number(),
    updatedBy: v.optional(v.string()),
  }).index("by_organization_id", ["organizationId"]),
  // One row per order and kind of update, which is what keeps a customer from
  // hearing the same news twice.
  orderUpdates: defineTable({
    organizationId: v.string(),
    orderId: v.id("orders"),
    kind: orderUpdateKindValidator,
    status: v.union(
      v.literal("waiting"),
      v.literal("sending"),
      v.literal("sent"),
      /** Tried once; it did not arrive, or nobody can say that it did. */
      v.literal("failed"),
      /** Not tried: the channel would not have allowed it. */
      v.literal("skipped"),
      /** A person called the customer instead. */
      v.literal("told")
    ),
    reason: v.optional(orderUpdateReasonValidator),
    error: v.optional(v.string()),
    text: v.optional(v.string()),
    channel: followUpChannelValidator,
    /** Counts the taps, so only the run of the last one goes through. */
    attempt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_order_id_and_kind", ["orderId", "kind"])
    .index("by_organization_id_and_status_and_updated_at", [
      "organizationId",
      "status",
      "updatedAt",
    ]),
  /**
   * One row per person a business deals with, so the Customers page never has
   * to add up chats and orders to draw a list. People are told apart by phone
   * number; someone who never gave one stands on their own contact. Kept by
   * `lib/customerStore.ts` and by nothing else.
   */
  customers: defineTable({
    organizationId: v.string(),
    /** "phone:+998901234567", or "contact:<id>" without a phone. */
    key: v.string(),
    phone: v.optional(v.string()),
    /** As they introduced themselves, newest order first. */
    name: v.string(),
    nameFromOrderAt: v.optional(v.number()),
    /** What the team calls them; wins over `name`. */
    teamName: v.optional(v.string()),
    email: v.optional(v.string()),
    handle: v.optional(v.string()),
    channel: followUpChannelValidator,
    tags: v.array(v.string()),
    /** For the team only. Never shown to the assistant or the customer. */
    note: v.optional(v.string()),
    /** Orders that were not cancelled, and their sum. */
    orderCount: v.number(),
    totalSpent: v.number(),
    lastWroteAt: v.optional(v.number()),
    firstSeenAt: v.number(),
    lastActiveAt: v.number(),
    stage: customerStageValidator,
    searchText: v.string(),
    updatedAt: v.number(),
  })
    .index("by_organization_id_and_key", ["organizationId", "key"])
    .index("by_organization_id_and_last_active_at", [
      "organizationId",
      "lastActiveAt",
    ])
    .index("by_organization_id_and_stage_and_last_active_at", [
      "organizationId",
      "stage",
      "lastActiveAt",
    ])
    .searchIndex("search_text", {
      searchField: "searchText",
      filterFields: ["organizationId"],
    }),
  /** Which chats belong to a customer. A contact is only ever one person's. */
  customerContacts: defineTable({
    organizationId: v.string(),
    customerId: v.id("customers"),
    contactSessionId: v.id("contactSessions"),
  })
    .index("by_customer_id", ["customerId"])
    .index("by_contact_session_id", ["contactSessionId"]),
  /** A customer's tag, with what the list sorts and filters by copied in. */
  customerTags: defineTable({
    organizationId: v.string(),
    customerId: v.id("customers"),
    key: v.string(),
    label: v.string(),
    lastActiveAt: v.number(),
    stage: customerStageValidator,
  })
    .index("by_customer_id", ["customerId"])
    .index("by_organization_id_and_key_and_last_active_at", [
      "organizationId",
      "key",
      "lastActiveAt",
    ])
    .index("by_organization_id_and_key_and_stage_and_last_active_at", [
      "organizationId",
      "key",
      "stage",
      "lastActiveAt",
    ]),
  /**
   * Written the first time a business opens Customers. Until then nothing
   * keeps customer rows for it; from then on it also tracks how far reading
   * its existing orders and contacts has come.
   */
  customerSync: defineTable({
    organizationId: v.string(),
    phase: v.union(
      v.literal("orders"),
      v.literal("contacts"),
      v.literal("done")
    ),
    cursor: v.union(v.string(), v.null()),
    /** Which batch is next, so a batch that runs twice counts once. */
    step: v.number(),
    updatedAt: v.number(),
  }).index("by_organization_id", ["organizationId"]),
  // What customers can book a time for. Unset price means it is not stated.
  services: defineTable({
    organizationId: v.string(),
    name: v.string(),
    minutes: v.number(),
    price: v.optional(v.number()),
    description: v.optional(v.string()),
    isActive: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_organization_id", ["organizationId"]),
  // Times are Tashkent time; see lib/bookingTimes.ts for what the fields mean.
  bookingSettings: defineTable({
    organizationId: v.string(),
    /** Whether the assistant may book. Off until the owner switches it on. */
    takesBookings: v.boolean(),
    hours: v.array(
      v.object({ day: v.number(), open: v.number(), close: v.number() })
    ),
    closedDates: v.array(v.string()),
    capacity: v.number(),
    noticeMinutes: v.number(),
    daysAhead: v.number(),
    /** A pause every open day, in minutes after midnight. */
    breakTime: v.optional(v.object({ start: v.number(), end: v.number() })),
    /** Tell customers when the team moves or cancels. Unset: yes. */
    tellsChanges: v.optional(v.boolean()),
    /** Minutes before a visit to remind the customer. 0: never. Unset: 120. */
    remindMinutes: v.optional(v.number()),
    updatedAt: v.number(),
  }).index("by_organization_id", ["organizationId"]),
  // The service is copied in, so later edits to it leave a booking as agreed.
  bookings: defineTable({
    organizationId: v.string(),
    number: v.number(),
    status: bookingStatusValidator,
    serviceId: v.id("services"),
    serviceName: v.string(),
    price: v.optional(v.number()),
    minutes: v.number(),
    start: v.number(),
    end: v.number(),
    customerName: v.string(),
    phone: v.string(),
    note: v.optional(v.string()),
    /** `team` is one a team member wrote down, after a phone call say. */
    channel: v.union(followUpChannelValidator, v.literal("team")),
    conversationId: v.optional(v.id("conversations")),
    contactSessionId: v.optional(v.id("contactSessions")),
    cancelledBy: v.optional(v.union(v.literal("customer"), v.literal("team"))),
    /** Where it was before the customer moved it. */
    movedFrom: v.optional(v.number()),
    /** Set when a customer did something nobody on the team has seen yet. */
    isUnseen: v.optional(v.boolean()),
    /** The last thing the customer was to be told, and how that went. */
    notice: v.optional(
      v.object({
        kind: v.union(
          v.literal("moved"),
          v.literal("cancelled"),
          v.literal("restored"),
          v.literal("reminder")
        ),
        status: v.union(
          v.literal("waiting"),
          v.literal("sending"),
          v.literal("sent"),
          v.literal("failed"),
          v.literal("skipped"),
          v.literal("told")
        ),
        reason: v.optional(orderUpdateReasonValidator),
        error: v.optional(v.string()),
        text: v.optional(v.string()),
        /** Counts the taps, so only the run of the last one goes through. */
        attempt: v.number(),
        at: v.number(),
      })
    ),
    /** The start the customer last heard of, once the team has changed it. */
    customerKnows: v.optional(v.number()),
    /** The start a reminder already went out for. */
    remindedFor: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_organization_id_and_number", ["organizationId", "number"])
    .index("by_organization_id_and_start", ["organizationId", "start"])
    .index("by_organization_id_and_is_unseen", ["organizationId", "isUnseen"])
    .index("by_contact_session_id", ["contactSessionId"]),
  // An image sent inside a conversation, by a visitor or by an operator.
  //
  // Attachments live beside the thread rather than inside the agent message
  // content: keeping image parts out of the stored transcript means the model
  // context stays text-only, so an old screenshot is not re-uploaded to the LLM
  // on every subsequent turn. `accessKey` is the unguessable half of the serving
  // URL — the blob is never handed out as a raw Convex storage URL, so deleting
  // this row revokes access to the image everywhere.
  chatAttachments: defineTable({
    organizationId: v.string(),
    conversationId: v.id("conversations"),
    threadId: v.string(),
    storageId: v.id("_storage"),
    // Unset until the attachment is sent; a message id binds it to a bubble.
    messageId: v.optional(v.string()),
    source: v.union(v.literal("contact"), v.literal("operator")),
    contactSessionId: v.optional(v.id("contactSessions")),
    operatorId: v.optional(v.string()),
    filename: v.string(),
    mediaType: v.string(),
    size: v.number(),
    width: v.optional(v.number()),
    height: v.optional(v.number()),
    /** Length of a voice message, as measured while it was recorded. */
    durationSeconds: v.optional(v.number()),
    accessKey: v.string(),
    createdAt: v.number(),
  })
    .index("by_storage_id", ["storageId"])
    .index("by_conversation_id", ["conversationId"])
    .index("by_conversation_id_and_message_id", ["conversationId", "messageId"])
    .index("by_message_id", ["messageId"]),
  plugins: defineTable({
    organizationId: v.string(),
    service: v.union(
      v.literal("openai_realtime"),
      v.literal("gemini_live"),
      v.literal("google_sheets"),
      v.literal("google_calendar")
    ),
    secretName: v.string(),
    secretValue: v.optional(v.string()),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_organization_id_and_service", ["organizationId", "service"]),
  integrationWebhooks: defineTable({
    organizationId: v.string(),
    url: v.string(),
    description: v.optional(v.string()),
    provider: v.optional(webhookProviderValidator),
    providerConfig: v.optional(webhookProviderConfigValidator),
    signingSecret: v.string(),
    isEnabled: v.boolean(),
    eventTypes: v.array(webhookEventTypeValidator),
    createdBy: v.optional(v.string()),
    updatedAt: v.number(),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_organization_id_and_enabled", ["organizationId", "isEnabled"]),
  webhookDeliveries: defineTable({
    organizationId: v.string(),
    webhookId: v.id("integrationWebhooks"),
    eventId: v.string(),
    eventType: webhookEventTypeValidator,
    targetUrl: v.string(),
    status: v.union(v.literal("success"), v.literal("failed")),
    attempt: v.number(),
    responseStatus: v.optional(v.number()),
    responseBody: v.optional(v.string()),
    error: v.optional(v.string()),
    payload: v.optional(v.any()),
    durationMs: v.optional(v.number()),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_webhook_id", ["webhookId"]),
  telegramIntegrations: defineTable({
    organizationId: v.string(),
    botToken: v.string(),
    botId: v.number(),
    botUsername: v.optional(v.string()),
    botFirstName: v.optional(v.string()),
    webhookSecret: v.string(),
    webhookUrl: v.optional(v.string()),
    /** The webhook is known to deliver button taps, not only messages. */
    acceptsTaps: v.optional(v.boolean()),
    isEnabled: v.boolean(),
    status: v.union(
      v.literal("connected"),
      v.literal("needs_webhook_url"),
      v.literal("error")
    ),
    setupError: v.optional(v.string()),
    lastWebhookAt: v.optional(v.number()),
    createdBy: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_webhook_secret", ["webhookSecret"]),
  telegramContacts: defineTable({
    organizationId: v.string(),
    integrationId: v.id("telegramIntegrations"),
    chatId: v.string(),
    userId: v.optional(v.string()),
    username: v.optional(v.string()),
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    contactSessionId: v.id("contactSessions"),
    activeConversationId: v.optional(v.id("conversations")),
    lastMessageAt: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_integration_id_and_chat_id", ["integrationId", "chatId"])
    .index("by_contact_session_id", ["contactSessionId"]),
  instagramIntegrations: defineTable({
    organizationId: v.string(),
    accessToken: v.string(),
    instagramUserId: v.string(),
    username: v.optional(v.string()),
    webhookSecret: v.string(),
    verifyToken: v.string(),
    webhookUrl: v.optional(v.string()),
    isEnabled: v.boolean(),
    status: v.union(
      v.literal("connected"),
      v.literal("needs_webhook_url"),
      v.literal("error")
    ),
    setupError: v.optional(v.string()),
    lastWebhookAt: v.optional(v.number()),
    createdBy: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_webhook_secret", ["webhookSecret"])
    .index("by_instagram_user_id", ["instagramUserId"]),
  instagramOAuthStates: defineTable({
    organizationId: v.string(),
    actorId: v.optional(v.string()),
    state: v.string(),
    expiresAt: v.number(),
    createdAt: v.number(),
  })
    .index("by_state", ["state"])
    .index("by_organization_id", ["organizationId"]),
  googleSheetsOAuthStates: defineTable({
    organizationId: v.string(),
    actorId: v.optional(v.string()),
    state: v.string(),
    expiresAt: v.number(),
    createdAt: v.number(),
  })
    .index("by_state", ["state"])
    .index("by_organization_id", ["organizationId"]),
  googleCalendarOAuthStates: defineTable({
    organizationId: v.string(),
    actorId: v.optional(v.string()),
    state: v.string(),
    expiresAt: v.number(),
    createdAt: v.number(),
  })
    .index("by_state", ["state"])
    .index("by_organization_id", ["organizationId"]),
  instagramContacts: defineTable({
    organizationId: v.string(),
    integrationId: v.id("instagramIntegrations"),
    senderId: v.string(),
    username: v.optional(v.string()),
    fullName: v.optional(v.string()),
    profilePicUrl: v.optional(v.string()),
    followerCount: v.optional(v.number()),
    contactSessionId: v.id("contactSessions"),
    activeConversationId: v.optional(v.id("conversations")),
    lastMessageAt: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_integration_id_and_sender_id", ["integrationId", "senderId"])
    .index("by_contact_session_id", ["contactSessionId"]),
  whatsappIntegrations: defineTable({
    organizationId: v.string(),
    accessToken: v.string(),
    phoneNumberId: v.string(),
    businessAccountId: v.optional(v.string()),
    displayPhoneNumber: v.optional(v.string()),
    verifiedName: v.optional(v.string()),
    webhookSecret: v.string(),
    verifyToken: v.string(),
    webhookUrl: v.optional(v.string()),
    isEnabled: v.boolean(),
    status: v.union(
      v.literal("connected"),
      v.literal("needs_webhook_url"),
      v.literal("error")
    ),
    setupError: v.optional(v.string()),
    lastWebhookAt: v.optional(v.number()),
    createdBy: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_webhook_secret", ["webhookSecret"])
    .index("by_phone_number_id", ["phoneNumberId"]),
  whatsappContacts: defineTable({
    organizationId: v.string(),
    integrationId: v.id("whatsappIntegrations"),
    waId: v.string(),
    profileName: v.optional(v.string()),
    contactSessionId: v.id("contactSessions"),
    activeConversationId: v.optional(v.id("conversations")),
    lastMessageAt: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_integration_id_and_wa_id", ["integrationId", "waId"])
    .index("by_contact_session_id", ["contactSessionId"]),
  conversations: defineTable({
    threadId: v.string(),
    organizationId: v.string(),
    agentId: v.optional(v.string()),
    contactSessionId: v.id("contactSessions"),
    status: v.union(
      v.literal("unresolved"),
      v.literal("escalated"),
      v.literal("resolved")
    ),
    isArchived: v.optional(v.boolean()),
    assignedToId: v.optional(v.union(v.string(), v.null())),
    assignedToName: v.optional(v.union(v.string(), v.null())),
    assignedAt: v.optional(v.union(v.number(), v.null())),
    contactLastReadAt: v.optional(v.number()),
    operatorLastReadAt: v.optional(v.number()),
    lastCustomerMessageAt: v.optional(v.union(v.number(), v.null())),
    lastOperatorMessageAt: v.optional(v.union(v.number(), v.null())),
    unreadForContactCount: v.optional(v.number()),
    unreadForOperatorCount: v.optional(v.number()),
    firstCustomerMessageAt: v.optional(v.union(v.number(), v.null())),
    firstHumanResponseAt: v.optional(v.union(v.number(), v.null())),
    escalatedAt: v.optional(v.union(v.number(), v.null())),
    resolvedAt: v.optional(v.union(v.number(), v.null())),
    resolutionSource: v.optional(v.union(resolutionSourceValidator, v.null())),
    /**
     * Which surface produced this conversation. A workflow conversation is a
     * different product: it runs a published flow, never attaches assistant
     * tools, and is filtered separately in the operator inbox.
     */
    source: v.optional(
      v.union(v.literal("workflow"), v.literal("widget"))
    ),
    /** The workflow that was live when the conversation started. */
    workflowId: v.optional(v.id("workflows")),
    /** Set by an operator to triage the inbox; unset means not yet triaged. */
    priority: v.optional(v.union(conversationPriorityValidator, v.null())),
    /** When a Telegram customer was asked how it went; they are asked once. */
    ratingAskedAt: v.optional(v.number()),
    /**
     * The last order total handed to the assistant in a chat where a promo code
     * came up. The customer has to agree to this one, not an earlier total.
     */
    promoQuote: v.optional(
      v.object({
        total: v.number(),
        turn: v.number(),
        promoCode: v.optional(v.string()),
      })
    ),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_organization_id_and_source", ["organizationId", "source"])
    .index("by_contact_session_id", ["contactSessionId"])
    .index("by_thread_id", ["threadId"])
    .index("by_status_and_organization_id", ["status", "organizationId"])
    .index("by_organization_id_and_assigned_to", [
      "organizationId",
      "assignedToId",
    ])
    .index("by_status_and_organization_id_and_assigned_to", [
      "status",
      "organizationId",
      "assignedToId",
    ]),

  // How a customer said a finished conversation went, one row per conversation.
  conversationRatings: defineTable({
    organizationId: v.string(),
    conversationId: v.id("conversations"),
    contactSessionId: v.id("contactSessions"),
    score: v.union(v.literal("bad"), v.literal("okay"), v.literal("good")),
    comment: v.optional(v.string()),
    /** "team" once a person has replied in the conversation. */
    answeredBy: v.union(v.literal("assistant"), v.literal("team")),
    channel: v.union(
      v.literal("widget"),
      v.literal("telegram"),
      v.literal("instagram"),
      v.literal("whatsapp")
    ),
    createdAt: v.number(),
  })
    .index("by_conversation_id", ["conversationId"])
    .index("by_organization_id_and_created_at", ["organizationId", "createdAt"])
    .index("by_organization_id_and_score_and_created_at", [
      "organizationId",
      "score",
      "createdAt",
    ]),

  aiReplyCache: defineTable({
    organizationId: v.string(),
    cacheKey: v.string(),
    systemPromptKey: v.string(),
    model: v.string(),
    sourcePrompt: v.string(),
    answer: v.string(),
    // The tool roster the answer was produced under. An entry is only replayed
    // while that roster is unchanged, so enabling or editing a tool retires the
    // answers it could have influenced.
    toolsFingerprint: v.optional(v.string()),
    sourceThreadId: v.optional(v.string()),
    semanticEntryId: v.optional(v.string()),
    semanticIndexedAt: v.optional(v.number()),
    hitCount: v.number(),
    createdAt: v.number(),
    updatedAt: v.number(),
    lastUsedAt: v.number(),
  })
    .index("by_organization_id_and_cache_key", ["organizationId", "cacheKey"])
    .index("by_organization_id_and_last_used_at", [
      "organizationId",
      "lastUsedAt",
    ]),

  savedReplies: defineTable({
    organizationId: v.string(),
    title: v.string(),
    body: v.string(),
    category: v.optional(v.string()),
    usageCount: v.number(),
    updatedAt: v.number(),
    createdBy: v.optional(v.string()),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_organization_id_and_usage_count", [
      "organizationId",
      "usageCount",
    ]),

  workflows: defineTable({
    organizationId: v.string(),
    name: v.string(),
    description: v.optional(v.string()),
    definition: workflowDefinitionValidator,
    publishedDefinition: v.optional(workflowDefinitionValidator),
    isActive: v.optional(v.boolean()),
    publishedAt: v.optional(v.number()),
    publishedBy: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
    createdBy: v.optional(v.string()),
    updatedBy: v.optional(v.string()),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_organization_id_and_active", ["organizationId", "isActive"])
    .index("by_organization_id_and_updated_at", [
      "organizationId",
      "updatedAt",
    ]),

  workflowSessions: defineTable({
    organizationId: v.string(),
    workflowId: v.id("workflows"),
    conversationId: v.id("conversations"),
    contactSessionId: v.id("contactSessions"),
    status: v.union(
      v.literal("active"),
      v.literal("waiting"),
      v.literal("ended")
    ),
    currentNodeId: v.optional(v.union(v.string(), v.null())),
    pendingNodeId: v.optional(v.union(v.string(), v.null())),
    pendingButtons: v.optional(v.array(workflowButtonOptionValidator)),
    /** What kind of user input the runtime is blocked on. */
    waitingMode: v.optional(
      v.union(
        v.literal("buttons"),
        v.literal("capture"),
        v.literal("choice"),
        v.literal("ai_turn")
      )
    ),
    pendingCaptureKey: v.optional(v.string()),
    pendingPrompt: v.optional(v.string()),
    /** AI step currently executing via scheduled action. */
    pendingAiNodeId: v.optional(v.union(v.string(), v.null())),
    /**
     * Node id of a non-AI step currently executing out of band (API,
     * JavaScript, Tool). Named for the API block that introduced it.
     */
    pendingApiNodeId: v.optional(v.union(v.string(), v.null())),
    /**
     * Component call stack. Each frame records the workflow to return to and
     * the Component block to continue past. Empty at the top level.
     */
    callStack: v.optional(
      v.array(
        v.object({
          workflowId: v.id("workflows"),
          returnNodeId: v.string(),
          /** Step index of the Component block inside its caller, if any. */
          returnStepIndex: v.optional(v.number()),
        })
      )
    ),
    /** Workflow whose graph is executing now; defaults to workflowId. */
    activeWorkflowId: v.optional(v.id("workflows")),
    /**
     * Step index inside a Block that the run is paused on. Blocks hold an
     * ordered step list, so pendingNodeId alone cannot say where to resume.
     */
    pendingStepIndex: v.optional(v.number()),
    /** Which kind of out-of-band step pendingApiNodeId refers to. */
    pendingActionKind: v.optional(
      v.union(
        v.literal("api"),
        v.literal("javascript"),
        v.literal("tool"),
        v.literal("function")
      )
    ),
    /** Ring-buffer of recent runtime events for debugging published flows. */
    executionTrace: v.optional(v.array(workflowTraceEventValidator)),
    /**
     * How many times the run entered each node, keyed by node id. The trace
     * above is capped at the most recent events, so a long conversation drops
     * its early steps; these counters never do, which is why the canvas
     * heatmap reads them rather than replaying the trace.
     */
    nodeVisits: v.optional(v.record(v.string(), v.number())),
    /**
     * Last node the run actually executed. `currentNodeId` is cleared when a
     * run finishes, so it cannot answer "where did this conversation stop?".
     */
    lastNodeId: v.optional(v.string()),
    /**
     * Whether the run left through an End step. Distinguishes a flow that
     * completed from one that stalled, escalated, or hit an error, which is
     * the difference between a healthy node and a drop-off on the heatmap.
     */
    reachedEnd: v.optional(v.boolean()),
    /** Where a Products or Take an order step is while it asks its questions. */
    shopStep: v.optional(v.any()),
    /** A Wait step that is running. Cleared the moment anything else happens. */
    wait: v.optional(
      v.object({
        nodeId: v.string(),
        startedAt: v.number(),
        until: v.number(),
        jobId: v.id("_scheduled_functions"),
        /** Where its two paths led, in case a new version drops the step. */
        overTarget: v.optional(v.string()),
        wroteTarget: v.optional(v.string()),
      })
    ),
    /** Waits that ran out since the customer last wrote. */
    unansweredWaits: v.optional(v.number()),
    /** Split steps this conversation went through, to note what came of it. */
    splits: v.optional(v.array(v.id("workflowSplits"))),
    variables: v.any(),
    startedAt: v.number(),
    updatedAt: v.number(),
    endedAt: v.optional(v.number()),
  })
    .index("by_conversation_id", ["conversationId"])
    .index("by_contact_session_id", ["contactSessionId"])
    .index("by_organization_id", ["organizationId"])
    .index("by_workflow_id_and_started_at", ["workflowId", "startedAt"]),

  workflowPresence: defineTable({
    organizationId: v.string(),
    workflowId: v.id("workflows"),
    userId: v.string(),
    name: v.string(),
    initials: v.string(),
    imageUrl: v.optional(v.string()),
    color: v.string(),
    cursorX: v.optional(v.number()),
    cursorY: v.optional(v.number()),
    selectedNodeId: v.optional(v.string()),
    lastSeenAt: v.number(),
  })
    .index("by_workflow_id", ["workflowId"])
    .index("by_workflow_id_and_user_id", ["workflowId", "userId"]),

  contactSessions: defineTable({
    name: v.string(),
    email: v.string(),
    organizationId: v.string(),
    expiresAt: v.number(),
    isAnonymous: v.optional(v.boolean()),
    // Ordered or left a phone or email: recognised for longer.
    isRemembered: v.optional(v.boolean()),
    metadata: v.optional(
      v.object({
        userAgent: v.optional(v.string()),
        language: v.optional(v.string()),
        languages: v.optional(v.string()),
        platform: v.optional(v.string()),
        vendor: v.optional(v.string()),
        telegramUserId: v.optional(v.string()),
        telegramUsername: v.optional(v.string()),
        telegramLanguageCode: v.optional(v.string()),
        instagramUserId: v.optional(v.string()),
        instagramUsername: v.optional(v.string()),
        instagramFullName: v.optional(v.string()),
        instagramProfilePic: v.optional(v.string()),
        instagramFollowerCount: v.optional(v.number()),
        instagramAccountId: v.optional(v.string()),
        whatsappPhoneNumber: v.optional(v.string()),
        whatsappProfileName: v.optional(v.string()),
        whatsappPhoneNumberId: v.optional(v.string()),
        whatsappBusinessAccountId: v.optional(v.string()),
        screenResolution: v.optional(v.string()),
        viewportSize: v.optional(v.string()),
        timezone: v.optional(v.string()),
        timezoneOffset: v.optional(v.number()),
        cookieEnabled: v.optional(v.boolean()),
        referrer: v.optional(v.string()),
        currentUrl: v.optional(v.string()),
        source: v.optional(v.string()),
        visitorId: v.optional(v.string()),
      })
    ),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_expires_at", ["expiresAt"]),

  aiVoiceConversations: defineTable({
    organizationId: v.string(),
    contactSessionId: v.id("contactSessions"),
    provider: aiVoiceConversationProviderValidator,
    status: v.optional(
      v.union(
        v.literal("unresolved"),
        v.literal("escalated"),
        v.literal("resolved")
      )
    ),
    linkedConversationId: v.optional(v.id("conversations")),
    lastActivityAt: v.number(),
    endedAt: v.optional(v.number()),
    lastMessagePreview: v.optional(v.string()),
    lastMessageRole: v.optional(aiVoiceConversationRoleValidator),
    operatorLastReadAt: v.optional(v.number()),
    unreadForOperatorCount: v.optional(v.number()),
    escalatedAt: v.optional(v.union(v.number(), v.null())),
    resolvedAt: v.optional(v.union(v.number(), v.null())),
    resolutionSource: v.optional(v.union(resolutionSourceValidator, v.null())),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_contact_session_id", ["contactSessionId"])
    .index("by_organization_id_and_last_activity_at", [
      "organizationId",
      "lastActivityAt",
    ]),

  aiVoiceConversationMessages: defineTable({
    conversationId: v.id("aiVoiceConversations"),
    role: aiVoiceConversationRoleValidator,
    text: v.string(),
  }).index("by_conversation_id", ["conversationId"]),

  conversationInsights: defineTable({
    organizationId: v.string(),
    channel: supportChannelValidator,
    conversationId: v.optional(v.id("conversations")),
    aiVoiceConversationId: v.optional(v.id("aiVoiceConversations")),
    contactSessionId: v.id("contactSessions"),
    status: v.union(
      v.literal("unresolved"),
      v.literal("escalated"),
      v.literal("resolved")
    ),
    intent: v.string(),
    sentiment: supportSentimentValidator,
    urgency: supportUrgencyValidator,
    language: v.optional(v.string()),
    summary: v.string(),
    isUnanswered: v.boolean(),
    unansweredQuestion: v.optional(v.string()),
    wasEscalated: v.boolean(),
    wasResolved: v.boolean(),
    resolutionSource: v.optional(resolutionSourceValidator),
    firstHumanResponseMs: v.optional(v.number()),
    humanSavedMinutes: v.number(),
    lastAnalyzedAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_organization_id_and_updated_at", ["organizationId", "updatedAt"])
    .index("by_conversation_id", ["conversationId"])
    .index("by_ai_voice_conversation_id", ["aiVoiceConversationId"]),

  // Whether an organization has been through the first-run guide. A new team
  // is walked through setup at /start instead of being dropped into analytics,
  // and this row is what stops that from happening twice.
  organizationOnboarding: defineTable({
    organizationId: v.string(),
    startedAt: v.number(),
    completedAt: v.optional(v.number()),
    skippedAt: v.optional(v.number()),
    actorId: v.optional(v.string()),
  }).index("by_organization_id", ["organizationId"]),
  customerMemories: defineTable({
    organizationId: v.string(),
    email: v.string(),
    name: v.optional(v.string()),
    summary: v.string(),
    preferredLanguage: v.optional(v.string()),
    recentIntents: v.array(v.string()),
    notableFacts: v.array(v.string()),
    issueHistory: v.array(
      v.object({
        channel: supportChannelValidator,
        intent: v.string(),
        status: v.union(
          v.literal("unresolved"),
          v.literal("escalated"),
          v.literal("resolved")
        ),
        summary: v.string(),
        at: v.number(),
      })
    ),
    totalConversations: v.number(),
    totalEscalations: v.number(),
    totalResolved: v.number(),
    lastSeenAt: v.number(),
    lastContactSessionId: v.optional(v.id("contactSessions")),
    updatedAt: v.number(),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_organization_id_and_email", ["organizationId", "email"])
    .index("by_organization_id_and_last_seen_at", [
      "organizationId",
      "lastSeenAt",
    ]),
  /**
   * One run of AI setup: the crawl it read, the plan it wrote, and what the
   * owner applied. Kept as a row rather than passed through the client so the
   * corpus never round-trips, and so a half-finished setup can be resumed.
   */
  aiSetupRuns: defineTable({
    organizationId: v.string(),
    createdBy: v.optional(v.string()),
    sourceUrl: v.string(),
    origin: v.string(),
    status: v.union(
      v.literal("analyzing"),
      v.literal("awaiting_answers"),
      v.literal("generating"),
      v.literal("ready"),
      v.literal("applied"),
      v.literal("failed")
    ),
    /** Flattened page text the model reasons over. */
    corpus: v.optional(v.string()),
    pages: v.optional(
      v.array(v.object({ url: v.string(), title: v.string() }))
    ),
    siteProfile: v.optional(aiSetupSiteProfileValidator),
    answers: v.optional(v.array(aiSetupAnswerValidator)),
    plan: v.optional(aiSetupPlanValidator),
    appliedAt: v.optional(v.number()),
    appliedSurfaces: v.optional(v.array(v.string())),
    error: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_organization_id_and_updated_at", ["organizationId", "updatedAt"]),

  /* ── developer API ────────────────────────────────────────────────────── */

  /** One row per organization that has changed a Developer API setting. */
  developerApiSettings: defineTable({
    organizationId: v.string(),
    /** The organization-wide switch; keys keep their settings while off. */
    enabled: v.boolean(),
    limits: v.optional(developerApiLimitsValidator),
    logRetentionDays: v.optional(v.number()),
    updatedAt: v.number(),
    updatedBy: v.optional(v.string()),
  }).index("by_organization_id", ["organizationId"]),

  /** Only the hash of a key is stored; the key itself is shown once. */
  developerApiKeys: defineTable({
    organizationId: v.string(),
    name: v.string(),
    keyHash: v.string(),
    /** `osf_live_` plus the first characters of the secret, for display. */
    prefix: v.string(),
    lastFour: v.string(),
    scopes: v.array(v.string()),
    limits: v.optional(developerApiLimitsValidator),
    /** IPv4 addresses or CIDR ranges, or exact IPv6 addresses. Empty: any. */
    allowedIps: v.optional(v.array(v.string())),
    /** Websites allowed to call from a browser. Empty: server-side only. */
    allowedOrigins: v.optional(v.array(v.string())),
    expiresAt: v.optional(v.number()),
    revokedAt: v.optional(v.number()),
    lastUsedAt: v.optional(v.number()),
    createdBy: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_key_hash", ["keyHash"])
    .index("by_organization_id", ["organizationId"]),

  /** One row per API call, kept for the organization's retention period. */
  developerApiRequests: defineTable({
    organizationId: v.string(),
    keyId: v.id("developerApiKeys"),
    requestId: v.string(),
    method: v.string(),
    /** The route template, such as `/v1/conversations/:conversationId`. */
    route: v.string(),
    path: v.string(),
    status: v.number(),
    errorCode: v.optional(v.string()),
    durationMs: v.number(),
    ip: v.optional(v.string()),
    createdAt: v.number(),
    expiresAt: v.number(),
  })
    .index("by_organization_id_and_created_at", ["organizationId", "createdAt"])
    .index("by_key_id_and_created_at", ["keyId", "createdAt"])
    .index("by_expires_at", ["expiresAt"]),

  /**
   * Daily call counts per key. Each key's day is split over a few shard rows
   * so that concurrent calls from one integration do not all write the same
   * document; readers add the shards together.
   */
  developerApiUsage: defineTable({
    organizationId: v.string(),
    keyId: v.id("developerApiKeys"),
    /** UTC calendar day, `YYYY-MM-DD`. */
    day: v.string(),
    shard: v.number(),
    requests: v.number(),
    errors: v.number(),
    aiRequests: v.number(),
    rateLimited: v.number(),
  })
    .index("by_organization_id_and_day", ["organizationId", "day"])
    .index("by_key_id_and_day_and_shard", ["keyId", "day", "shard"])
    .index("by_day", ["day"]),

  /* ── team alerts in Telegram ──────────────────────────────────────────── */

  /**
   * A team member's own chat with the Osonflow team bot. Alerts go here, and a
   * reply to an alert goes back to the customer as that team member.
   */
  teamTelegramLinks: defineTable({
    organizationId: v.string(),
    userId: v.string(),
    userName: v.string(),
    chatId: v.string(),
    telegramUsername: v.optional(v.string()),
    telegramName: v.optional(v.string()),
    language: teamLanguageValidator,
    alerts: teamAlertPreferencesValidator,
    isPaused: v.optional(v.boolean()),
    /** May run orders and products from Telegram. Unset: not looked up yet. */
    canManageShop: v.optional(v.boolean()),
    /** The business's name, for a person who works in several. */
    shopName: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_organization_id", ["organizationId"])
    .index("by_organization_id_and_user_id", ["organizationId", "userId"])
    .index("by_chat_id", ["chatId"]),

  /** The one-time code behind a "Connect Telegram" link. */
  teamTelegramLinkCodes: defineTable({
    code: v.string(),
    organizationId: v.string(),
    userId: v.string(),
    userName: v.string(),
    language: teamLanguageValidator,
    canManageShop: v.optional(v.boolean()),
    shopName: v.optional(v.string()),
    expiresAt: v.number(),
    createdAt: v.number(),
  })
    .index("by_code", ["code"])
    .index("by_organization_id_and_user_id", ["organizationId", "userId"]),

  /**
   * Which bot message stood for which conversation or question, so that a
   * reply to it in Telegram lands in the right place.
   */
  teamTelegramMessages: defineTable({
    organizationId: v.string(),
    chatId: v.string(),
    messageId: v.number(),
    alertType: teamAlertTypeValidator,
    conversationId: v.optional(v.id("conversations")),
    learnedAnswerId: v.optional(v.id("learnedAnswers")),
    createdAt: v.number(),
  })
    .index("by_chat_id_and_message_id", ["chatId", "messageId"])
    .index("by_conversation_id", ["conversationId"]),

  /* ── learned answers ──────────────────────────────────────────────────── */

  /**
   * A question the assistant should be able to answer: one a team member
   * already answered in a chat, or one the assistant could not. Approving it
   * writes it into the knowledge base.
   */
  learnedAnswers: defineTable({
    organizationId: v.string(),
    question: v.string(),
    answer: v.string(),
    /** The question normalised, so a repeated gap is counted, not duplicated. */
    questionKey: v.string(),
    status: v.union(
      v.literal("suggested"),
      v.literal("needs_answer"),
      v.literal("approved"),
      v.literal("dismissed")
    ),
    source: v.union(
      v.literal("team_reply"),
      v.literal("unanswered"),
      v.literal("telegram"),
      v.literal("manual")
    ),
    conversationId: v.optional(v.id("conversations")),
    askedCount: v.number(),
    knowledgeEntryId: v.optional(v.string()),
    answeredBy: v.optional(v.string()),
    answeredByName: v.optional(v.string()),
    approvedAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_organization_id_and_status", ["organizationId", "status"])
    .index("by_organization_id_and_question_key", [
      "organizationId",
      "questionKey",
    ])
    .index("by_conversation_id", ["conversationId"]),

  /** When a conversation's team replies were last read for learned answers. */
  learningScans: defineTable({
    conversationId: v.id("conversations"),
    organizationId: v.string(),
    scannedAt: v.number(),
  }).index("by_conversation_id", ["conversationId"]),

  /* ── follow-ups and broadcasts ────────────────────────────────────────── */

  followUpSettings: defineTable({
    organizationId: v.string(),
    enabled: v.boolean(),
    /** How long a customer has to stay quiet before the follow-up goes out. */
    delayMinutes: v.number(),
    /** "ai" writes it from the conversation; "fixed" sends `message` as is. */
    mode: v.union(v.literal("ai"), v.literal("fixed")),
    message: v.string(),
    channels: v.object({
      widget: v.boolean(),
      telegram: v.boolean(),
      instagram: v.boolean(),
      whatsapp: v.boolean(),
    }),
    updatedAt: v.number(),
    updatedBy: v.optional(v.string()),
  }).index("by_organization_id", ["organizationId"]),

  followUps: defineTable({
    organizationId: v.string(),
    conversationId: v.id("conversations"),
    channel: followUpChannelValidator,
    status: v.union(v.literal("sent"), v.literal("failed")),
    text: v.string(),
    error: v.optional(v.string()),
    sentAt: v.number(),
  })
    .index("by_conversation_id", ["conversationId"])
    .index("by_organization_id_and_sent_at", ["organizationId", "sentAt"]),

  broadcasts: defineTable({
    organizationId: v.string(),
    message: v.string(),
    channels: v.array(broadcastChannelValidator),
    /** Telegram audience: people who wrote within this many days; unset = all. */
    telegramActiveWithinDays: v.optional(v.number()),
    status: v.union(
      v.literal("sending"),
      v.literal("sent"),
      v.literal("cancelled")
    ),
    totalRecipients: v.number(),
    sentCount: v.number(),
    failedCount: v.number(),
    createdBy: v.optional(v.string()),
    createdByName: v.optional(v.string()),
    createdAt: v.number(),
    finishedAt: v.optional(v.number()),
  }).index("by_organization_id", ["organizationId"]),

  broadcastRecipients: defineTable({
    broadcastId: v.id("broadcasts"),
    organizationId: v.string(),
    channel: broadcastChannelValidator,
    /** Id of the telegramContacts, instagramContacts or whatsappContacts row. */
    channelContactId: v.string(),
    contactSessionId: v.id("contactSessions"),
    firstName: v.optional(v.string()),
    status: v.union(
      v.literal("pending"),
      v.literal("sent"),
      v.literal("failed")
    ),
    /**
     * The words this person received. If they answer, the conversation that
     * starts opens with it, so the assistant knows what they are replying to.
     */
    text: v.optional(v.string()),
    error: v.optional(v.string()),
    sentAt: v.optional(v.number()),
  })
    .index("by_broadcast_id_and_status", ["broadcastId", "status"])
    .index("by_contact_session_id", ["contactSessionId"]),

  /* ── test before publishing ───────────────────────────────────────────── */

  /**
   * Real customer questions answered again with the draft settings, next to
   * what those customers were actually told.
   */
  replayRuns: defineTable({
    organizationId: v.string(),
    agentId: v.string(),
    createdBy: v.optional(v.string()),
    language: teamLanguageValidator,
    status: v.union(
      v.literal("running"),
      v.literal("judging"),
      v.literal("done"),
      v.literal("failed")
    ),
    total: v.number(),
    completed: v.number(),
    items: v.array(
      v.object({
        question: v.string(),
        before: v.string(),
        after: v.optional(v.string()),
        verdict: v.optional(replayVerdictValidator),
        note: v.optional(v.string()),
        /** Tools the draft reached for; none of them actually ran. */
        actions: v.optional(v.array(v.string())),
      })
    ),
    error: v.optional(v.string()),
    draftUpdatedAt: v.optional(v.number()),
    createdAt: v.number(),
    finishedAt: v.optional(v.number()),
  }).index("by_organization_id_and_agent_id", ["organizationId", "agentId"]),
})
