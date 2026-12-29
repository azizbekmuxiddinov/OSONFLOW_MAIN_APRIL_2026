/**
 * The secret in a courier's link. Whoever has the link has the page, so it is
 * 32 random bytes, and only its hash is kept.
 */

const TOKEN = /^[A-Za-z0-9_-]{43}$/

/** Only in an action: there the random numbers are really random. */
export const newLinkToken = () =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "")

/** Null for anything that cannot be one of ours. */
export const hashLinkToken = async (token: string) => {
  if (!TOKEN.test(token)) {
    return null
  }

  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token)
  )

  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
}
