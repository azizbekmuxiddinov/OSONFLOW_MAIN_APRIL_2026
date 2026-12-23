/**
 * How the landing page's live demo finds an answer.
 *
 * Samples are matched in the browser and cost nothing. A visitor's own site is
 * ranked here too, and only its best three passages go to the model
 * (/api/demo/answer), which decides whether one of them really answers.
 */
import { DEMO_SAMPLES, type DemoLanguage, type SampleKey } from "./demo-samples"

export type Passage = {
  title: string
  text: string
  url: string
  sig?: string
  terms: string[]
}

export type Outcome =
  | { kind: "answer"; text: string; passage: Passage; score: number }
  | { kind: "handoff"; reason: "missing" | "asked" }
  | { kind: "nudge" }

export type SiteError =
  | "invalid_url"
  | "unreachable"
  | "no_text"
  | "rate_limited"

/** Below this share of the question covered, the chat goes to a person. */
export const MATCH_BAR = 0.55

const STOP = new Set(
  [
    "a an the is are was be do does did you your we our us i me my it its this that of to in on at for with and or but can could would will should how what when where which who why much many any there have has had please tell about get after before",
    "va bilan uchun ham bu shu u men mening siz sizda sizning sizlar biz bizda bormi bor mi qanday qancha qachon qayerda qayer nima necha nechta mumkinmi mumkin kerak iltimos bir keyin oldin bo'ladimi boladimi qilsa bo'lsa",
    "и в во на с со по к у о об от до за для из что как где когда какой какая какие сколько ли есть можно мне меня мой моя я вы вас ваш это то не да нет бы же пожалуйста а или но через после",
  ].flatMap((words) => words.split(" "))
)
const GREETING =
  /^(hi|hello|hey|salom|assalomu alaykum|assalom|привет|здравствуйте|добрый день)[\s!.,?]*$/i
const ASKED_FOR_PERSON =
  /\b(human|real person|a person|operator|manager|live agent)\b|operator|menejer|odam bilan|xodim bilan|с человеком|живым|оператор|менеджер/i

