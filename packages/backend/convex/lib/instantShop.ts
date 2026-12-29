import {
  captionWords,
  hasPriceWord,
  readCaptionPrice,
  readCaptionSizes,
} from "./channelCaption"
import { sortPosts } from "./channelProducts"
import { normalizeWords } from "./shop"
import type { ShopItem } from "./shopWindow"
import type { ChannelPost } from "./telegramChannel"
import type { OrderUpdateLanguage } from "./orderUpdates"

/**
 * A stranger's Telegram channel as a shop, with no model in it. Only a post
 * with a photo and one plain price counts: the visitor should see goods they
 * recognise at prices they wrote, or be told that there were none.
 */

export type InstantProduct = {
  id: string
  name: string
  description: string
  price: number
  priceText?: string
  sizes: string[]
  photo?: string
  caption: string
}

export const MAX_INSTANT_PRODUCTS = 24
/** One is as likely a news channel's advertisement as a shop. */
export const MIN_INSTANT_PRODUCTS = 2
export const MAX_QUESTIONS = 6
export const INSTANT_SHOP_MS = 48 * 60 * 60 * 1000

const EMOJI =
  /[\p{Extended_Pictographic}\u{1f1e6}-\u{1f1ff}\u{1f3fb}-\u{1f3ff}\u200d\ufe0f\u20e3]/gu
const LINK =
  /https?:|www\.|(?:^|[^\p{L}])[a-z0-9-]+\.(?:uz|ru|com|me|net|org|shop|store|info|link|ee)(?![a-z])|@\w/iu
const PHONE =
  /(?:\+?\s*998[\s().-]*)?(?<!\d)\(?\d{2}\)?[\s().-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2}(?!\d)|\+\s?\d[\d\s().-]{7,}/
const SHORT_PHONE = /(?<!\d)\d{3}[\s-]\d{2}[\s-]\d{2}(?!\d)/
const CONTACT =
  /(?<!\p{L})(?:tel(?:efon)?|тел(?:ефон)?|raqam\p{L}*|рақам\p{L}*|номер\p{L}*|murojaat|мурожаат|aloqa|алоқа|bog['‘’ʻʼ`´]?lan\p{L}*|боғлан\p{L}*|контакт\p{L}*|admin\p{L}*|админ\p{L}*|здесь|с{1,2}ылк\p{L}*|havola\p{L}*|ҳавола\p{L}*|lichka\p{L}*|личк\p{L}*|manzil\p{L}*|манзил\p{L}*|адрес\p{L}*|address|(?:o['‘’ʻʼ`´]?rikzor|bozor|бозор|рын[ок]|padval|подвал|qavat|қават|этаж)\p{L}*|joy|жой|ряд|mo['‘’ʻʼ`´]?ljal|мўлжал|ориентир|telegram|телеграм\p{L}*|instagram|инстаграм\p{L}*|whatsapp|kanal\p{L}*|канал\p{L}*|obuna|обуна|подпи\p{L}+|zakaz\p{L}*|заказ\p{L}*|buyurtma\p{L}*|буюртма\p{L}*|dostavka|доставк\p{L}*|yetkaz\p{L}*|етказ\p{L}*)(?!\p{L})/iu
const MONEY =
  /\d[\d .,'’]*\s*(?:so['‘’ʻʼ`´]?m|сум|сўм|сом|uzs|ming|минг|тыс|mln|млн|\$|usd|k(?!\p{L})|к(?!\p{L}))/iu
const NOT_A_NAME =
  /^(?:yangi|янги|новинк\p{L}*|new|aksiya|акци\p{L}*|chegirma\p{L}*|скидк\p{L}*|sotuvda|в\s+наличии|в\s+продаже|assalomu?\s+alaykum|ассалому?\s+алайкум|xush\s+kelibsiz|diqqat|внимание|top|хит(?:\s+продаж)?|premium|original|оригинал|sifat\p{L}*|сифат\p{L}*|качеств\p{L}*)[\s!.:]*$/iu
/** What it is made of, where and how well, which is not what it is. */
const MAKE =
  /^(?:(?:100|\d+\s*%|%|натуральн\p{L}*|tabiiy|табиий|кож\p{L}*|замш\p{L}*|мех\p{L}*|charm\p{L}*|чарм\p{L}*|teri|тери|zamsh\p{L}*|хлоп\p{L}*|paxta|пахта|материал\p{L}*|material\p{L}*|mato\p{L}*|мато\p{L}*|производств\p{L}*|ishlab|chiqar\p{L}*|made|in|турци\p{L}*|turk\p{L}*|турк\p{L}*|кита\p{L}*|xitoy\p{L}*|хитой\p{L}*|узбекистан\p{L}*|china|внутри|и|va|из|очень|мягк\p{L}*|л[её]гк\p{L}*|утепл[её]н\p{L}*|удобн\p{L}*|качеств\p{L}*|отличн\p{L}*|комфортн\p{L}*|евро|жив\p{L}*|реальн\p{L}*|фото|видео|sifat\p{L}*|juda|yumshoq|qulay|yengil|issiq|жуда|юмшоқ|қулай|енгил|иссиқ|сифат\p{L}*)[\s:.,%-]*)+$/iu
const SIZE_LINE = /(?:ra[sz]mer|размер|o['‘’ʻʼ`´]?lcham|ўлчам|size)/iu

