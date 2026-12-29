import { orderSentences } from "./chatSentences"
import type { OrderUpdateLanguage } from "./orderUpdates"
import {
  MAX_LINE_QUANTITY,
  chooseOption,
  customerSaidYes,
  isAvailable,
  normalizePhone,
  normalizeWords,
  resolveProduct,
  type ProductOption,
  type Quote,
  type RequestedLine,
} from "./shop"
import {
  asString,
  isRecord,
  renderTemplate,
  stripHtml,
  type JsonRecord,
  type RuntimeVariables,
  type WorkflowButton,
} from "./workflowEngine"
import {
  PICK_PREFIX,
  PRODUCT_ID_KEY,
  type SellableProduct,
  type StepReply,
  type StepTurn,
} from "./workflowProducts"
import { moneyWords, shopWords, type ShopWords } from "./workflowShopWords"

/**
 * The Take an order step with no database in it. Every question, check and
 * total is decided here in code; the live runtime and the test run in the
 * builder differ only in the two functions they pass in.
 */

export const ORDERED_PORT = "ordered"
export const DECLINED_PORT = "declined"
export const SOLD_OUT_PORT = "soldOut"

export const ORDER_DETAILS = [
  "size",
  "amount",
  "name",
  "phone",
  "address",
] as const

export type OrderDetail = (typeof ORDER_DETAILS)[number]

/** Every button of this step, so a second tap on "Yes" is recognised. */
export const ORDER_PREFIX = "order:"
const YES = `${ORDER_PREFIX}yes`
const CHANGE = `${ORDER_PREFIX}change`
const NO = `${ORDER_PREFIX}no`

/** Size and amount belong to one order, so the next one asks again. */
const ASKED_BEFORE_KEY = "__orderAsked"
const MAX_BUTTONS = 10

export type OrderState = {
  kind: "order"
  stage: "product" | OrderDetail | "confirm" | "change"
  productId?: string
  size?: string
  amount?: number
  name?: string
  phone?: string
  address?: string
  agreedTotal?: number
  promoCode?: string
}

export type OrderPrice =
  | { quote: Quote; isCodeRefused: boolean }
  | { problems: string[] }

export type OrderRequest = {
  items: RequestedLine[]
  promoCode?: string
  phone: string
}

export type PlacedOrder =
  | { status: "placed" | "duplicate"; number: number; total: number }
  | { status: "changed" }
  | { status: "refused" }

export type OrderInput = {
  data: JsonRecord
  variables: RuntimeVariables
  /** Every product that is switched on, sold out or not. */
  products: SellableProduct[]
  takesOrders: boolean
  language: OrderUpdateLanguage
  /** Paths with a wire. Without one the step says what happened itself. */
  wired: string[]
  price: (request: OrderRequest) => Promise<OrderPrice>
  place: (
    request: OrderRequest & {
      agreedTotal: number
      name: string
      address: string
    }
  ) => Promise<PlacedOrder>
}

/** The owner's wording and variable for one detail, or what is used without. */
export const readOrderDetail = (data: JsonRecord, detail: OrderDetail) => {
  const details = isRecord(data.details) ? data.details : {}
  const entry = isRecord(details[detail]) ? details[detail] : {}

  return {
    question: asString(entry.question),
    variable: asString(entry.variable).trim() || detail,
  }
}

/** After this many replies with no number in them, a person takes over. */
export const MAX_PHONE_TRIES = 3

/** A number somebody could really call, or null. */
export const usablePhone = (text: string) => {
  const phone = normalizePhone(text)
  return phone?.startsWith("+") ? phone : null
}

const usableName = (text: string) => {
  const name = text.replace(/\s+/g, " ").trim()

  return name.length >= 2 &&
    name.length <= 60 &&
    /\p{L}/u.test(name) &&
    !/[?\d]/.test(name)
    ? name
    : null
}

const usableAddress = (text: string) => {
  const address = text.replace(/\s+/g, " ").trim()

  return address.length >= 5 &&
    address.length <= 300 &&
    /\p{L}/u.test(address) &&
    !address.endsWith("?")
    ? address
    : null
}

const usableAmount = (text: string) => {
  const amount = Number(/^\D{0,3}(\d{1,3})(?!\d)/.exec(text.trim())?.[1])

  return Number.isInteger(amount) && amount >= 1 && amount <= MAX_LINE_QUANTITY
    ? amount
    : null
}

