/**
 * Reads the public web page of a Telegram channel, https://t.me/s/<name>.
 *
 *   channelNameFrom(typed)   "@name", "t.me/name", "https://t.me/s/name/12"
 *                            → { name } or { problem }
 *   parseChannelPage(html)   → { ok, channel, posts, older } or { ok: false }
 *   fetchChannelPhoto(url)   a post's photo as a Blob, or null
 *
 * Inside an action read a page with `internal.system.telegramChannel.readPage`:
 * it fetches, remembers the page for some minutes and says why when it cannot.
 * Nothing in here knows about products; `lib/channelCaption.ts` reads prices and
 * sizes from a caption, `lib/channelProducts.ts` tells which posts sell things.
 */

export type ChannelPost = {
  /** The number at the end of the post's address. */
  id: number
  /** When it was posted, or 0 when the page does not say. */
  at: number
  /** The words, line by line. What the shop crossed out is in `struck`. */
  text: string
  struck: string
  /** Full-size photos on Telegram's own servers; the addresses expire. */
  photos: string[]
  /** Stills of its videos, much smaller than a photo. */
  stills: string[]
  isAlbum: boolean
}

export type ChannelInfo = {
  /** As Telegram writes it, without the @. */
  name: string
  title: string
  about: string
}

export type ChannelProblem =
  /** Not an address of a channel at all. */
  | "bad_name"
  /** An invite link: only its members can see it. */
  | "private"
  | "not_found"
  /** A person, a bot or a group. */
  | "not_channel"
  /** The channel exists, and its page on the web is switched off. */
  | "no_preview"
  | "empty"
  | "unreachable"
  /** Telegram answered with a page we no longer understand. */
  | "changed"

export type ChannelPage =
  | {
      ok: true
      channel: ChannelInfo
      /** Newest first. */
      posts: ChannelPost[]
      /** Pass as `before` for the page of older posts; null at the end. */
      older: number | null
    }
  | { ok: false; problem: ChannelProblem }

export const MAX_CHANNEL_HTML = 3 * 1024 * 1024
export const MAX_CHANNEL_PHOTO = 6 * 1024 * 1024

const NAME = /^[a-z][a-z0-9_]{3,31}$/i
const NOT_NAMES = new Set(["joinchat", "addstickers", "share", "proxy", "c"])