const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[‘’ʻʼ`´]/g, "'")
    .replace(/ё/g, "е")

const stem = (word: string) => {
  const bare = word.replace(/'/g, "")
  if (bare.length >= 6) return bare.slice(0, 5)
  return bare.length === 5 ? bare.slice(0, 4) : bare
}

export const termsOf = (text: string) => [
  ...new Set(
    (normalize(text).match(/[\p{L}\p{N}']+/gu) ?? [])
      .filter((word) => word.length > 1 && !STOP.has(word))
      .map(stem)
      .filter((s) => s.length > 1)
  ),
]

const same = (a: string, b: string) =>
  a === b ||
  (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)))

/**
 * Customers and websites rarely use the same word ("where are you?" vs
 * "address"), so on a real site these groups widen the search. The model still
 * decides whether a passage answers. Samples keep strict matching.
 */
const RELATED = [
  "where located location address branch shop store find qayerda joylashgan manzil manzilingiz filial do'kon где находитесь адрес расположены филиал магазин",
  "deliver delivery shipping courier yetkazib yetkazish dostavka kuryer доставка доставляете курьер",
  "pay payment card cash installments credit to'lov to'lash karta naqd muddatli nasiya оплата оплатить карта наличные рассрочка кредит",
  "hours open schedule time working ish vaqti vaqtingiz ochiq soat jadval график работы работаете часы режим",
  "price cost much narx narxi qancha turadi цена стоимость сколько стоит",
  "return refund exchange qaytarish qaytarsam almashtirish возврат вернуть обмен",
  "phone call contact telefon aloqa qo'ng'iroq телефон контакты связаться позвонить",
].map(termsOf)

const relatedTerms = (terms: string[]) =>
  [
    ...new Set(
      RELATED.filter((group) =>
        group.some((g) => terms.some((t) => same(g, t)))
      ).flat()
    ),
  ].filter((g) => !terms.some((t) => same(g, t)))

/** Passages ranked by how much of the question they cover, rarer words counting more. */
export const rank = (question: string, passages: Passage[], widen: boolean) => {
  const terms = termsOf(question)
  if (!terms.length || !passages.length) return []
  const count = passages.length
  const weights = terms.map((q) => {
    const df = passages.filter((p) => p.terms.some((t) => same(t, q))).length
    // A word the pages never use counts as fully as a rare one: missing the
    // key word means there is no answer.
    return {
      q,
      w: df ? Math.log(1 + count / df) : Math.log(1 + count),
      known: df > 0,
    }
  })
  const total = weights.reduce((sum, x) => sum + x.w, 0)
  const extra = widen ? relatedTerms(terms) : []

  return passages
    .map((passage) => {
      const covered = weights.reduce(
        (sum, x) =>
          sum + (x.known && passage.terms.some((t) => same(t, x.q)) ? x.w : 0),
        0
      )
      const near = extra.reduce(
        (sum, g) => sum + (passage.terms.some((t) => same(t, g)) ? 0.5 : 0),
        0
      )
      const score = Math.min(1, (covered + Math.min(near, total * 0.5)) / total)
      return { passage, score }
    })
    .filter((match) => match.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score || a.passage.text.length - b.passage.text.length
    )
}

export const samplePassages = (
  key: SampleKey,
  language: DemoLanguage
): Passage[] =>
  DEMO_SAMPLES[key].pages.map((page) => ({
    title: page.title[language],
    text: page.text[language],
    url: "",
    terms: termsOf(
      `${page.text[language]} ${page.keys[language]} ${page.title[language]}`
    ),
  }))

const askModel = async (
  question: string,
  passages: Passage[],
  language: DemoLanguage
): Promise<Outcome> => {
  const ranked = rank(question, passages, true)
  // Nothing shares a word with the question: hand off without a model call.
  if (!ranked.length || ranked[0]!.score < 0.25) {
    return { kind: "handoff", reason: "missing" }
  }
  const top = ranked.slice(0, 3)
  try {
    const response = await fetch("/api/demo/answer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question,
        lang: language,
        passages: top.map(({ passage: { title, url, text, sig } }) => ({
          title,
          url,
          text,
          sig,
        })),
      }),
    })
    const data = (await response.json()) as {
      error?: string
      found?: boolean
      answer?: string
      passage?: number
    }
    if (!response.ok || data.error) throw new Error(data.error)
    if (!data.found || !data.answer) {
      return { kind: "handoff", reason: "missing" }
    }
    const cited = top[data.passage ?? 0] ?? top[0]!
    return { kind: "answer", text: data.answer, ...cited }
  } catch {
    // The model is a nicety, not a dependency: quote the best passage instead.
    const best = ranked[0]!
    return best.score >= MATCH_BAR
      ? { kind: "answer", text: best.passage.text, ...best }
      : { kind: "handoff", reason: "missing" }
  }
}

export const findAnswer = async (
  question: string,
  passages: Passage[],
  language: DemoLanguage,
  isSite: boolean
): Promise<Outcome> => {
  if (ASKED_FOR_PERSON.test(question)) {
    return { kind: "handoff", reason: "asked" }
  }
  if (GREETING.test(question) || !termsOf(question).length) {
    return { kind: "nudge" }
  }
  if (isSite) return askModel(question, passages, language)

  const best = rank(question, passages, false)[0]
  return best && best.score >= MATCH_BAR
    ? { kind: "answer", text: best.passage.text, ...best }
    : { kind: "handoff", reason: "missing" }
}

const SITE_ASKS: Record<DemoLanguage, string[]> = {
  en: ["Do you deliver?", "How can I pay?", "Where are you located?"],
  ru: ["Есть доставка?", "Как можно оплатить?", "Где вы находитесь?"],
  uz: ["Yetkazib berasizmi?", "Qanday to'lash mumkin?", "Manzilingiz qayerda?"],
}

/** Suggestions are asked in the site's own language, because matching starts from its words. */
const siteLanguage = (passages: Passage[]): DemoLanguage => {
  const sample = passages
    .slice(0, 60)
    .map((p) => p.text)
    .join(" ")
  const letters = sample.match(/\p{L}/gu)?.length ?? 0
  const cyrillic = sample.match(/\p{Script=Cyrillic}/gu)?.length ?? 0
  if (letters && cyrillic / letters > 0.3) return "ru"
  return /\b(va|uchun|bilan|yetkazib|mahsulot|narxi|buyurtma)\b|o['‘’ʻ]|g['‘’ʻ]/i.test(
    sample
  )
    ? "uz"
    : "en"
}

export const looksLikeAddress = (value: string) =>
  !/\s/.test(value) && /\.[a-z]{2,}/i.test(value)

export const readSite = async (
  url: string
): Promise<
  | { error: SiteError }
  | { host: string; pageCount: number; passages: Passage[]; asks: string[] }
> => {
  try {
    const response = await fetch("/api/demo/read-site", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    })
    const data = (await response.json()) as {
      error?: SiteError
      host: string
      pageCount: number
      passages: Omit<Passage, "terms">[]
    }
    if (!response.ok || data.error) {
      return { error: data.error ?? "unreachable" }
    }
    const passages = data.passages.map((p) => ({
      ...p,
      terms: termsOf(`${p.title} ${p.text}`),
    }))
    return {
      host: data.host,
      pageCount: data.pageCount,
      passages,
      asks: SITE_ASKS[siteLanguage(passages)],
    }
  } catch {
    return { error: "unreachable" }
  }
}
