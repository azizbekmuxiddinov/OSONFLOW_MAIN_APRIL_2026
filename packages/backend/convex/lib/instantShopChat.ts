import { moneyIn, say, speechOf, type Speech } from "./chatSentences"
import { normalizeWords, scoreProduct, searchProducts } from "./shop"
import type { OrderUpdateLanguage } from "./orderUpdates"

/**
 * Answers about the goods of a previewed shop. A model may say which of them
 * was meant; every sentence, price and size is put together here.
 */

export type ChatProduct = {
  name: string
  description: string | null
  price: number
  sizes: string[]
}

type Wants = {
  price: boolean
  size: boolean
  /** One size that was named: "42", "XL". */
  sizeNamed: string | null
  cheapest: boolean
  list: boolean
  /** Delivery, address, payment: nothing a post says for certain. */
  unknown: boolean
}

export type InstantAnswer =
  | { kind: "answer"; text: string }
  /** Nothing was recognised; a model may point at products. */
  | { kind: "unsure" }

const PRICE =
  /narx|нарх|qancha|қанча|канча|nech|неч|цен[аыу]|стоит|стоимост|сколько|поч[её]м|price|how much|cost/iu
const SIZE = /ra[sz]mer|размер|o['‘’ʻʼ`´]?lcham|ўлчам|\bsize/iu
const CHEAPEST = /arzon|арзон|деш[её]в|недорог|cheap/iu
const LIST =
  /nima(?:lar)?\s+bor|нима(?:лар)?\s+бор|nimalar|нималар|assortiment|ассортимент|что\s+(?:у\s+вас\s+)?есть|что\s+прода|what\s+(?:do\s+you|have\s+you)|katalog|каталог|catalog/iu
const UNKNOWN =
  /yetkaz|етказ|dostavk|доставк|deliver|shipping|manzil|манзил|адрес|address|qayerda|қаерда|где\s+(?:вы|наход)|where\s+are|to['‘’ʻʼ`´]lov|тўлов|оплат|\bpay|nasiya|насия|рассрочк|muddatli|муддатли|qaytar|қайтар|вернуть|возврат|return|refund|kafolat|кафолат|гаранти|warranty|skidka|скидк|chegirma|чегирма|discount|soat\s+necha|работаете|ish\s+vaqt/iu
const NOISE =
  /ra[sz]mer\p{L}*|размер\p{L}*|o['‘’ʻʼ`´]?lcham\p{L}*|ўлчам\p{L}*|\bsizes?\b|narx\p{L}*|нарх\p{L}*|qancha\p{L}*|қанча\p{L}*|канча\p{L}*|necha\p{L}*|nechi\p{L}*|неча\p{L}*|нечи\p{L}*|\bpul\p{L}*|пул\p{L}*|цен[аыу]|стоит|стоимость|сколько|поч[её]м|how much|prices?|\bcosts?\b|\b(?:is|are|the|you|have|does|do|it|this|for|of|and|in|a)\b|(?<!\p{L})(?:bormi|bor|борми|бор|qaysi|қайси|kerak|керак|есть|ли|у|вас|какой|какая|какие|и|в|на|мне|нужен|нужна|нужны|bu|бу|shu|шу|eng|энг|ham|va|menga|sizda|сизда|qanday|қандай|salom|салом|assalomu|alaykum|здравствуйте|привет|hello|hi)(?!\p{L})/giu

const wantsOf = (question: string): Wants => ({
  price: PRICE.test(question),
  size: SIZE.test(question),
  sizeNamed:
    question
      .match(/(?<![\p{L}\d])(\d{2}|X{0,3}[SL]|M|[2-6]XL)(?![\p{L}\d])/iu)?.[1]
      ?.toUpperCase() ?? null,
  cheapest: CHEAPEST.test(question),
  list: LIST.test(question),
  unknown: UNKNOWN.test(question),
})

/** How sure a search has to be: a whole word of the name, or nearly. */
const SURE = 2.4
const MAX_LISTED = 4

/** The language of the question itself, not of a product named in it. */
const speechFor = (
  question: string,
  language: OrderUpdateLanguage,
  products: ChatProduct[] = []
): Speech => {
  const own = products.reduce(
    (text, { name }) => text.replace(name, " "),
    question
  )

  return (
    speechOf([{ role: "user", text: own }]) ?? {
      language,
      isCyrillicUzbek: false,
    }
  )
}

const priced = (speech: Speech, product: ChatProduct) =>
  `${product.name}: ${moneyIn(speech, product.price)}`

const listOf = (speech: Speech, products: ChatProduct[]) => {
  const rest = products.length - MAX_LISTED
  const lines = products
    .slice(0, MAX_LISTED)
    .map((product) => priced(speech, product))

  if (rest > 0) {
    lines.push(
      say(
        speech,
        {
          uz: "Yana {rest} ta mahsulot bor.",
          ru: "Ещё товаров: {rest}.",
          en: "{rest} more in the shop.",
        },
        { rest: String(rest) }
      )
    )
  }

  return lines.join("\n")
}

const about = (speech: Speech, product: ChatProduct, wants: Wants) => {
  const sizes = product.sizes.join(", ")
  const asked = wants.sizeNamed
  const parts = [`${priced(speech, product)}.`]

  if ((wants.size || asked) && !sizes) {
    parts.push(
      say(speech, {
        uz: "Postda o'lchamlar yozilmagan.",
        ru: "В посте размеры не указаны.",
        en: "The post doesn't list sizes.",
      })
    )
  } else if (asked && wants.size) {
    const has = product.sizes.some((size) => size.toUpperCase() === asked)
    parts.push(
      say(
        speech,
        has
          ? {
              uz: "{asked} o'lcham postda bor.",
              ru: "Размер {asked} в посте есть.",
              en: "Size {asked} is in the post.",
            }
          : {
              uz: "Postda {asked} o'lcham yo'q, borlari: {sizes}.",
              ru: "Размера {asked} в посте нет, есть: {sizes}.",
              en: "Size {asked} isn't in the post, these are: {sizes}.",
            },
        { asked, sizes }
      )
    )
  } else if (sizes) {
    parts.push(
      say(
        speech,
        {
          uz: "O'lchamlar: {sizes}.",
          ru: "Размеры: {sizes}.",
          en: "Sizes: {sizes}.",
        },
        { sizes }
      )
    )
  }

  if (!wants.price && !wants.size && product.description) {
    parts.push(`${product.description.replace(/[.\s]+$/, "")}.`)
  }

  return parts.join(" ")
}

export const answerAbout = (
  question: string,
  chosen: ChatProduct[],
  language: OrderUpdateLanguage
) => {
  const speech = speechFor(question, language, chosen)

  return chosen.length === 1
    ? about(speech, chosen[0]!, wantsOf(question))
    : listOf(speech, chosen)
}

/** Said when the posts cannot know, instead of a guess. */
export const dontKnow = (question: string, language: OrderUpdateLanguage) =>
  isAboutGoods(question)
    ? say(speechFor(question, language), {
        uz: "O'qigan postlarimda bunday mahsulot topilmadi.",
        ru: "В прочитанных постах такого товара нет.",
        en: "There is no such product in the posts I read.",
      })
    : fromOwner(question, language)

const isAboutGoods = (question: string) => {
  const wants = wantsOf(question)

  return (
    !wants.unknown &&
    (wants.price ||
      wants.size ||
      /bormi|борми|есть\s+ли|есть.*\?|do you have|have you got/iu.test(
        question
      ))
  )
}

const fromOwner = (question: string, language: OrderUpdateLanguage) =>
  say(speechFor(question, language), {
    uz: "Buni postlardan bilolmayman. Do'konni ochganingizdan keyin menga o'rgatasiz, keyin mijozlarga o'zim javob beraman.",
    ru: "Из постов этого не узнать. Когда откроете магазин, вы расскажете мне об этом, и дальше покупателям буду отвечать я.",
    en: "The posts don't say. Once you open the shop you tell me, and from then on I answer customers myself.",
  })

export const answerByCode = (
  question: string,
  products: ChatProduct[],
  language: OrderUpdateLanguage
): InstantAnswer => {
  const speech = speechFor(question, language, products)
  const wants = wantsOf(question)
  const rest = normalizeWords(question.replace(NOISE, " "))
    .split(" ")
    // A lone size is not a word of any product's name.
    .filter((word) => word.length > 1 && !(wants.size && /^\d+$/.test(word)))
    .join(" ")
  const found = rest
    ? searchProducts(products, rest, 0.7).filter(
        (product) => scoreProduct(product, rest) >= SURE
      )
    : []
  const answer = (text: string): InstantAnswer => ({ kind: "answer", text })

  if (wants.unknown) {
    return answer(dontKnow(question, language))
  }

  if (wants.cheapest) {
    const cheapest = [...(found.length ? found : products)].sort(
      (left, right) => left.price - right.price
    )[0]

    return cheapest
      ? answer(
          say(
            speech,
            {
              uz: "Eng arzoni {name}: {price}.",
              ru: "Самое недорогое: {name}, {price}.",
              en: "The cheapest is {name}: {price}.",
            },
            { name: cheapest.name, price: moneyIn(speech, cheapest.price) }
          )
        )
      : { kind: "unsure" }
  }

  if (found.length > 0) {
    // The full name of one thing means that one, whatever else is like it.
    const asked = normalizeWords(question)
    const exact = found.filter((product) =>
      asked.includes(normalizeWords(product.name))
    )

    return answer(answerAbout(question, exact.length ? exact : found, language))
  }

  if (wants.list) {
    return answer(listOf(speech, products))
  }

  if (wants.size && wants.sizeNamed) {
    const having = products.filter((product) =>
      product.sizes.some((size) => size.toUpperCase() === wants.sizeNamed)
    )

    if (having.length > 0) {
      return answer(
        `${say(
          speech,
          {
            uz: "{size} o'lchamda borlari:",
            ru: "В размере {size} есть:",
            en: "In size {size}:",
          },
          { size: wants.sizeNamed }
        )}\n${listOf(speech, having)}`
      )
    }

    return answer(
      say(
        speech,
        {
          uz: "Postlarda {size} o'lcham yozilmagan.",
          ru: "В постах нет размера {size}.",
          en: "No post mentions size {size}.",
        },
        { size: wants.sizeNamed }
      )
    )
  }

  if ((wants.price || wants.size) && rest.length < 3) {
    return answer(
      `${say(speech, {
        uz: "Qaysi mahsulot haqida so'rayapsiz?",
        ru: "О каком товаре вы спрашиваете?",
        en: "Which product do you mean?",
      })}\n${listOf(speech, products)}`
    )
  }

  return { kind: "unsure" }
}