const CALLS_IT_OFF =
  /^((yo ?k|net|no) )?(yo ?k|net|no|bekor( kil\w*)?|kerak emas|kerakmas|hozir emas|keyinrok|[xh]ohlamayman|otmen\w*|ne nado|ne nujno|ne [xh]ochu|peredumal\w*|potom|cancel|stop|not nov)( rahmat| raxmat| spasibo| thanks| thank you)?$/

/** How many are left of what was chosen; undefined when nobody counts. */
const leftOf = (product: SellableProduct, size?: string) =>
  product.options?.length
    ? product.options.find((option) => option.name === size)?.stock
    : product.stock

const inStock = (product: SellableProduct): ProductOption[] =>
  (product.options ?? []).filter((option) => option.stock !== 0)

const start = (input: OrderInput): OrderState => {
  const { data, variables, products } = input
  const typed = renderTemplate(
    asString(data.product) || "{{product}}",
    variables
  ).trim()
  const chosen =
    products.find((product) => product._id === asString(data.productId)) ??
    (() => {
      // The exact card that was tapped, unless the name was changed since.
      const picked = products.find(
        (product) => product._id === variables[PRODUCT_ID_KEY]
      )

      if (picked && picked.name === typed) {
        return picked
      }

      const found = typed ? resolveProduct(products, typed) : null
      return found && "product" in found ? found.product : undefined
    })()
  const known = (detail: OrderDetail) =>
    (variables[readOrderDetail(data, detail).variable] ?? "").trim()
  const isFirst = !variables[ASKED_BEFORE_KEY]

  return {
    kind: "order",
    stage: "product",
    productId: chosen?._id,
    ...(isFirst && chosen?.options?.length && known("size")
      ? {
          size: chooseOption(inStock(chosen), known("size"), []) ?? undefined,
        }
      : {}),
    ...(isFirst ? { amount: usableAmount(known("amount")) ?? undefined } : {}),
    name: usableName(known("name")) ?? undefined,
    phone: usablePhone(known("phone")) ?? undefined,
    address: usableAddress(known("address")) ?? undefined,
    promoCode:
      renderTemplate(asString(data.promoCode), variables).trim() || undefined,
  }
}

const confirmButtons = (words: ShopWords): WorkflowButton[] => [
  { id: YES, label: words("yes") },
  { id: CHANGE, label: words("change") },
  { id: NO, label: words("no") },
]

