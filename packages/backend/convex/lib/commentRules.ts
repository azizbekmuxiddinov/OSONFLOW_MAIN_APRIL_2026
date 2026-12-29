import { salePriceIn } from "./chatSentences"
import { detectOrderUpdateLanguage } from "./orderUpdates"
import { isDiscounted } from "./sale"
import {
  groupDigits,
  isAvailable,
  normalizeWords,
  type ShopProduct,
} from "./shop"

/**
 * Which rule answers an Instagram comment, and with what. No database and no
 * model in here: the dashboard runs the very same code for "Try it", so what
 * the owner sees there is what a customer gets.
 */

export const MAX_COMMENT_RULES = 50
export const MAX_RULE_WORDS = 20
export const MAX_RULE_WORD_LENGTH = 40
/** Instagram allows 1000 bytes in a message, and Cyrillic takes two a letter. */
export const MAX_DIRECT_BYTES = 1000
export const MAX_OWN_MESSAGE = 400
export const MAX_PUBLIC_REPLY = 200

export type CommentRuleMatch = {
  /** Unset means every post. */
  mediaId?: string
  /** Every comment, whatever it says; the two below are then ignored. */
  anyComment: boolean
  asksPrice: boolean
  words: string[]
}

/* ── does this comment match ────────────────────────────────────────────── */

/** The ways people ask for a price, in the order worth showing the owner. */
export const PRICE_EXAMPLES = ["narxi?", "nechpul", "+", "цена?", "qancha"]

/** Read after `normalizeWords`: "Нархи қанча?" is "narxi kancha" here. */
const PRICE =
  /(^| )(nar[xh]\p{L}*|n[ei]ch[aie]? ?pul\p{L}*|bahosi|pul[ie] kancha|(kancha\p{L}*|skol?ko|skoka|skok)(?! (vakt|kun|soat|razmer|dney|dnya|vremen|chasov|raz )\p{L}*)|t?cen[auiy]|t?cenni[kc]\p{L}*|tsen[auiy]|stoimost\p{L}*|poche?m|pochyom|pochom|prays|prais|price\p{L}*|hov much|cost)(?= |$)/u

/** Kept apart: "цены" is spelled "seni" below, which is Uzbek for "you". */
const PRICE_IN_RUSSIAN = /(^|[^а-яё])(цен[аыуе]|ценник[а-яё]*)(?![а-яё])/i

/** Under a shop's post a bare plus means "me too, tell me more". */
const onlyPluses = (text: string) => /^[+＋➕\s]+$/u.test(text)

export const asksPrice = (text: string) =>
  onlyPluses(text) ||
  PRICE_IN_RUSSIAN.test(text) ||
  PRICE.test(normalizeWords(text))

/** Whether the comment says one of the owner's own words, however spelled. */
export const saysWord = (text: string, word: string) => {
  const wanted = normalizeWords(word).split(" ").filter(Boolean)

  // A plus or an emoji: letters are all `normalizeWords` keeps.
  if (wanted.length === 0) {
    const sign = word.trim()

    return sign === "+"
      ? onlyPluses(text)
      : Boolean(sign) && text.includes(sign)
  }

  const said = normalizeWords(text).split(" ").filter(Boolean)

  return said.some((_, start) =>
    wanted.every((part, index) => {
      const heard = said[start + index]

      if (heard === undefined) {
        return false
      }

      // Uzbek and Russian hang endings on a word: "razmer" is in "razmerlar".
      return (
        heard === part ||
        (index === wanted.length - 1 &&
          part.length >= 4 &&
          !/\d/.test(part) &&
          heard.startsWith(part))
      )
    })
  )
}

const matchesText = (rule: CommentRuleMatch, text: string) =>
  rule.anyComment ||
  (rule.asksPrice && asksPrice(text)) ||
  rule.words.some((word) => saysWord(text, word))

/**
 * The one rule that answers: a rule for this very post before one for every
 * post, then one that waits for certain words before one for any comment, then
 * the older one.
 */
export const pickRule = <T extends CommentRuleMatch & { createdAt: number }>(
  rules: T[],
  { text, mediaId }: { text: string; mediaId?: string }
): T | null =>
  rules
    .filter(
      (rule) =>
        (rule.mediaId === undefined || rule.mediaId === mediaId) &&
        matchesText(rule, text)
    )
    .sort(
      (left, right) =>
        Number(right.mediaId !== undefined) -
          Number(left.mediaId !== undefined) ||
        Number(left.anyComment) - Number(right.anyComment) ||
        left.createdAt - right.createdAt
    )[0] ?? null

/* ── the message ────────────────────────────────────────────────────────── */

export type CommentSpeech = "uz" | "uzCyrillic" | "ru" | "en"

const UZBEK_CYRILLIC =
  /[ўқғҳ]|(^| )(нарх|нечпул|неча|канча|борми|керак|канака)/i
const RUSSIAN_LATIN =
  /(^| )(skol?ko|skoka|[ct]?sena|cena|poche?m|pochom|stoimost)( |$)/

