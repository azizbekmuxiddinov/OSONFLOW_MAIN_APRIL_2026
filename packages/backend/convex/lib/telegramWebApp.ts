/**
 * Who opened the shop inside Telegram. Telegram signs what it hands the page
 * (`initData`) with the bot's own token, so only the server, which has the
 * token, can tell a real customer from somebody who typed another one's id.
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 */

export type TelegramWebAppUser = {
  id: string
  firstName?: string
  lastName?: string
  username?: string
  languageCode?: string
}

export type InitDataResult =
  | { ok: true; user: TelegramWebAppUser; signedAt: number }
  | { ok: false; reason: "invalid" | "expired" }

/** People leave a shop open for hours; a copied signature must not last. */
export const INIT_DATA_MAX_AGE_MS = 24 * 60 * 60 * 1000
/** Telegram's clock and ours may differ a little. */
const CLOCK_SKEW_MS = 5 * 60 * 1000
const MAX_INIT_DATA_LENGTH = 8192

const hmac = async (key: BufferSource, text: string) => {
  const signer = await crypto.subtle.importKey(
    "raw",
    key,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  )

  return new Uint8Array(
    await crypto.subtle.sign("HMAC", signer, new TextEncoder().encode(text))
  )
}

export const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")

/** Takes as long for a near miss as for a wild guess. */
const isSame = (left: string, right: string) => {
  if (left.length !== right.length) {
    return false
  }

  let difference = 0
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index)
  }

  return difference === 0
}

/** The hash Telegram would put on these fields for this bot. */
export const signTelegramFields = async (
  fields: Array<[string, string]>,
  botToken: string
) => {
  const text = fields
    .filter(([name]) => name !== "hash")
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([name, value]) => `${name}=${value}`)
    .join("\n")
  const secret = await hmac(new TextEncoder().encode("WebAppData"), botToken)

  return toHex(await hmac(secret, text))
}

const readUser = (value: string | null): TelegramWebAppUser | null => {
  try {
    const user = JSON.parse(value ?? "") as Record<string, unknown>
    const text = (field: string) =>
      typeof user[field] === "string" && user[field]
        ? (user[field] as string).slice(0, 128)
        : undefined

    return Number.isSafeInteger(user.id) &&
      (user.id as number) > 0 &&
      user.is_bot !== true
      ? {
          id: String(user.id),
          firstName: text("first_name"),
          lastName: text("last_name"),
          username: text("username"),
          languageCode: text("language_code"),
        }
      : null
  } catch {
    return null
  }
}

export const verifyInitData = async (
  initData: string,
  botToken: string,
  now: number
): Promise<InitDataResult> => {
  if (!initData || initData.length > MAX_INIT_DATA_LENGTH || !botToken) {
    return { ok: false, reason: "invalid" }
  }

  const fields = Array.from(new URLSearchParams(initData))
  const names = new Set(fields.map(([name]) => name))
  const valueOf = (name: string) =>
    fields.find(([field]) => field === name)?.[1] ?? null
  const hash = valueOf("hash")?.toLowerCase() ?? ""

  if (
    // A field given twice could be signed as one and read as the other.
    names.size !== fields.length ||
    !/^[0-9a-f]{64}$/.test(hash) ||
    !isSame(await signTelegramFields(fields, botToken), hash)
  ) {
    return { ok: false, reason: "invalid" }
  }

  const user = readUser(valueOf("user"))
  const signedAt = Number(valueOf("auth_date")) * 1000

  if (!user || !Number.isFinite(signedAt) || signedAt > now + CLOCK_SKEW_MS) {
    return { ok: false, reason: "invalid" }
  }

  return now - signedAt > INIT_DATA_MAX_AGE_MS
    ? { ok: false, reason: "expired" }
    : { ok: true, user, signedAt }
}