/** One line of a post without its decoration. */
const bare = (line: string) =>
  line
    .replace(EMOJI, " ")
    .replace(/#[\p{L}\p{N}_]+/gu, " ")
    .replace(/[*_~|•●▪▫■□◆◇►▶✓✔→➜➡«»"“”]+/g, " ")
    .replace(/^[\s\-–—.,:;!)(]+|[\s\-–—,:;(]+$/g, "")
    .replace(/\s+/g, " ")
    .trim()

const isPersonal = (line: string) =>
  LINK.test(line) ||
  CONTACT.test(line) ||
  SHORT_PHONE.test(line) ||
  // 1 250 000 000 so'm has no phone in it.
  (PHONE.test(line) && !/^\D*\d{1,3}(?:[ .]\d{3})+\D*$/.test(line))

/** The lines a stranger may see: no phones, links, addresses or prices. */
const openLines = (caption: string) =>
  caption
    .split("\n")
    .filter((line) => !isPersonal(line))
    .map(bare)
    .filter((line) => line !== "" && !isPersonal(line))

const calm = (text: string) => {
  const letters = text.replace(/[^\p{L}]/gu, "")
  const isLoud = letters.length > 4 && letters === letters.toUpperCase()
  const quiet = isLoud ? text.toLowerCase() : text

  return quiet.charAt(0).toUpperCase() + quiet.slice(1)
}

/** A name the model gave, unless it only says what the thing is made of. */
export const tidyName = (name: string) => {
  const own = bare(name)
  return MAKE.test(own) || isPersonal(own) ? "" : calm(cut(own, 60))
}

const cut = (text: string, length: number) =>
  text.length <= length
    ? text
    : text.slice(0, length + 1).replace(/\s+\S*$/, "")

/** The first words of a post that can name a thing; empty when none do. */
const nameOf = (lines: string[]) => {
  for (const line of lines) {
    // "Futbolka - 90 000 so'm" says the name before the price.
    const start = line
      .split(MONEY)[0]!
      .replace(/(?:narx\p{L}*|нарх\p{L}*|цен[аы]|price)[\s:–—-]*$/iu, "")
    const name = bare(
      start
        .split(/[.!?;](?:\s|$)|,\s/)[0]!
        .replace(/\(.*$/, "")
        .replace(/^\P{L}*(?:большой\s+выбор|katta\s+tanlov\p{L}*)\s+/iu, "")
    )

    if (
      captionWords(name).length >= 3 &&
      !hasPriceWord(name) &&
      !SIZE_LINE.test(name) &&
      !MAKE.test(name) &&
      !NOT_A_NAME.test(name)
    ) {
      return calm(cut(name, 48))
    }
  }

  return ""
}

const descriptionOf = (lines: string[], name: string) => {
  const own = normalizeWords(name)
  const rest = lines.filter(
    (line) =>
      !MONEY.test(line) &&
      !/\d[ .,]\d{3}(?!\d)/.test(line) &&
      !hasPriceWord(line) &&
      !SIZE_LINE.test(line) &&
      !NOT_A_NAME.test(line) &&
      captionWords(line).length >= 3 &&
      normalizeWords(line) !== own
  )

  return cut(rest.map(calm).join(". "), 240).replace(/\.{2,}/g, ".")
}

export const readInstantProducts = (posts: ChannelPost[]) => {
  const { worded, wordless } = sortPosts(posts)
  const products: InstantProduct[] = []
  const seen = new Set<string>()
  let unclearPrice = 0

  for (const post of [...worded, ...wordless].sort((a, b) => b.id - a.id)) {
    const { price, priceText, note } = readCaptionPrice(post.text)

    if (!price) {
      unclearPrice += note ? 1 : 0
      continue
    }

    const lines = openLines(post.text)
    const name = nameOf(lines)
    const key = `${normalizeWords(name)}:${price}`
    const photo = post.photos[0] ?? post.stills[0]

    // The same thing posted again; the newer post is the one that is true.
    if ((name && seen.has(key)) || products.length >= MAX_INSTANT_PRODUCTS) {
      continue
    }

    seen.add(key)
    products.push({
      id: String(post.id),
      name,
      description: descriptionOf(lines, name),
      price,
      ...(priceText ? { priceText: priceText.slice(0, 80) } : {}),
      sizes: readCaptionSizes(post.text),
      ...(photo ? { photo } : {}),
      caption: post.text.slice(0, 600),
    })
  }

  return { products, unclearPrice }
}

/** What the model is shown: the words, without anybody's phone or address. */
export const wordsForNaming = (product: InstantProduct) =>
  cut(openLines(product.caption).join(". "), 240)

/** A channel's title, or what is left of it without links and phones. */
export const openTitle = (title: string, channel: string) => {
  const own = bare(
    title.replace(/\([^)]*\)?|@\w+/g, " ").split(/\s[|•/–—-]\s|\|/)[0]!
  )
  const isFine = own.length >= 2 && !LINK.test(own) && !PHONE.test(own)

  return isFine ? cut(own, 60) : channel
}

const NAMELESS: Record<OrderUpdateLanguage, (number: number) => string> = {
  uz: (number) => `${number}-mahsulot`,
  ru: (number) => `Товар ${number}`,
  en: (number) => `Product ${number}`,
}

/** As the shop page wants a product. The photo's address is the web app's. */
export const toInstantItem = (
  product: InstantProduct,
  index: number,
  language: OrderUpdateLanguage
): ShopItem => ({
  id: product.id,
  name: product.name || NAMELESS[language](index + 1),
  description: product.description || null,
  price: product.price,
  regularPrice: null,
  saleEndsAt: null,
  monthly: [],
  imageUrl: null,
  available: true,
  left: null,
  options: product.sizes.map((name) => ({ name, available: true, left: null })),
  rating: null,
})

/** An invented shop, for whoever has no channel to show. */
export const exampleShop = (language: OrderUpdateLanguage) => {
  const goods: Array<
    [Record<OrderUpdateLanguage, [string, string]>, number, string[]]
  > = [
    [
      {
        uz: ["Oq futbolka", "Yumshoq paxta, yozga yengil"],
        ru: ["Белая футболка", "Мягкий хлопок, лёгкая на лето"],
        en: ["White T-shirt", "Soft cotton, light for summer"],
      },
      120000,
      ["S", "M", "L", "XL"],
    ],
    [
      {
        uz: ["Qora krossovka", "Yengil taglik, har kunga"],
        ru: ["Чёрные кроссовки", "Лёгкая подошва, на каждый день"],
        en: ["Black trainers", "Light sole, for every day"],
      },
      390000,
      ["40", "41", "42", "43"],
    ],
    [
      {
        uz: ["Jinsi shim", "To'g'ri bichim, to'q ko'k"],
        ru: ["Джинсы", "Прямой крой, тёмно-синие"],
        en: ["Jeans", "Straight fit, dark blue"],
      },
      280000,
      ["30", "31", "32", "34"],
    ],
    [
      {
        uz: ["Charm kamar", "Eni 3,5 sm, qora"],
        ru: ["Кожаный ремень", "Ширина 3,5 см, чёрный"],
        en: ["Leather belt", "3.5 cm wide, black"],
      },
      95000,
      [],
    ],
    [
      {
        uz: ["Kulrang xudi", "Ichi junli, qishga"],
        ru: ["Серое худи", "С начёсом, на зиму"],
        en: ["Grey hoodie", "Fleece inside, for winter"],
      },
      260000,
      ["M", "L", "XL"],
    ],
    [
      {
        uz: ["Kundalik sumka", "Noutbuk sig'adi"],
        ru: ["Сумка на каждый день", "Помещается ноутбук"],
        en: ["Everyday bag", "Fits a laptop"],
      },
      210000,
      [],
    ],
  ]

  return goods.map(([texts, price, sizes], index): InstantProduct => {
    const [name, description] = texts[language]
    return {
      id: String(index + 1),
      name,
      description,
      price,
      sizes,
      caption: "",
    }
  })
}
