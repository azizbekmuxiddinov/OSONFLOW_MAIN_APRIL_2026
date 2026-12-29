import { salePriceIn } from "./chatSentences"
import type { OrderUpdateLanguage } from "./orderUpdates"
import { isDiscounted } from "./sale"
import {
  isAvailable,
  normalizeWords,
  resolveProduct,
  searchProducts,
  type ShopProduct,
} from "./shop"
import {
  asString,
  renderTemplate,
  stripHtml,
  type JsonRecord,
  type RuntimeVariables,
  type WorkflowButton,
} from "./workflowEngine"
import { moneyWords, shopWords } from "./workflowShopWords"

/**
 * The Products step with no database in it. The live runtime and the test run
 * in the builder both go through here, so they show and choose alike.
 */

export const MAX_SHOWN_PRODUCTS = 10
export const DEFAULT_SHOWN_PRODUCTS = 6

export const CHOSEN_PORT = "chosen"
export const NOTHING_FOUND_PORT = "none"

/** Every card's button starts with this, followed by the product's id. */
export const PICK_PREFIX = "pick:"
const NONE_BUTTON = "pick-none"

/** Kept in the variables so a later step knows exactly which product it was. */
export const PRODUCT_ID_KEY = "__productId"

export type SellableProduct = ShopProduct & {
  createdAt: number
  imageStorageId?: string
}

export type StepReply = { text: string; buttonId?: string }

export type StepTurn = {
  messages: string[]
  /** Set while the step still waits for the customer. */
  waiting?: { state: unknown; buttons: WorkflowButton[] }
  /** The way out, when the step is done. */
  exit?: string
  variables: RuntimeVariables
  /** The customer's own bubble, where the button's label says too little. */
  saidInstead?: string
  /** One plain line for the run log. */
  note?: string
  /** A person has to take over: the step could not finish by itself. */
  needsPerson?: boolean
  ordered?: { number: number; total: number }
}

export type ProductsState = { kind: "products"; shown: string[] }

export const readProductSource = (data: JsonRecord) =>
  data.source === "chosen" || data.source === "newest" ? data.source : "search"

const THOUSAND = /^\s*(?:ming|минг|тыс|k\b|к\b)/i
const MILLION = /^\s*(?:mln|млн|million|миллион)/i

/** The highest sum named in "100 000 - 300 000 so'm", "300 ming" or "1,5 mln". */
export const highestSum = (text: string) => {
  const sums = Array.from(
    text.matchAll(/\d+(?:[\s\u00a0]\d{3})+|\d+(?:[.,]\d+)?/g),
    (match) => {
      const digits = match[0].replace(/[\s\u00a0]/g, "")
      const after = text.slice(match.index + match[0].length)
      const isGrouped = /^\d{1,3}(?:[.,]\d{3})+$/.test(digits)
      const value = Number(
        isGrouped ? digits.replace(/[.,]/g, "") : digits.replace(",", ".")
      )

      return MILLION.test(after)
        ? value * 1_000_000
        : THOUSAND.test(after)
          ? value * 1000
          : value
    }
  ).filter((value) => value > 0)

  return sums.length > 0 ? Math.max(...sums) : null
}

export const findStepProducts = <T extends SellableProduct>(
  data: JsonRecord,
  variables: RuntimeVariables,
  products: T[]
): T[] => {
  const source = readProductSource(data)
  const wanted = Number(data.limit)
  const limit = Number.isInteger(wanted)
    ? Math.min(MAX_SHOWN_PRODUCTS, Math.max(1, wanted))
    : DEFAULT_SHOWN_PRODUCTS
  const onSale = products.filter((product) => isAvailable(product))

  if (source === "chosen") {
    const ids = Array.isArray(data.productIds) ? data.productIds : []

    return ids
      .map((id) => onSale.find((product) => product._id === id))
      .filter((product): product is T => product !== undefined)
      .slice(0, MAX_SHOWN_PRODUCTS)
  }

  const highest = highestSum(
    renderTemplate(asString(data.maxPrice), variables)
  )
  const affordable =
    highest === null
      ? onSale
      : onSale.filter((product) => product.price <= highest)
  const query = renderTemplate(
    asString(data.query) || "{{lastInput}}",
    variables
  ).trim()

  return (
    source === "newest"
      ? [...affordable].sort((left, right) => right.createdAt - left.createdAt)
      : searchProducts(affordable, query)
  ).slice(0, limit)
}

const richCarousel = (payload: unknown) =>
  `\`\`\`osonflow-carousel\n${JSON.stringify(payload)}\n\`\`\``

const SAYS_NONE =
  /^(hech (biri|qaysi|kaysi|narsa)( \p{L}+)*|yok( rahmat)?|kerak emas|kerakmas|nichego( \p{L}+)*|net( spasibo)?|ne nado|none( of these)?|no( thanks| thank you)?)$/u

type ProductsInput = {
  data: JsonRecord
  variables: RuntimeVariables
  /** Every product that is switched on, sold out or not. */
  products: SellableProduct[]
  language: OrderUpdateLanguage
  hasNonePath: boolean
  /** Only asked for the products that are really shown. */
  photoOf: (product: SellableProduct) => Promise<string | null>
}

