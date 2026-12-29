import type { Doc } from "../_generated/dataModel"
import { DAY_MS } from "./autopilotRules"

/** What a review may hold and when it shows by itself. No database. */

export const MAX_REVIEW_TEXT = 600
export const MAX_REVIEW_PHOTOS = 3
export const MAX_REVIEW_PHOTO_BYTES = 600 * 1024
const MAX_SHOWN_NAME = 40
const MAX_ANSWER = 600

/** For so long a customer can change what they wrote. */
export const REVIEW_CHANGE_MS = 7 * DAY_MS
/** For so long after it was sent a link takes a first review. */
export const REVIEW_LINK_MS = 60 * DAY_MS
/** Below this the assistant does not speak of an average. */
export const ENOUGH_REVIEWS = 3
export const BAD_STARS = 2

type Review = Doc<"reviews">

const clean = (text: string, limit: number) =>
  Array.from(
    text
      .replace(
        /[\u0000-\u0009\u000b-\u001f\u007f\u200b\u202a-\u202e\u2066-\u2069]/g,
        " "
      )
      .replace(/\n{3,}/g, "\n\n")
      .trim()
  )
    .slice(0, limit)
    .join("")
    .trim()

export const cleanReviewText = (text: string | undefined) =>
  clean(text ?? "", MAX_REVIEW_TEXT) || undefined

export const cleanAnswer = (text: string) =>
  clean(text, MAX_ANSWER) || undefined

/** "Dilnoza Karimova" → "Dilnoza K.": enough to be a person, not enough to find one. */
export const defaultShownName = (customerName: string) => {
  const [first = "", second] = customerName.trim().split(/\s+/)
  const initial =
    second && /^\p{L}/u.test(second) ? Array.from(second)[0] : null

  return /^\p{L}/u.test(first)
    ? clean(
        initial ? `${first} ${initial.toUpperCase()}.` : first,
        MAX_SHOWN_NAME
      )
    : ""
}

const CONTACT = /\d[\d\s().-]{5,}\d|@\w{3,}|https?:|www\.|\w\.\w{2,}\//i

/** A phone number or an address of any kind is not a name. */
export const cleanShownName = (name: string, customerName: string) => {
  const chosen = clean(name.replace(/\n/g, " "), MAX_SHOWN_NAME)

  return chosen && !CONTACT.test(chosen)
    ? chosen
    : defaultShownName(customerName)
}

/** Links, usernames and phone numbers: an advert, or somebody's own details. */
const hasContacts = (text: string) =>
  CONTACT.test(text) ||
  /\b[\w-]+\.(?:uz|ru|com|net|org|me|info|shop|store|link|site)\b/i.test(text)

export const showsByItself = (
  publish: Doc<"reviewSettings">["publish"],
  review: Pick<Review, "stars" | "text" | "photos">
) =>
  publish === "all" ||
  (publish === "good" &&
    review.stars >= 4 &&
    review.photos.length === 0 &&
    !hasContacts(review.text ?? ""))

/**
 * What a review adds to the number customers see. Every real one counts, also
 * while it waits for the owner and when only its words were taken down, so a
 * low one cannot be made to disappear by not looking at it.
 */
export const reviewWeight = (review: Review | null) =>
  review && !(review.status === "hidden" && review.hiddenReason !== "personal")
    ? { stars: review.stars, count: 1 }
    : { stars: 0, count: 0 }

export type Rating = { average: number; count: number }

export const ratingOf = (
  product: Pick<Doc<"products">, "ratingSum" | "ratingCount">
): Rating | null =>
  product.ratingCount
    ? {
        average:
          Math.round(((product.ratingSum ?? 0) / product.ratingCount) * 10) /
          10,
        count: product.ratingCount,
      }
    : null

/** "4,8", and "4.8" in English. */
export const averageText = (average: number, language: "uz" | "ru" | "en") =>
  language === "en" ? String(average) : String(average).replace(".", ",")

/** Is it any good, what do people say about it. */
export const asksIfGood = (text: string) =>
  /(yaxshi ?mi|zo'?r ?mi|qanaqa ekan|qanday ekan|sifat|sharh|otziv|izoh|baho(si|lar)|ishonch|maqta|yoqdimi|arziydimi|olganlar|nima dey|олганлар|покупател|яхшими|сифат|шарҳ|шарх|баҳо|ишонч|арзийдими|отзыв|оценк|рейтинг|хорош|качеств|стоит ли|нормальн|review|rating|quality|any good|buyers|is (it|this|that) good|worth)/i.test(
    text.replace(/[‘’ʻʼ`]/g, "'")
  )

/** What language such a question is in, when it is too short to tell otherwise. */
export const languageOfAsking = (text: string) =>
  /[а-яёўқғҳ]/i.test(text)
    ? /[ўқғҳ]|яхши|олганлар|сифат|арзий/i.test(text)
      ? { language: "uz" as const, isCyrillicUzbek: true }
      : { language: "ru" as const, isCyrillicUzbek: false }
    : {
        language: /\b(review|rating|quality|good|buyers|worth|is|the)/i.test(
          text
        )
          ? ("en" as const)
          : ("uz" as const),
        isCyrillicUzbek: false,
      }

const REVIEW_LINK = /\/review\/[\w-]{43}/g

/**
 * A message as the team may see it. Whoever has a customer's review link can
 * write as that customer, so in the inbox it is cut short.
 */
export const hideReviewLink = <T extends { text?: string }>(message: T): T =>
  message.text?.includes("/review/")
    ? (JSON.parse(
        JSON.stringify(message).replace(REVIEW_LINK, "/review/…")
      ) as T)
    : message
