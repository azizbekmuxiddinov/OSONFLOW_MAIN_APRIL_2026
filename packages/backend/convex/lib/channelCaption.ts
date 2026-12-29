import { readPrice } from "./productPhotos"
import { normalizeWords } from "./shop"

/**
 * A price and the sizes out of the words under a post, with no model in it.
 * A caption holds phone numbers, old prices, wholesale and monthly prices next
 * to the real one, so a price is taken only when exactly one is left. In every
 * other case `note` holds the shop's own words, for the owner to decide.
 */

export type CaptionPrice = { price?: number; priceText?: string; note?: string }

const APOSTROPHE = "['‘’ʻʼ`´]"
const SOM = `(?:so${APOSTROPHE}?m|сум|сўм|сом|uzs)`
const MILLION = "(?:mln|млн|million|миллион)"
const THOUSAND = `(?:ming|минг|тыс(?:яч[аи]?)?|т\\.?\\s?с(?:ум)?(?![а-яё])|k(?![a-z])|к(?![а-яё]))`
/** Digits as shops group them: 189 000, 189.000, 1 250 000, 1400 000. */
const AMOUNT = `\\d+(?:[ .,'’]\\d{3})+(?!\\d)|\\d+(?:[.,]\\d{1,2})?(?!\\d)`
const MONEY = new RegExp(
  // "2 mln 200" is two million two hundred thousand.
  `(?<![\\d.,])(${AMOUNT})\\s*(?:(${MILLION})\\.?(?:\\s*(\\d{3})(?![\\d.,]|\\s\\d)(?:\\s*(?:ming|минг|тыс))?)?|(${THOUSAND})\\.?)?\\s*(${SOM}(?!\\p{L}))?`,
  "giu"
)

const PRICE_WORD = /narx|нарх|цена|price|нархи|стоимост|qiymat/iu
const OLD =
  /eski|эски|avval|аввал|стар(?:ая|ой|ый)|вместо|был[ао]?(?!\p{L})|oldingi|раньше/iu
const NEW =
  /yangi\s+narx|янги\s+нарх|нов(?:ая|ой)\s+цен|chegirma|чегирма|skidka|скидк|aksiya|акци|hozir|ҳозир|сейчас|endi(?!\p{L})/iu
/** Prices of something else: many at once, one month, bringing it. */
const NOT_THIS =
  /opt[oa]m|оптом|опт(?!\p{L})|ulgurji|улгуржи|karobka|коробк|pochka|пачк|blokk?[ao]?t|dona\s*dan|donadan|donagacha|(?:от|dan)\s*\d+\s*(?:шт|dona|та(?!\p{L})|ta(?!\p{L}))|oyiga|ойига|в\s*мес|мес(?:яц)?|\d\s*oy(?!\p{L})|ой(?:га|дан)|nasiya|насия|muddatli|муддатли|рассрочк|bo.?lib\s*to.?la|boshlang|взнос|dostavka|доставк|yetkaz|етказ|cashback|keshbek|кешбек|кэшбек|bonus|бонус|зарплат|maosh|oylik|vaucher|ваучер|yutib|выигр/iu
/** After a price it only says that this is brought to the door. */
const BRINGING = /(?:yetkaz|етказ|dostavka|доставк)\p{L}*/giu
const FROM = new RegExp(`^\\s*(?:${SOM})?\\s*(?:dan|дан)(?!\\p{L})`, "iu")
const FOREIGN =
  /[$€₽]|(?<!\p{L})(?:usd|у\.?\s?е\.?|y\.?\s?e\.?|dollar\p{L}*|доллар\p{L}*|руб\p{L}*)(?!\p{L})/iu

const PHONE =
  /(?:\+?\s*998[\s().-]*)?(?<!\d)\(?\d{2}\)?[\s().-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2}(?!\d)/g