/** Asks for the next thing that is missing, or shows the whole order. */
const proceed = async (
  input: OrderInput,
  state: OrderState,
  before: string[] = []
): Promise<StepTurn> => {
  const { data, products, language } = input
  const words = shopWords(language)
  const { [ASKED_BEFORE_KEY]: _asked, ...rest } = input.variables
  const variables: RuntimeVariables = { ...rest }
  const product = products.find((item) => item._id === state.productId)

  const ask = (
    stage: OrderState["stage"],
    question: string,
    buttons: WorkflowButton[] = [],
    next: OrderState = state
  ): StepTurn => ({
    messages: [...before, question],
    waiting: { state: { ...next, stage } satisfies OrderState, buttons },
    variables: input.variables,
  })
  const leave = (exit: string, sentence: string, note: string): StepTurn => ({
    messages: input.wired.includes(exit) ? before : [...before, sentence],
    exit,
    variables: { ...variables, [ASKED_BEFORE_KEY]: "1" },
    note,
  })
  const questionFor = (detail: OrderDetail, fallback: string) =>
    renderTemplate(
      stripHtml(readOrderDetail(data, detail).question),
      input.variables
    ).trim() || fallback

  if (!input.takesOrders) {
    return leave(
      SOLD_OUT_PORT,
      words("ordersOff"),
      "Orders in chat are switched off"
    )
  }

  if (!product) {
    const onSale = products.filter((item) => isAvailable(item))

    return onSale.length === 0
      ? leave(
          SOLD_OUT_PORT,
          words("nothingToShow"),
          "There is nothing to order"
        )
      : ask(
          "product",
          words("askProduct"),
          onSale.slice(0, MAX_BUTTONS).map((item) => ({
            id: `${PICK_PREFIX}${item._id}`,
            label: item.name,
          }))
        )
  }

  if (!isAvailable(product)) {
    return leave(
      SOLD_OUT_PORT,
      words("soldOut", { product: product.name }),
      `${product.name} is sold out`
    )
  }

  if (product.options?.length) {
    const choices = inStock(product)

    if (!choices.some((option) => option.name === state.size)) {
      if (choices.length === 1 && product.options.length === 1) {
        state = { ...state, size: choices[0]!.name }
      } else {
        return ask(
          "size",
          questionFor("size", words("askSize", { product: product.name })),
          choices.slice(0, MAX_BUTTONS).map((option) => ({
            id: `${ORDER_PREFIX}size:${option.name}`,
            label: option.name,
          }))
        )
      }
    }
  }

  const left = leftOf(product, state.size)
  const label = state.size ? `${product.name} (${state.size})` : product.name

  if (state.amount && left !== undefined && state.amount > left) {
    return ask("amount", words("onlyLeft", { product: label, left }), [], {
      ...state,
      amount: undefined,
    })
  }

  // With one left there is nothing to choose.
  if (!state.amount && left === 1) {
    return await proceed(input, { ...state, amount: 1 })
  }

  if (!state.amount) {
    return ask(
      "amount",
      questionFor("amount", words("askAmount")),
      [1, 2, 3]
        .filter((amount) => left === undefined || amount <= left)
        .map((amount) => ({
          id: `${ORDER_PREFIX}amount:${amount}`,
          label: String(amount),
        }))
    )
  }

  if (!state.name) {
    return ask("name", questionFor("name", words("askName")))
  }

  if (!state.phone) {
    return ask("phone", questionFor("phone", words("askPhone")))
  }

  if (!state.address) {
    return ask("address", questionFor("address", words("askAddress")))
  }

  const priced = await input.price({
    items: [
      {
        product: product.name,
        ...(state.size ? { option: state.size } : {}),
        quantity: state.amount,
      },
    ],
    promoCode: state.promoCode,
    phone: state.phone,
  })

  if ("problems" in priced) {
    return {
      ...leave(SOLD_OUT_PORT, "", priced.problems.join(" ")),
      messages: [...before, words("needPerson")],
      needsPerson: true,
    }
  }

  const speech = { language, isCyrillicUzbek: false }

  return {
    messages: [
      ...before,
      ...(priced.isCodeRefused
        ? [words("codeRefused", { code: state.promoCode ?? "" })]
        : []),
      orderSentences(speech).askYes(priced.quote, state.phone, state.address),
    ],
    waiting: {
      state: {
        ...state,
        stage: "confirm",
        agreedTotal: priced.quote.total,
        promoCode: priced.isCodeRefused ? undefined : state.promoCode,
      } satisfies OrderState,
      buttons: confirmButtons(words),
    },
    variables: input.variables,
  }
}

export const beginOrder = async (input: OrderInput) =>
  await proceed(input, start(input))

const placeIt = async (
  input: OrderInput,
  state: OrderState
): Promise<StepTurn> => {
  const { products, language, variables } = input
  const words = shopWords(language)
  const product = products.find((item) => item._id === state.productId)

  // Sold out while the customer was reading: ask again for what is left.
  if (
    !product ||
    !isAvailable(product) ||
    (state.size && leftOf(product, state.size) === 0)
  ) {
    return await proceed(
      input,
      { ...state, size: undefined },
      product && isAvailable(product) ? [words("sizeSoldOut")] : []
    )
  }

  const placed = await input.place({
    items: [
      {
        product: product.name,
        ...(state.size ? { option: state.size } : {}),
        quantity: state.amount!,
      },
    ],
    promoCode: state.promoCode,
    phone: state.phone!,
    name: state.name!,
    address: state.address!,
    agreedTotal: state.agreedTotal!,
  })

  if (placed.status === "changed") {
    return await proceed(input, state, [words("totalChanged")])
  }

  if (placed.status === "refused") {
    const left = leftOf(product, state.size)

    return left !== undefined && state.amount! > left
      ? await proceed(input, state)
      : {
          messages: [words("needPerson")],
          exit: SOLD_OUT_PORT,
          variables: { ...variables, [ASKED_BEFORE_KEY]: "1" },
          needsPerson: true,
          note: "The shop did not accept the order",
        }
  }

  return {
    messages: [
      orderSentences({ language, isCyrillicUzbek: false }).placed(
        placed.number,
        placed.total
      ),
    ],
    exit: ORDERED_PORT,
    variables: {
      ...variables,
      orderNumber: String(placed.number),
      orderTotal: moneyWords(words, placed.total),
      [ASKED_BEFORE_KEY]: "1",
    },
    note: `№${placed.number}, ${moneyWords(words, placed.total)}`,
    ordered: { number: placed.number, total: placed.total },
  }
}