const show = async (
  { data, variables, language, hasNonePath, photoOf }: ProductsInput,
  found: SellableProduct[],
  intro: string
): Promise<StepTurn> => {
  const words = shopWords(language)
  const label =
    renderTemplate(stripHtml(asString(data.buttonLabel)), variables) ||
    words("choose")
  const noneLabel =
    renderTemplate(stripHtml(asString(data.noneLabel)), variables) ||
    words("noneOfThese")
  const picks = found.map((product) => ({
    id: `${PICK_PREFIX}${product._id}`,
    label,
  }))
  const cards = await Promise.all(
    found.map(async (product, index) => ({
      title: product.name,
      description: isDiscounted(product)
        ? salePriceIn({ language, isCyrillicUzbek: false }, product)
        : moneyWords(words, product.price),
      imageUrl: (await photoOf(product)) ?? "",
      alt: product.name,
      buttons: [picks[index]!],
    }))
  )

  return {
    messages: [richCarousel({ intro, cards })],
    waiting: {
      state: {
        kind: "products",
        shown: found.map((product) => product._id),
      } satisfies ProductsState,
      buttons: [
        ...picks,
        ...(hasNonePath && data.offerNone !== false
          ? [{ id: NONE_BUTTON, label: noneLabel }]
          : []),
      ],
    },
    variables,
    note: found.map((product) => product.name).join(" · "),
  }
}

const nothingFound = (
  { variables, language, hasNonePath }: ProductsInput,
  note: string
): StepTurn => ({
  // With a path of its own the author says it; without one, silence would
  // look like a broken chat.
  messages: hasNonePath ? [] : [shopWords(language)("nothingToShow")],
  exit: NOTHING_FOUND_PORT,
  variables,
  note,
})

export const showProducts = async (
  input: ProductsInput
): Promise<StepTurn> => {
  const { data, variables, products } = input
  const found = findStepProducts(data, variables, products)

  if (found.length === 0) {
    return nothingFound(input, "No product to show")
  }

  return await show(
    input,
    found,
    renderTemplate(stripHtml(asString(data.text)), variables)
  )
}

/** What choosing a product leaves behind for the steps after it. */
export const rememberProduct = (
  data: JsonRecord,
  variables: RuntimeVariables,
  product: SellableProduct,
  language: OrderUpdateLanguage
): RuntimeVariables => ({
  ...variables,
  [asString(data.productVariable).trim() || "product"]: product.name,
  [asString(data.priceVariable).trim() || "price"]: moneyWords(
    shopWords(language),
    product.price
  ),
  [PRODUCT_ID_KEY]: product._id,
})

export const answerProducts = async (
  input: ProductsInput,
  state: ProductsState,
  reply: StepReply
): Promise<StepTurn> => {
  const { data, products, language, hasNonePath } = input
  const words = shopWords(language)
  const byId = new Map(products.map((product) => [product._id, product]))
  const shown = state.shown
    .map((id) => byId.get(id))
    .filter((product): product is SellableProduct => product !== undefined)
  const variables: RuntimeVariables = {
    ...input.variables,
    lastUserMessage: reply.text,
    lastInput: reply.text,
  }
  const again = async (list: SellableProduct[], intro: string) =>
    await show({ ...input, variables }, list, intro)

  if (
    reply.buttonId === NONE_BUTTON ||
    (hasNonePath &&
      !reply.buttonId &&
      SAYS_NONE.test(normalizeWords(reply.text)))
  ) {
    return {
      messages: [],
      exit: NOTHING_FOUND_PORT,
      variables,
      note: "Nothing suited them",
    }
  }

  const named = reply.buttonId?.startsWith(PICK_PREFIX)
    ? byId.get(reply.buttonId.slice(PICK_PREFIX.length))
    : (() => {
        const found = resolveProduct(shown, reply.text)
        return "product" in found ? found.product : undefined
      })()

  if (named && isAvailable(named)) {
    return {
      messages: [],
      exit: CHOSEN_PORT,
      variables: rememberProduct(
        data,
        { ...variables, lastInput: named.name },
        named,
        language
      ),
      saidInstead: named.name,
      note: named.name,
    }
  }

  const left = shown.filter((product) => isAvailable(product))

  if (named) {
    const soldOut = words("justSoldOut", { product: named.name })

    return left.length > 0
      ? { ...(await again(left, soldOut)), saidInstead: named.name }
      : {
          ...nothingFound({ ...input, variables }, `${named.name} sold out`),
          messages: [soldOut],
          saidInstead: named.name,
        }
  }

  // Other words for what they want: look again, in the whole shop.
  const found = searchProducts(
    products.filter((product) => isAvailable(product)),
    reply.text
  ).slice(0, DEFAULT_SHOWN_PRODUCTS)

  if (found.length > 0) {
    return await again(found, "")
  }

  return hasNonePath
    ? nothingFound({ ...input, variables }, "No product by those words")
    : left.length > 0
      ? await again(left, words("chooseFromList"))
      : nothingFound({ ...input, variables }, "No product by those words")
}