/** The caption without what only looks like money. */
const tidy = (caption: string) =>
  caption
    .replace(/[\ufe0f\u20e3]/g, "")
    .replace(/\u00a0/g, " ")
    .replace(/https?:\/\/\S+|(?:t|telegram)\.me\/\S+/gi, " ")
    .replace(/[@#][\p{L}\p{N}_]+/gu, " ")
    .replace(/\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b/g, " ")
    // 1 250 000 000 so'm has no phone in it, but 90 123 45 67 is only that.
    .replace(PHONE, (found) =>
      /^\d{1,3}(?:[ .]\d{3})+$/.test(found.trim()) ? found : " "
    )

type Found = {
  value: number
  text: string
  isLabelled: boolean
  isSure: boolean
  isOld: boolean
  isNew: boolean
  isOther: boolean
  isFrom: boolean
}

/** What a stretch of a line about one price says: up to the next amount. */
const foundIn = (line: string, above: string): Found[] => {
  const hits = Array.from(line.matchAll(MONEY)).filter(([whole]) =>
    /\d/.test(whole)
  )

  let last = { label: "", isLabelled: false }

  return hits.flatMap((hit, index) => {
    const [whole, amount, million, tail, thousand, som] = hit
    const previous = hits[index - 1]
    const before = line.slice(
      previous ? previous.index + previous[0].length : 0,
      hit.index
    )
    const after = line.slice(hit.index + whole.length, hits[index + 1]?.index)
    const isGrouped = /^\d+(?:[ .,'’]\d{3})+$/.test(amount!)
    const value =
      million && !isGrouped
        ? Math.round(Number(amount!.replace(",", ".")) * 1_000_000) +
          Number(tail ?? 0) * 1_000
        : isGrouped && !thousand && !million
          ? Number(amount!.replace(/\D/g, ""))
          : readPrice(`${amount} ${thousand ? "ming" : (million ?? "")}`)

    // "250 000 / 400 000": the second is under the same words as the first.
    if (/\p{L}/u.test(before) || !index) {
      const label = /\p{L}/u.test(before) ? before : above
      last = { label, isLabelled: PRICE_WORD.test(label) }
    }

    if (
      !value ||
      value < 1_000 ||
      value >= 1_000_000_000 ||
      FOREIGN.test(after.slice(0, 6)) ||
      /[$€₽]\s*$/.test(before)
    ) {
      return []
    }

    const { label, isLabelled } = last
    // Words between two prices belong to the second, unless in brackets.
    const own =
      index === hits.length - 1 || /^\s*[/(]/.test(after)
        ? after.slice(0, 24).replace(BRINGING, "")
        : ""

    return [
      {
        value,
        text: whole.replace(/\s+/g, " ").trim(),
        isLabelled,
        isSure:
          isLabelled ||
          Boolean(som || thousand || million) ||
          (isGrouped && !/\p{L}/u.test(after)),
        isOld: OLD.test(label),
        isNew: NEW.test(label),
        isOther: NOT_THIS.test(label) || NOT_THIS.test(own),
        isFrom:
          FROM.test(after) ||
          /(?:^|\s)от\s*$/iu.test(before) ||
          // 205.000-275.000: from one price to another.
          (index > 0 && /^\s*[-–—]\s*$/.test(before)) ||
          /^\s*[-–—]\s*\d/.test(line.slice(hit.index + whole.length)),
      },
    ]
  })
}

export const readCaptionPrice = (caption: string): CaptionPrice => {
  const lines = tidy(caption)
    .split("\n")
    .map((line) => line.trim())
  const found = lines.flatMap((line, index) => {
    const above = lines.slice(0, index).reverse().find(Boolean) ?? ""

    // "Narxi:" alone on its line speaks for the line under it.
    return foundIn(line, /\d/.test(above) || above.length > 40 ? "" : above)
  })
  const written = lines.find((line) => PRICE_WORD.test(line) && /\d/.test(line))
  const offers = found.filter((item) => item.isSure && !item.isOther)
  const current = offers.filter((item) => !item.isOld)
  const best =
    [
      current.filter((item) => item.isNew),
      current.filter((item) => item.isLabelled),
      current,
    ].find((group) => group.length) ?? []
  const values = new Set(best.map((item) => item.value))

  if (values.size === 1 && !best.some((item) => item.isFrom)) {
    return { price: best[0]!.value, priceText: best[0]!.text }
  }

  const foreign = lines.find((line) => FOREIGN.test(line) && /\d/.test(line))
  const note = best.length
    ? Array.from(new Set(best.map((item) => item.text))).join(", ")
    : (written ?? foreign ?? found.find((item) => item.isSure)?.text)

  return note ? { note: note.slice(0, 80) } : {}
}

/** Several things with a price each: "Shampun 20 000, sovun 10 000". */
export const pricedLines = (caption: string) =>
  tidy(caption)
    .split("\n")
    .filter((line) =>
      foundIn(line, "").some(
        (item) =>
          item.isLabelled &&
          item.isSure &&
          !item.isOther &&
          !item.isOld &&
          !item.isNew
      )
    ).length

/* ── sizes ──────────────────────────────────────────────────────────────── */

const SIZE_WORD =
  /(?:ra[sz]mer|размер|o['‘’ʻʼ`´]?lcham|ўлчам|улчам|size)\p{L}*/iu
const LETTERS = [
  "XXS",
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "XXL",
  "XXXL",
  "4XL",
  "5XL",
  "6XL",
]
const LETTER = "(?:XXS|XS|XXXL|XXL|XL|[2-6]XL|S|M|L)"
const MAX_SIZES = 30

const letterOf = (size: string) => {
  const upper = size
    .toUpperCase()
    .replace(/^2XL$/, "XXL")
    .replace(/^3XL$/, "XXXL")
  return LETTERS.includes(upper) ? upper : null
}

const rangeOf = (from: number, to: number) => {
  if (!(from >= 16 && to <= 74 && from < to && to - from <= 24)) {
    return null
  }

  // Clothes go 46, 48, 50; shoes 40, 41, 42.
  const step = to > 46 && from % 2 === 0 && to % 2 === 0 ? 2 : 1

  return Array.from(
    { length: Math.floor((to - from) / step) + 1 },
    (_, index) => String(from + index * step)
  )
}

const sizesIn = (text: string) => {
  const sizes: string[] = []
  const add = (size: string) => {
    if (!sizes.includes(size)) sizes.push(size)
  }
  const token = new RegExp(
    `(?<![\\p{L}\\d.,])(?:(?:от|с)\\s*)?(\\d{2,3}|${LETTER})(?:\\s*(?:[-–—]|dan|дан|до|по)\\s*(\\d{2,3}|${LETTER})(?:\\s*(?:gacha|гача))?)?(?![\\p{L}\\d%]|[.,]\\d)`,
    "giu"
  )

  for (const [, first, last] of text.replace(/_/g, " ").matchAll(token)) {
    const letter = letterOf(first!)
    const lastLetter = last ? letterOf(last) : null

    if (letter && lastLetter) {
      const [from, to] = [LETTERS.indexOf(letter), LETTERS.indexOf(lastLetter)]
      LETTERS.slice(from, to + 1).forEach(add)
    } else if (letter && !last) {
      add(letter)
    } else if (/^\d+$/.test(first!) && last && /^\d+$/.test(last)) {
      const range = rangeOf(Number(first), Number(last))
      // Heights like 98-104 are one size, not six.
      if (range) range.forEach(add)
      else if (Number(last) <= 190) add(`${first}-${last}`)
    } else if (
      /^\d+$/.test(first!) &&
      !last &&
      Number(first) >= 16 &&
      Number(first) <= 190
    ) {
      add(first!)
    }
  }

  return sizes
}

/** Only sizes that are written as sizes; a lone number is anything. */
export const readCaptionSizes = (caption: string): string[] => {
  const lines = tidy(caption).split("\n")
  const sizes = new Set<string>()

  lines.forEach((line, index) => {
    const word = line.match(SIZE_WORD)

    if (!word || /размер\s+в\s+размер/iu.test(line)) {
      return
    }

    const after = line.slice(word.index! + word[0].length)
    const rest = PRICE_WORD.test(after) ? after.split(PRICE_WORD)[0]! : after
    const own = sizesIn(rest)
    const under = rest.replace(/[^\p{L}\d]/gu, "")
      ? []
      : sizesIn(lines[index + 1] ?? "")

    for (const size of own.length ? own : under) sizes.add(size)
  })

  return sizes.size <= MAX_SIZES ? Array.from(sizes) : []
}

/* ── what a post is ─────────────────────────────────────────────────────── */

/** Sold already, and not "sotiladi" or "5000 dona sotildi". */
const SOLD =
  /(?<!\p{L})(?:sotildi|сотилди|sotib\s+bo.?lindi|продан[оаы]?|sold(?:\s*out)?|tugadi|тугади|нет\s+в\s+наличии|qolmadi|қолмади)(?!\p{L})/iu

export const isSoldPost = (post: { text: string; struck: string }) => {
  const { price, note } = readCaptionPrice(post.text)

  // Many shops cross the whole post out, or just its price, once it is gone.
  if (post.struck && !price && !note) {
    const struck = readCaptionPrice(post.struck)

    if (struck.price || struck.note || !/\p{L}/u.test(post.text)) {
      return true
    }
  }

  return post.text.split("\n").some((line) => {
    const hit = line.match(SOLD)

    return (
      hit !== null &&
      !/\d\s*(?:\+\s*)?(?:dona|дона|ta|та|шт|dan)?\s*(?:\p{L}+\s*)?$/iu.test(
        line.slice(0, hit.index)
      ) &&
      line.trim().length <= 60
    )
  })
}

export const hasPriceWord = (caption: string) => PRICE_WORD.test(caption)

/** The words that say what it is: no numbers, addresses or decoration. */
export const captionWords = (caption: string) =>
  normalizeWords(tidy(caption).replace(/\d+/g, " "))

/** How alike two captions are, from 0 to 1, whatever the numbers in them. */
export const captionLikeness = (left: string, right: string) => {
  const [a, b] = [left, right].map(
    (text) => new Set(captionWords(text).split(" ").filter(Boolean))
  ) as [Set<string>, Set<string>]
  const shared = Array.from(a).filter((word) => b.has(word)).length
  const all = a.size + b.size - shared

  return all ? shared / all : 0
}

const SAME_WORDS = 0.8

type Offer = { name: string; isExact: boolean; caption: string }

/**
 * Whether two posts are certainly about one thing. Shops put the same words
 * under every pair of shoes, so words alone are proof only when they name it;
 * otherwise the photo has to be the same as well.
 */
export const isSameProduct = (
  left: Offer,
  right: Offer,
  hasSamePhoto: boolean
) =>
  (left.isExact &&
    right.isExact &&
    captionWords(left.name) === captionWords(right.name) &&
    // "13" and "15" are words of the name, not a price.
    left.name.replace(/\D/g, "") === right.name.replace(/\D/g, "")) ||
  (hasSamePhoto && captionLikeness(left.caption, right.caption) >= SAME_WORDS)
