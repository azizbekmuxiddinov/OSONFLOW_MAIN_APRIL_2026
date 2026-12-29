import { ConvexError } from "convex/values"

export const INSTAGRAM_GRAPH_API_VERSION =
  process.env.INSTAGRAM_GRAPH_API_VERSION || "v25.0"

export const INSTAGRAM_WEBHOOK_SUBSCRIBED_FIELDS = [
  "messages",
  "messaging_postbacks",
] as const

/** Asked for on top of the messages; an app Meta has not approved may not get it. */
const COMMENTS_FIELD = "comments"

type InstagramGraphError = {
  message?: string
  code?: number
}

type InstagramAccountIdentityResponse = {
  id?: string
  user_id?: string
  username?: string
  error?: InstagramGraphError
}

type InstagramSubscribeResponse = {
  success?: boolean
  error?: InstagramGraphError
}

type InstagramSubscribedAppsResponse = {
  data?: Array<{
    id?: string
    subscribed_fields?: string[]
  }>
  error?: InstagramGraphError
}

export const instagramGraphUrl = (
  path: string,
  params?: Record<string, string | undefined>
) => {
  const url = new URL(
    `https://graph.instagram.com/${INSTAGRAM_GRAPH_API_VERSION}/${path.replace(/^\//, "")}`
  )

  for (const [key, value] of Object.entries(params ?? {})) {
    if (value) {
      url.searchParams.set(key, value)
    }
  }

  return url.toString()
}

export const fetchInstagramAccountIdentity = async (accessToken: string) => {
  const response = await fetch(
    instagramGraphUrl("me", {
      fields: "user_id,id,username",
      access_token: accessToken,
    })
  )
  const body = (await response.json()) as InstagramAccountIdentityResponse

  if (!response.ok || body.error) {
    throw new ConvexError(
      body.error?.message ||
        `Failed to load Instagram account identity (HTTP ${response.status})`
    )
  }

  const instagramUserId = body.user_id?.trim() || body.id?.trim()

  if (!instagramUserId) {
    throw new ConvexError("Instagram did not return an account ID")
  }

  return {
    instagramUserId,
    appScopedId:
      body.id?.trim() && body.id.trim() !== instagramUserId
        ? body.id.trim()
        : undefined,
    username:
      typeof body.username === "string" && body.username.trim()
        ? body.username.trim()
        : undefined,
  }
}

const hasMessagesSubscription = (fields: string[] | undefined) =>
  fields?.some((field) => field === "messages" || field.startsWith("messages")) ??
  false

export const getInstagramWebhookSubscription = async (accessToken: string) => {
  const response = await fetch(
    instagramGraphUrl("me/subscribed_apps", {
      access_token: accessToken,
    })
  )
  const body = (await response.json()) as InstagramSubscribedAppsResponse

  if (!response.ok || body.error) {
    return {
      subscribed: false,
      subscribedFields: [] as string[],
      error:
        body.error?.message ||
        `Failed to read Instagram webhook subscription (HTTP ${response.status})`,
    }
  }

  const subscribedFields = body.data?.[0]?.subscribed_fields ?? []

  return {
    subscribed: hasMessagesSubscription(subscribedFields),
    subscribedFields,
    error: undefined,
  }
}

const subscribeToFields = async (
  accessToken: string,
  fields: readonly string[]
): Promise<{ subscribedFields: string[] } | { error: string }> => {
  const attempts = [
    {
      url: instagramGraphUrl("me/subscribed_apps", {
        access_token: accessToken,
        subscribed_fields: fields.join(","),
      }),
      init: { method: "POST" } satisfies RequestInit,
    },
    {
      url: instagramGraphUrl("me/subscribed_apps", {
        access_token: accessToken,
      }),
      init: {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ subscribed_fields: fields }),
      } satisfies RequestInit,
    },
  ]

  let lastError = "Failed to subscribe Instagram webhooks"

  for (const attempt of attempts) {
    const response = await fetch(attempt.url, attempt.init)
    const body = (await response.json()) as InstagramSubscribeResponse

    if (response.ok && body.success) {
      const subscription = await getInstagramWebhookSubscription(accessToken)

      if (subscription.subscribed) {
        return { subscribedFields: subscription.subscribedFields }
      }

      lastError =
        subscription.error ||
        "Instagram accepted the subscription request, but messages webhooks are still not enabled"

      continue
    }

    lastError =
      body.error?.message ||
      `Failed to subscribe Instagram webhooks (HTTP ${response.status})`
  }

  return { error: lastError }
}

/**
 * Asks for messages and comments together. When comments are refused, the
 * messages are asked for again on their own, so the chat never pays for them.
 * Throws only when messages fail too.
 */