export const channelNameFrom = (
  typed: string
): { name: string } | { problem: "bad_name" | "private" } => {
  const text = typed.trim().replace(/^(?:https?:\/\/)?(?:www\.)?/i, "")
  const own = text.match(/^([a-z0-9_]+)\.t\.me(?:[/?#]|$)/i)
  const path = text.match(/^(?:t|telegram)\.(?:me|dog)\/(.*)$/i)?.[1]

  if (path !== undefined && /^(?:\+|joinchat\/)/i.test(path)) {
    return { problem: "private" }
  }

  const name =
    own?.[1] ??
    (path === undefined ? text : path.replace(/^s\//i, "")).split(/[/?#]/)[0]!
  const clean = name.replace(/^@/, "").trim()

  return NAME.test(clean) && !NOT_NAMES.has(clean.toLowerCase())
    ? { name: clean }
    : { problem: "bad_name" }
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
}

const decode = (text: string) =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] !== "#") {
      return ENTITIES[code.toLowerCase()] ?? whole
    }

    const point =
      code[1]?.toLowerCase() === "x"
        ? Number.parseInt(code.slice(2), 16)
        : Number(code.slice(1))

    return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : ""
  })

const plain = (html: string) =>
  decode(
    html
      .replace(/[\r\n]+/g, " ")
      .replace(/<br\s*\/?>|<\/(?:p|div|blockquote|pre|li)>/gi, "\n")
      .replace(/<[^>]*>/g, "")
  )
    .replace(/\u00a0/g, " ")
    .replace(/[\u200b-\u200d\u2060\ufeff]/g, "")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()

/** What is inside each outermost <div> with this class, nested ones included. */
const divsOf = (html: string, className: string) => {
  const opening = new RegExp(
    `<div\\b[^>]*\\bclass="[^"]*(?<![\\w-])${className}(?![\\w-])[^"]*"[^>]*>`,
    "g"
  )
  const found: string[] = []
  let start = opening.exec(html)

  while (start) {
    const from = start.index + start[0].length
    const tag = /<(\/?)div\b[^>]*>/g
    let depth = 1
    let end = html.length
    tag.lastIndex = from

    for (let next = tag.exec(html); next; next = tag.exec(html)) {
      depth += next[1] ? -1 : 1

      if (depth === 0) {
        end = next.index
        break
      }
    }

    found.push(html.slice(from, end))
    opening.lastIndex = Math.max(end, from)
    start = opening.exec(html)
  }

  return found
}

const PHOTO_HOST =
  /^(?:[a-z0-9-]+\.)*(?:telesco\.pe|cdn-telegram\.org|telegram-cdn\.org|telegram\.org)$/

export const isTelegramPhoto = (address: string) => {
  try {
    const url = new URL(address)

    return (
      url.protocol === "https:" &&
      url.port === "" &&
      url.username === "" &&
      PHOTO_HOST.test(url.hostname)
    )
  } catch {
    return false
  }
}

/** The background picture of every element with this class. */
const picturesOf = (html: string, className: string) =>
  Array.from(
    new Set(
      Array.from(
        html.matchAll(
          new RegExp(
            `<\\w+\\b[^>]*\\bclass="[^"]*(?<![\\w-])${className}(?![\\w-])[^"]*"[^>]*>`,
            "g"
          )
        )
      ).flatMap(([tag]) => {
        const url = decode(tag).match(
          /background-image:\s*url\(\s*['"]?([^'")]+)/
        )?.[1]
        const full = url?.startsWith("//") ? `https:${url}` : url

        return full && isTelegramPhoto(full) ? [full] : []
      })
    )
  )

const STRUCK = /<(s|del|strike)\b[^>]*>([\s\S]*?)<\/\1>/gi

const readPost = (html: string): ChannelPost | null => {
  const id = Number(html.match(/\bdata-post="[^"/]+\/(\d+)/)?.[1])

  // "Channel created", a new channel photo and the like.
  if (!id || /\bclass="[^"]*(?<![\w-])service_message(?![\w-])/.test(html)) {
    return null
  }

  // The words of the post it answers are in there too, under another class.
  const words = divsOf(html, "js-message_text")
  const photos = picturesOf(html, "tgme_widget_message_photo_wrap")
  const stills = picturesOf(html, "tgme_widget_message_video_thumb")

  return {
    id,
    at:
      Date.parse(html.match(/<time\b[^>]*\bdatetime="([^"]+)"/)?.[1] ?? "") ||
      0,
    text: plain(words.join("<br>").replace(STRUCK, " ")),
    struck: words
      .flatMap((part) =>
        Array.from(part.matchAll(STRUCK), (hit) => plain(hit[2]!))
      )
      .join("\n"),
    photos,
    stills,
    isAlbum: photos.length + stills.length > 1,
  }
}

export const parseChannelPage = (html: string): ChannelPage => {
  const changed = { ok: false, problem: "changed" } as const

  if (!/\bclass="[^"]*(?<![\w-])tgme_channel_history(?![\w-])/.test(html)) {
    return changed
  }

  const parts = html
    .split(
      /(?=<div\b[^>]*\bclass="[^"]*(?<![\w-])tgme_widget_message_wrap(?![\w-]))/
    )
    .slice(1)
  const address = html.match(/\bdata-post="([a-z0-9_]+)\/\d+/i)?.[1]
  const name = address ?? html.match(/\bdata-url="\/(?:s\/)?([a-z0-9_]+)/i)?.[1]

  if (!name) {
    return changed
  }

  const posts = parts.flatMap((part) => readPost(part) ?? [])

  if (parts.length === 0) {
    return { ok: false, problem: "empty" }
  }

  // Posts are there, and not one has words, a photo or a date where they always
  // were: better to say so than to offer nonsense.
  if (
    !address ||
    posts.some((post) => !post.at) ||
    (posts.length >= 3 &&
      posts.every(
        (post) =>
          !post.text &&
          !post.struck &&
          !post.photos.length &&
          !post.stills.length
      ))
  ) {
    return changed
  }

  const more = html.match(
    /<a\b[^>]*\bclass="[^"]*(?<![\w-])tme_messages_more(?![\w-])[^"]*"[^>]*\bdata-before="(\d+)"/
  )?.[1]

  return {
    ok: true,
    channel: {
      name,
      title:
        plain(divsOf(html, "tgme_channel_info_header_title")[0] ?? "") || name,
      about: plain(divsOf(html, "tgme_channel_info_description")[0] ?? ""),
    },
    posts: posts.sort((left, right) => right.id - left.id),
    older: more ? Number(more) : null,
  }
}

/** Why a name has no page of posts, from its ordinary page at t.me/<name>. */
export const whyNoPosts = (html: string): ChannelProblem => {
  const extra = plain(divsOf(html, "tgme_page_extra")[0] ?? "")

  return !/\btgme_page\b/.test(html)
    ? "changed"
    : /subscriber/i.test(extra)
      ? "no_preview"
      : extra || /tgme_page_title/.test(html)
        ? "not_channel"
        : "not_found"
}

/** The body, given up on as soon as it is larger than it should be. */
export const readLimited = async (response: Response, limit: number) => {
  if (Number(response.headers.get("content-length") ?? 0) > limit) {
    return null
  }

  const reader = response.body?.getReader()

  if (!reader) {
    return null
  }

  const parts: Uint8Array<ArrayBuffer>[] = []
  let size = 0

  for (;;) {
    const { done, value } = await reader.read()

    if (done) {
      return new Blob(parts)
    }

    size += value.byteLength

    if (size > limit) {
      await reader.cancel()
      return null
    }

    parts.push(value as Uint8Array<ArrayBuffer>)
  }
}

export const fetchChannelPhoto = async (url: string): Promise<Blob | null> => {
  if (!isTelegramPhoto(url)) {
    return null
  }

  try {
    const response = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    })
    const type = response.headers.get("content-type") ?? ""
    const body = response.ok
      ? await readLimited(response, MAX_CHANNEL_PHOTO)
      : null

    // Telegram's own servers sometimes leave the type out.
    return body && body.size > 100 && !/text|html|json/.test(type)
      ? new Blob([body], {
          type: type.startsWith("image/") ? type : "image/jpeg",
        })
      : null
  } catch {
    return null
  }
}
