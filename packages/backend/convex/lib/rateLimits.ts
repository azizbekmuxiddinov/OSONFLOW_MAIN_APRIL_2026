import { HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter"
import { ConvexError } from "convex/values"
import { components } from "../_generated/api"

const rateLimits = {
  contactSessionCreateByEmail: {
    kind: "fixed window",
    rate: 5,
    period: HOUR,
  },
  contactSessionCreateByOrg: {
    kind: "fixed window",
    rate: 200,
    period: HOUR,
    shards: 4,
  },
  widgetConversationCreateBySession: {
    kind: "fixed window",
    rate: 12,
    period: HOUR,
  },
  widgetMessageBySession: {
    kind: "token bucket",
    rate: 12,
    period: MINUTE,
    capacity: 4,
  },
  // A tap on a button a workflow is offering. People answer these in a second.
  workflowTapBySession: {
    kind: "token bucket",
    rate: 40,
    period: MINUTE,
    capacity: 12,
  },
  widgetMessageByOrg: {
    kind: "token bucket",
    rate: 600,
    period: MINUTE,
    capacity: 120,
    shards: 8,
  },
  voiceTokenBySession: {
    kind: "token bucket",
    rate: 3,
    period: MINUTE,
    capacity: 3,
  },
  voiceTokenByOrg: {
    kind: "token bucket",
    rate: 60,
    period: MINUTE,
    capacity: 20,
    shards: 4,
  },
  voiceTranscriptBySession: {
    kind: "token bucket",
    rate: 60,
    period: MINUTE,
    capacity: 20,
  },
  assistantToolExecuteBySession: {
    kind: "token bucket",
    rate: 30,
    period: MINUTE,
    capacity: 10,
  },
  assistantToolExecuteByOrg: {
    kind: "token bucket",
    rate: 600,
    period: MINUTE,
    capacity: 120,
    shards: 4,
  },
  // Looking things up and tapping during a call; a fast shopper taps a lot.
  voiceShopBySession: {
    kind: "token bucket",
    rate: 60,
    period: MINUTE,
    capacity: 20,
  },
  voiceShopByOrg: {
    kind: "token bucket",
    rate: 600,
    period: MINUTE,
    capacity: 120,
    shards: 4,
  },
  widgetImageUploadByUser: {
    kind: "fixed window",
    rate: 40,
    period: HOUR,
  },
  productImageUploadByUser: {
    kind: "fixed window",
    rate: 300,
    period: HOUR,
  },
  // A real customer orders once or twice; this only stops somebody emptying
  // the shelves with made-up orders.
  shopOrderByContact: {
    kind: "fixed window",
    rate: 8,
    period: HOUR,
  },
  // The shop page prices a cart as it changes, so there is room to tap about.
  shopCartByBuyer: {
    kind: "token bucket",
    rate: 40,
    period: MINUTE,
    capacity: 30,
  },
  shopCartByOrg: {
    kind: "token bucket",
    rate: 1200,
    period: MINUTE,
    capacity: 300,
    shards: 4,
  },
  // Nobody proves who they are on the shop page, so made-up orders are bounded
  // three ways: the browser, the phone number, and the shop as a whole.
  shopOrderByBuyer: {
    kind: "fixed window",
    rate: 6,
    period: HOUR,
  },
  shopOrderByPhone: {
    kind: "fixed window",
    rate: 5,
    period: HOUR,
  },
  shopOrderByShop: {
    kind: "fixed window",
    rate: 90,
    period: HOUR,
  },
  // Room to change your mind and write a comment, not to hammer it.
  conversationRatingBySession: {
    kind: "token bucket",
    rate: 10,
    period: MINUTE,
    capacity: 10,
  },
  // Only codes that do not exist are counted, so nobody can find a working one
  // by trying many.
  promoWrongCodeByContact: {
    kind: "fixed window",
    rate: 8,
    period: HOUR,
  },
  // Booking and moving, so one chat cannot fill somebody's whole calendar.
  bookingByContact: {
    kind: "fixed window",
    rate: 8,
    period: HOUR,
  },
  promoWrongCodeByOrg: {
    kind: "fixed window",
    rate: 200,
    period: HOUR,
  },
  workflowImageUploadByUser: {
    kind: "fixed window",
    rate: 60,
    period: HOUR,
  },
  // Convex upload URLs cannot carry a size limit, so the only bound on how many
  // bytes a visitor can push into storage is how often they are handed a URL.
  // These are deliberately tighter than the message limits above.
  chatAttachmentBySession: {
    kind: "token bucket",
    rate: 10,
    period: MINUTE,
    capacity: 4,
  },
  chatAttachmentByOrg: {
    kind: "token bucket",
    rate: 120,
    period: MINUTE,
    capacity: 40,
    shards: 4,
  },
  chatAttachmentByOperator: {
    kind: "token bucket",
    rate: 60,
    period: MINUTE,
    capacity: 12,
  },
  organizationValidate: {
    kind: "token bucket",
    rate: 120,
    period: MINUTE,
    capacity: 30,
    shards: 4,
  },
  telegramMessageByChat: {
    kind: "token bucket",
    rate: 20,
    period: MINUTE,
    capacity: 8,
  },
  telegramMessageByOrg: {
    kind: "token bucket",
    rate: 300,
    period: MINUTE,
    capacity: 80,
    shards: 4,
  },
  instagramMessageBySender: {
    kind: "token bucket",
    rate: 20,
    period: MINUTE,
    capacity: 8,
  },
  instagramMessageByOrg: {
    kind: "token bucket",
    rate: 300,
    period: MINUTE,
    capacity: 80,
    shards: 4,
  },
  // Instagram stops an account at 750 of these an hour. What does not fit now is
  // sent later the same day; past the reserve the comment is left alone.
  commentReplyByAccount: {
    kind: "token bucket",
    rate: 500,
    period: HOUR,
    capacity: 100,
    maxReserved: 3000,
  },
  // Each photo costs the owner a little: enough for a whole catalogue in a few
  // days, not for a script left running.
  // Pages of a Telegram channel, and the photos of the products found on them.
  channelReadByOrg: {
    kind: "fixed window",
    rate: 40,
    period: HOUR,
  },
  channelPhotoByOrg: {
    kind: "fixed window",
    rate: 400,
    period: HOUR,
  },
  channelPostByOrg: {
    kind: "fixed window",
    rate: 60,
    period: 24 * HOUR,
  },
  productPhotoReadByOrg: {
    kind: "fixed window",
    rate: 100,
    period: 24 * HOUR,
  },
  whatsappMessageBySender: {
    kind: "token bucket",
    rate: 20,
    period: MINUTE,
    capacity: 8,
  },
  whatsappMessageByOrg: {
    kind: "token bucket",
    rate: 300,
    period: MINUTE,
    capacity: 80,
    shards: 4,
  },
  fileUploadByUser: {
    kind: "fixed window",
    rate: 20,
    period: HOUR,
  },
  fileUploadByOrg: {
    kind: "fixed window",
    rate: 100,
    period: HOUR,
    shards: 4,
  },
  websiteScrapeByUser: {
    kind: "fixed window",
    rate: 20,
    period: HOUR,
  },
  websiteScrapeByOrg: {
    kind: "fixed window",
    rate: 100,
    period: HOUR,
    shards: 4,
  },
  knowledgeTestByUser: {
    kind: "token bucket",
    rate: 30,
    period: MINUTE,
    capacity: 10,
  },
  knowledgeTestByOrg: {
    kind: "token bucket",
    rate: 240,
    period: MINUTE,
    capacity: 60,
    shards: 4,
  },
  // A replay answers up to twenty real questions again, so it is the most
  // expensive thing an owner can start with one click.
  replayRunByOrg: {
    kind: "fixed window",
    rate: 6,
    period: HOUR,
  },
  broadcastByOrg: {
    kind: "fixed window",
    rate: 5,
    period: HOUR,
  },
  teamTelegramLinkByUser: {
    kind: "fixed window",
    rate: 10,
    period: HOUR,
  },
  teamTelegramMessageByChat: {
    kind: "token bucket",
    rate: 30,
    period: MINUTE,
    capacity: 10,
  },
  // Working through a list of orders is a few quick taps in a row.
  teamTelegramTapByChat: {
    kind: "token bucket",
    rate: 60,
    period: MINUTE,
    capacity: 20,
  },
  // An album arrives as ten messages at once.
  teamTelegramPhotoByChat: {
    kind: "token bucket",
    rate: 20,
    period: MINUTE,
    capacity: 20,
  },
  // An offer is noted once or twice per visit. Past the limit it is simply not
  // counted, so the numbers can run low but never high.
  siteOfferNoteByVisitor: {
    kind: "fixed window",
    rate: 10,
    period: HOUR,
  },
  siteOfferNoteByOrg: {
    kind: "token bucket",
    rate: 600,
    period: MINUTE,
    capacity: 200,
    shards: 4,
  },
  siteOfferSpinByVisitor: {
    kind: "fixed window",
    rate: 10,
    period: HOUR,
  },
  siteOfferSpinByOrg: {
    kind: "fixed window",
    rate: 200,
    period: HOUR,
  },
  // A stranger's channel read as a shop: nobody is signed in, so there is a
  // limit for all of them together as well.
  instantShopByVisitor: {
    kind: "fixed window",
    rate: 8,
    period: HOUR,
  },
  instantShopTotal: {
    kind: "fixed window",
    rate: 300,
    period: HOUR,
  },
  instantShopNamesTotal: {
    kind: "fixed window",
    rate: 100,
    period: HOUR,
  },
  instantShopQuestionTotal: {
    kind: "fixed window",
    rate: 1200,
    period: HOUR,
  },
  // A courier's page looks for news every minute, and taps kept while there
  // was no network arrive all at once.
  courierPageByCourier: {
    kind: "token bucket",
    rate: 40,
    period: MINUTE,
    capacity: 60,
  },
  // A customer rating what they ordered: the page, and taps in Telegram.
  reviewPageByOrder: {
    kind: "token bucket",
    rate: 20,
    period: MINUTE,
    capacity: 40,
  },
  reviewPhotoByOrder: {
    kind: "fixed window",
    rate: 30,
    period: HOUR,
  },
  reviewLinkByOrder: {
    kind: "fixed window",
    rate: 20,
    period: HOUR,
  },
  courierLinkByOrg: {
    kind: "fixed window",
    rate: 60,
    period: HOUR,
  },
  learnedAnswerApproveByUser: {
    kind: "fixed window",
    rate: 120,
    period: HOUR,
  },
} as const

export const rateLimiter = new RateLimiter(components.rateLimiter, rateLimits)

type RateLimitName = keyof typeof rateLimits

export const enforceRateLimit = async (
  ctx: any,
  name: RateLimitName,
  {
    key,
    count,
    message = "Too many requests. Please wait a moment and try again.",
  }: {
    key?: string
    count?: number
    message?: string
  } = {}
) => {
  const status = await rateLimiter.limit(ctx, name, { key, count })

  if (!status.ok) {
    throw new ConvexError({
      code: "RATE_LIMITED",
      message,
      retryAfter: status.retryAfter,
    })
  }
}

export const checkRateLimit = async (
  ctx: any,
  name: RateLimitName,
  {
    key,
    count,
  }: {
    key?: string
    count?: number
  } = {}
) => {
  return await rateLimiter.limit(ctx, name, { key, count })
}