/**
 * A comment is one or two words, often none at all ("+"), so where it says
 * nothing the post and then the shop's own words decide.
 */
export const speechOfComment = (
  text: string,
  shopWords: string[] = []
): CommentSpeech => {
  if (/[а-яёўқғҳ]/i.test(text)) {
    return UZBEK_CYRILLIC.test(text) ||
      detectOrderUpdateLanguage([text]) === "uz"
      ? "uzCyrillic"
      : "ru"
  }

  if (RUSSIAN_LATIN.test(normalizeWords(text))) {
    return "ru"
  }

  return (
    detectOrderUpdateLanguage([text]) ??
    (asksPrice(text) && /\p{L}/u.test(text)
      ? "uz"
      : detectOrderUpdateLanguage(shopWords)) ??
    "uz"
  )
}

type Sentences = {
  hello: string
  sum: string
  /** Before the list of what is left. */
  have: string
  askOption: string
  askOrder: string
  askQuestion: string
  soldOut: (name: string) => string
}

const SENTENCES: Record<CommentSpeech, Sentences> = {
  uz: {
    hello: "Assalomu alaykum!",
    sum: "so'm",
    have: "Hozir bor",
    askOption: "Qaysi biri kerak? Buyurtmani shu yerda qabul qilamiz.",
    askOrder: "Buyurtma berasizmi? Shu yerga yozing.",
    askQuestion: "Savolingiz bo'lsa, shu yerga yozing.",
    soldOut: (name) =>
      `${name} hozircha tugagan. Shunga o'xshashini ko'rsataylikmi?`,
  },
  uzCyrillic: {
    hello: "Ассалому алайкум!",
    sum: "сўм",
    have: "Ҳозир бор",
    askOption: "Қайси бири керак? Буюртмани шу ерда қабул қиламиз.",
    askOrder: "Буюртма берасизми? Шу ерга ёзинг.",
    askQuestion: "Саволингиз бўлса, шу ерга ёзинг.",
    soldOut: (name) => `${name} ҳозирча тугаган. Шунга ўхшашини кўрсатайликми?`,
  },
  ru: {
    hello: "Здравствуйте!",
    sum: "сум",
    have: "Есть в наличии",
    askOption: "Какой вариант вам нужен? Заказ примем прямо здесь.",
    askOrder: "Оформим заказ? Напишите сюда.",
    askQuestion: "Если есть вопросы, напишите сюда.",
    soldOut: (name) => `${name}: сейчас нет в наличии. Показать похожее?`,
  },
  en: {
    hello: "Hello!",
    sum: "so'm",
    have: "In stock",
    askOption: "Which one would you like? You can order right here.",
    askOrder: "Would you like to order? Just write here.",
    askQuestion: "If you have a question, just write here.",
    soldOut: (name) =>
      `${name} is sold out for now. Shall we show you something similar?`,
  },
}

const MAX_OPTIONS_SHOWN = 12

/** The product as it is on the list this very moment. */
export const productMessage = (
  product: ShopProduct,
  speech: CommentSpeech,
  { takesOrders }: { takesOrders: boolean }
) => {
  const say = SENTENCES[speech]

  if (!isAvailable(product)) {
    return `${say.hello} ${say.soldOut(product.name)}`
  }

  const options = (product.options ?? [])
    .filter((option) => option.stock !== 0)
    .map((option) => option.name)
  const shown = options.slice(0, MAX_OPTIONS_SHOWN).join(", ")

  const price = isDiscounted(product)
    ? salePriceIn(
        {
          language: speech === "uzCyrillic" ? "uz" : speech,
          isCyrillicUzbek: speech === "uzCyrillic",
        },
        product
      )
    : `${groupDigits(product.price)} ${say.sum}`

  return [
    `${say.hello} ${product.name}: ${price}.`,
    ...(options.length
      ? [
          `${say.have}: ${shown}${options.length > MAX_OPTIONS_SHOWN ? "…" : "."}`,
        ]
      : []),
    !takesOrders
      ? say.askQuestion
      : options.length
        ? say.askOption
        : say.askOrder,
  ].join("\n")
}

/**
 * What goes to Direct: the product as it is now, the owner's own words, or one
 * after the other. Null when the product is gone and there is nothing else.
 */
export const directMessage = ({
  product,
  message,
  speech,
  takesOrders,
}: {
  product: ShopProduct | null
  message?: string
  speech: CommentSpeech
  takesOrders: boolean
}) =>
  [
    product?.isActive
      ? productMessage(product, speech, { takesOrders })
      : undefined,
    message?.trim() || undefined,
  ]
    .filter(Boolean)
    .join("\n") || null

/** Cut between letters so that Instagram never refuses it for its length. */
export const fitDirect = (text: string) => {
  const size = (value: string) => new TextEncoder().encode(value).length

  if (size(text) <= MAX_DIRECT_BYTES) {
    return text
  }

  let kept = text

  while (size(kept) > MAX_DIRECT_BYTES - 3) {
    kept = Array.from(kept).slice(0, -1).join("")
  }

  return `${kept.trimEnd()}…`
}