export const subscribeInstagramAccountWebhooks = async (
  accessToken: string
): Promise<{ hasComments: boolean; commentsError?: string }> => {
  const both = await subscribeToFields(accessToken, [
    ...INSTAGRAM_WEBHOOK_SUBSCRIBED_FIELDS,
    COMMENTS_FIELD,
  ])

  if (
    "subscribedFields" in both &&
    both.subscribedFields.includes(COMMENTS_FIELD)
  ) {
    return { hasComments: true }
  }

  const commentsError =
    "error" in both ? both.error : "Instagram did not switch comments on"

  if ("subscribedFields" in both) {
    return { hasComments: false, commentsError }
  }

  const messages = await subscribeToFields(
    accessToken,
    INSTAGRAM_WEBHOOK_SUBSCRIBED_FIELDS
  )

  if ("error" in messages) {
    throw new ConvexError(messages.error)
  }

  return { hasComments: false, commentsError }
}

/* ── comments and posts ─────────────────────────────────────────────────── */

export const NO_ANSWER = -1

type InstagramCallError = { message: string; code?: number }

const callInstagram = async <T>(
  url: string,
  init: RequestInit
): Promise<{ body: T } | { error: InstagramCallError }> => {
  try {
    const response = await fetch(url, init)
    const body = (await response.json()) as T & { error?: InstagramGraphError }

    return !response.ok || body.error
      ? {
          error: {
            message: body.error?.message || `HTTP ${response.status}`,
            code: body.error?.code,
          },
        }
      : { body }
  } catch (error) {
    // The request may have arrived and only its answer got lost.
    return {
      error: {
        message: error instanceof Error ? error.message : "No answer",
        code: NO_ANSWER,
      },
    }
  }
}

const postJson = (accessToken: string, body: unknown): RequestInit => ({
  method: "POST",
  headers: {
    "content-type": "application/json",
    authorization: `Bearer ${accessToken}`,
  },
  body: JSON.stringify(body),
})

/**
 * The one Direct message Instagram allows in answer to a comment, within seven
 * days of it. `recipient_id` is who it went to, the same id they will write
 * back with.
 */
export const sendPrivateReply = (args: {
  accessToken: string
  instagramUserId: string
  commentId: string
  text: string
}) =>
  callInstagram<{ recipient_id?: string; message_id?: string }>(
    instagramGraphUrl(`${args.instagramUserId}/messages`),
    postJson(args.accessToken, {
      recipient: { comment_id: args.commentId },
      message: { text: args.text },
    })
  )

/** A reply everyone sees, under the comment itself. */
export const sendPublicReply = (args: {
  accessToken: string
  commentId: string
  text: string
}) =>
  callInstagram<{ id?: string }>(
    instagramGraphUrl(`${args.commentId}/replies`),
    postJson(args.accessToken, { message: args.text })
  )

export type InstagramPost = {
  id: string
  caption?: string
  imageUrl?: string
  permalink?: string
}

type InstagramMedia = {
  id?: string
  caption?: string
  media_type?: string
  media_url?: string
  thumbnail_url?: string
  permalink?: string
}

const POST_FIELDS = "id,media_type,media_url,thumbnail_url,permalink"

const toPost = (media: InstagramMedia): InstagramPost => ({
  id: String(media.id),
  caption: media.caption?.trim() || undefined,
  imageUrl:
    media.media_type === "VIDEO"
      ? media.thumbnail_url
      : (media.media_url ?? media.thumbnail_url),
  permalink: media.permalink,
})

/** Meta's pages disagree on whether every login may read a caption. */
const getWithCaption = async <T>(
  path: string,
  accessToken: string,
  params: Record<string, string | undefined> = {}
) => {
  const get = (fields: string) =>
    callInstagram<T>(instagramGraphUrl(path, { ...params, fields }), {
      headers: { authorization: `Bearer ${accessToken}` },
    })
  const full = await get(`${POST_FIELDS},caption`)

  return "error" in full && full.error.code === 100 ? get(POST_FIELDS) : full
}

export const fetchPosts = async (args: {
  accessToken: string
  instagramUserId: string
  after?: string
}): Promise<
  | { posts: InstagramPost[]; next?: string }
  | { error: InstagramCallError }
> => {
  const result = await getWithCaption<{
    data?: InstagramMedia[]
    paging?: { cursors?: { after?: string }; next?: string }
  }>(`${args.instagramUserId}/media`, args.accessToken, {
    limit: "24",
    after: args.after,
  })

  return "error" in result
    ? result
    : {
        posts: (result.body.data ?? []).map(toPost),
        next: result.body.paging?.next
          ? result.body.paging.cursors?.after
          : undefined,
      }
}

export const fetchPost = async (args: {
  accessToken: string
  mediaId: string
}): Promise<InstagramPost | null> => {
  const result = await getWithCaption<InstagramMedia>(
    args.mediaId,
    args.accessToken
  )

  return "error" in result ? null : toPost(result.body)
}

const MAX_POST_PICTURE_BYTES = 5 * 1024 * 1024

export const fetchPostPicture = async (url: string): Promise<Blob | null> => {
  const response = await fetch(url).catch(() => null)
  const picture = response?.ok ? await response.blob() : null

  return picture &&
    picture.type.startsWith("image/") &&
    picture.size <= MAX_POST_PICTURE_BYTES
    ? picture
    : null
}
