/**
 * The rules of ordering on the shop page. The page imports this file too, so a
 * customer hears about a wrong phone number while typing it, and it stays free
 * of other imports to keep that page light; the server checks everything again.
 */

export const MAX_CART_LINES = 20
export const MAX_NAME = 60
export const MAX_ADDRESS = 300
export const MAX_NOTE = 300

export type CartLine = { id: string; option?: string; quantity: number }

export type BuyerDetails = {
  name: string
  phone: string
  address: string
  note?: string
}

export type BuyerField = "name" | "phone" | "address"

/** One line, without the control and direction marks that break a message. */
const tidy = (value: string, max: number) =>
  value
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)

/**
 * A number a courier can call: nine digits after +998, or a full foreign
 * number written with its plus. Null for anything else.
 */
export const readPhone = (value: string) => {
  const digits = value.replace(/\D/g, "")

  if (digits.length === 9 && /^[2-9]/.test(digits)) {
    return `+998${digits}`
  }

  if (digits.startsWith("998")) {
    return /^998[2-9]\d{8}$/.test(digits) ? `+${digits}` : null
  }

  return value.trim().startsWith("+") && /^[1-9]\d{9,14}$/.test(digits)
    ? `+${digits}`
    : null
}

/** The first field somebody could not be reached with, or tidy details. */
export const readDetails = (
  details: BuyerDetails
): { details: BuyerDetails } | { missing: BuyerField } => {
  const name = tidy(details.name, MAX_NAME)
  const phone = readPhone(details.phone)
  const address = tidy(details.address, MAX_ADDRESS)
  const note = tidy(details.note ?? "", MAX_NOTE)

  if (!/\p{L}{2}/u.test(name)) return { missing: "name" }
  if (!phone) return { missing: "phone" }
  if (address.length < 5 || !/\p{L}{2}/u.test(address)) {
    return { missing: "address" }
  }

  return { details: { name, phone, address, ...(note ? { note } : {}) } }
}