export const answerOrder = async (
  given: OrderInput,
  state: OrderState,
  reply: StepReply
): Promise<StepTurn> => {
  const { data, products, language } = given
  const words = shopWords(language)
  const input: OrderInput = {
    ...given,
    variables: {
      ...given.variables,
      lastUserMessage: reply.text,
      lastInput: reply.text,
    },
  }
  const { buttonId } = reply
  const typed = buttonId ? "" : normalizeWords(reply.text)

  const keep = (detail: OrderDetail, value: string): OrderInput => ({
    ...input,
    variables: {
      ...input.variables,
      [readOrderDetail(data, detail).variable]: value,
    },
  })
  /** The same question once more, after a sentence saying what was wrong. */
  const askAgain = async (sentence: string) => {
    const turn = await proceed(input, state)
    const isSame =
      (turn.waiting?.state as OrderState | undefined)?.stage === state.stage

    return isSame ? { ...turn, messages: [sentence] } : turn
  }

  if (buttonId === NO || CALLS_IT_OFF.test(typed)) {
    return {
      messages: input.wired.includes(DECLINED_PORT) ? [] : [words("declined")],
      exit: DECLINED_PORT,
      variables: { ...input.variables, [ASKED_BEFORE_KEY]: "1" },
      note: "Changed their mind",
    }
  }

  // Another product's card further up the chat can still be tapped.
  if (buttonId?.startsWith(PICK_PREFIX) || state.stage === "product") {
    const picked = buttonId
      ? products.find((item) => `${PICK_PREFIX}${item._id}` === buttonId)
      : (() => {
          const found = resolveProduct(products, reply.text)
          return "product" in found ? found.product : undefined
        })()

    if (!picked) {
      return await proceed(input, state)
    }

    const template = asString(data.product).trim() || "{{product}}"
    const variable = /^{{\s*([\w.-]+)\s*}}$/.exec(template)?.[1]

    return {
      ...(await proceed(
        {
          ...input,
          variables: {
            ...input.variables,
            ...(variable ? { [variable]: picked.name } : {}),
            [PRODUCT_ID_KEY]: picked._id,
          },
        },
        {
          ...state,
          productId: picked._id,
          size: undefined,
          amount: undefined,
        }
      )),
      saidInstead: picked.name,
    }
  }

  const product = products.find((item) => item._id === state.productId)

  switch (state.stage) {
    case "size": {
      const choices = product ? inStock(product) : []
      const tapped = buttonId?.slice(`${ORDER_PREFIX}size:`.length)
      const size = buttonId
        ? choices.find((option) => option.name === tapped)?.name
        : chooseOption(choices, reply.text, [])

      return size
        ? await proceed(keep("size", size), { ...state, size })
        : await askAgain(words(buttonId ? "sizeSoldOut" : "wrongSize"))
    }

    case "amount": {
      const amount = usableAmount(reply.text)

      return amount
        ? await proceed(keep("amount", String(amount)), { ...state, amount })
        : await askAgain(words("wrongAmount"))
    }

    case "name": {
      const name = usableName(reply.text)

      return name
        ? await proceed(keep("name", name), { ...state, name })
        : await askAgain(words("wrongName"))
    }

    case "phone": {
      const phone = usablePhone(reply.text)

      return phone
        ? await proceed(keep("phone", phone), { ...state, phone })
        : await askAgain(words("wrongPhone"))
    }

    case "address": {
      const address = usableAddress(reply.text)

      return address
        ? await proceed(keep("address", address), { ...state, address })
        : await askAgain(words("wrongAddress"))
    }

    case "change": {
      const detail = ORDER_DETAILS.find(
        (item) =>
          buttonId === `${ORDER_PREFIX}change:${item}` ||
          typed === normalizeWords(words(item))
      )

      return detail
        ? await proceed(input, { ...state, [detail]: undefined })
        : await proceed(input, state)
    }

    default: {
      if (
        buttonId === YES ||
        (typed && customerSaidYes([{ role: "user", text: reply.text }]))
      ) {
        return await placeIt(input, state)
      }

      if (buttonId === CHANGE || typed === normalizeWords(words("change"))) {
        return {
          messages: [words("whatToChange")],
          waiting: {
            state: { ...state, stage: "change" } satisfies OrderState,
            buttons: ORDER_DETAILS.filter(
              (detail) =>
                detail !== "size" || (product?.options?.length ?? 0) > 1
            ).map((detail) => ({
              id: `${ORDER_PREFIX}change:${detail}`,
              label: words(detail),
            })),
          },
          variables: input.variables,
        }
      }

      // Never an order on an unclear answer: the same total and buttons.
      return {
        messages: [words("pressYes")],
        waiting: { state, buttons: confirmButtons(words) },
        variables: input.variables,
      }
    }
  }
}
