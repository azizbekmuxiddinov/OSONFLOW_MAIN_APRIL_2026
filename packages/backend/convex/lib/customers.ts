import { normalizeWords } from "./shop"

/**
 * The rules for telling customers apart and finding them again, with no
 * database in them.
 */

export const MAX_CUSTOMER_TAGS = 8
export const MAX_ORGANIZATION_TAGS = 50
export const MAX_TAG_LENGTH = 24
export const MAX_NOTE_LENGTH = 2000
export const MAX_CUSTOMER_NAME_LENGTH = 80
const MAX_SEARCH_WORDS = 8

/**
 * 0000000 or 123456789, typed to get past the question: it says nothing about
 * who this is. A real number may well end that way, so only a whole one counts.
 */
const isMadeUp = (digits: string) => {
  const local = digits.replace(/^998(?=\d{9}$)/, "")

  return /^(\d)\1+$/.test(local) || "1234567890".startsWith(local)
}

/**
 * One spelling for a phone number however it was written, so the same person
 * is recognised in the next chat. Null when there is no number to go by.
 */
export const customerPhone = (value: string | null | undefined) => {
  let digits = (value ?? "").replace(/\D/g, "").replace(/^00/, "")

  // "+998 (0) 90 …" and the old way of dialling, "8 90 …".
  digits = digits.replace(/^9980(?=\d{9}$)/, "998")
  digits = digits.replace(/^8(?=\d{9}$)/, "998")
  // A Russian or Kazakh mobile dialled from inside the country.
  digits = digits.replace(/^8(?=[79]\d{9}$)/, "7")

  if (digits.length < 7 || digits.length > 15 || isMadeUp(digits)) {
    return null
  }

  if (digits.length === 9) return `+998${digits}`

  return digits.length > 9 ? `+${digits}` : digits
}

export const phoneKey = (phone: string) => `phone:${phone}`
export const contactKey = (contactSessionId: string) =>
  `contact:${contactSessionId}`

/* ── tags ───────────────────────────────────────────────────────────────── */

/** "VIP", "vip" and "ВИП" are one tag. */
export const tagKey = (tag: string) => normalizeWords(tag)

export const cleanTag = (tag: string) => tag.replace(/\s+/g, " ").trim()

/* ── search ─────────────────────────────────────────────────────────────── */

/**
 * The search index finds words by how they begin. Storing every ending of the
 * phone number makes any run of its digits a beginning.
 */
const phoneWords = (phone: string | undefined) => {
  const digits = (phone ?? "").replace(/\D/g, "")

  return Array.from({ length: Math.max(0, digits.length - 2) }, (_, start) =>
    digits.slice(start)
  )
}

export const customerSearchText = (customer: {
  name?: string
  teamName?: string
  phone?: string
  email?: string
  handle?: string
  tags?: string[]
}) =>
  Array.from(
    new Set(
      [
        customer.teamName,
        customer.name,
        customer.handle,
        customer.email,
        ...(customer.tags ?? []),
      ]
        .flatMap((value) => normalizeWords(value ?? "").split(" "))
        .concat(phoneWords(customer.phone))
        .filter(Boolean)
    )
  ).join(" ")

/** The words to look for; digits typed with spaces are one number. */
export const searchWords = (search: string) => {
  const isNumber = /^[\d\s()+\-.]+$/.test(search) && /\d/.test(search)

  return isNumber
    ? [search.replace(/\D/g, "")]
    : normalizeWords(search)
        .split(" ")
        .filter(Boolean)
        .slice(0, MAX_SEARCH_WORDS)
}

export const matchesWords = (searchText: string, words: string[]) => {
  const known = searchText.split(" ")

  return words.every((word) => known.some((item) => item.startsWith(word)))
}
