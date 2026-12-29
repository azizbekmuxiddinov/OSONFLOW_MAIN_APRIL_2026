/** Reading a price off a photo or a caption, with no model in it. */

export const PHOTOS_PER_CALL = 5
export const MAX_IMPORT_PHOTOS = 20
export const MAX_READ_BYTES = 600 * 1024

const MULTIPLIERS: Array<[RegExp, number]> = [
  [/^\s*(mln|млн|million|миллион)/i, 1_000_000],
  [/^\s*(ming|минг|тыс|k(?![a-z])|к(?![а-яё]))/i, 1_000],
]
const OTHER_MONEY = /[$€₽]|usd|у\.\s?е|y\.\s?e|dollar|доллар|руб/i

/**
 * The so'm in the exact words the model copied: "189.000 so'm", "189 ming",
 * "1,2 mln". The model only copies; turning words into money happens here, and
 * anything that is not plainly one price in so'm is left for the owner.
 */
export const readPrice = (written: string | null | undefined) => {
  const text = written?.replace(/\u00a0/g, " ").trim() ?? ""
  const found = [...text.matchAll(/\d+(?:[ .,'’]\d+)*/g)]

  if (found.length !== 1 || OTHER_MONEY.test(text)) {
    return undefined
  }

  const number = found[0]![0]
  const after = text.slice(found[0]!.index + number.length)
  const times = MULTIPLIERS.find(([word]) => word.test(after))?.[1]
  const isGrouped = /^\d{1,3}(?:[ .,'’]\d{3})+$/.test(number)
  const value =
    times && !isGrouped
      ? Number(number.replace(/[ '’]/g, "").replace(",", ".")) * times
      : isGrouped || /^\d+$/.test(number)
        ? Number(number.replace(/\D/g, "")) * (times ?? 1)
        : NaN

  // Under a thousand so'm it is a size or an age; far above, a phone number.
  return Number.isFinite(value) && value >= 1_000 && value < 1_000_000_000
    ? Math.round(value)
    : undefined
}

/** A price said to come from the caption has to be in the caption. */
export const isWrittenIn = (written: string, caption: string) => {
  const digits = (value: string) => value.replace(/\D/g, "")

  return digits(written).length > 0 && digits(caption).includes(digits(written))
}

export type ProductDraft = {
  /** Which of the photos sent show it; the first is the best one. */
  photos: number[]
  name: string
  description: string
  price?: number
  /** The words the price was read from, for the owner to check against. */
  priceText?: string
  sizes: string[]
}
