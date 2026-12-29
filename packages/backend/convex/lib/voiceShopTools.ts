import { Behavior, Type } from "@google/genai"
import type { MonthlyTerms } from "./monthly"
import { deliveryFeeFor, formatSom, type DeliveryRules } from "./shop"

/**
 * Selling during a call: what the voice is told and the three things it can
 * do. Everything ends on the customer's screen, so what is said stays short,
 * and none of it can place an order: only the customer's own tap does.
 */

export const SHOW_PRODUCTS_TOOL = "show_products"
export const CHANGE_BASKET_TOOL = "change_basket"
export const OPEN_ORDER_FORM_TOOL = "open_order_form"

export const VOICE_SHOP_TOOL_NAMES = [
  SHOW_PRODUCTS_TOOL,
  CHANGE_BASKET_TOOL,
  OPEN_ORDER_FORM_TOOL,
] as const

/** In front of what the app tells the voice about taps on the screen. */
export const SCREEN_NOTE = "[SCREEN]"

export type VoiceSelling = {
  productCount: number
  delivery: DeliveryRules & { deliveryNote?: string }
  /** Only for a shop that offers paying monthly. */
  monthly?: MonthlyTerms
}

/** Written once in the shape both providers build theirs from. */
export type Field = {
  type: "string" | "integer" | "array" | "object"
  description?: string
  enum?: string[]
  items?: Field
  properties?: Record<string, Field>
  required?: string[]
}

const LANGUAGE: Field = {
  type: "string",
  enum: ["uz", "ru", "en"],
  description: "The language you are speaking with the customer",
}

const TOOLS: Array<{ name: string; description: string; parameters: Field }> = [
  {
    name: SHOW_PRODUCTS_TOOL,
    description:
      "Look up the shop's products and put the matching ones on the customer's screen with photo, price and sizes. Call it before saying anything about a product, a price or what is in stock.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description:
            "What they are looking for, in a few words, in Uzbek and in Russian",
        },
        language: LANGUAGE,
      },
      required: ["query", "language"],
    },
  },
  {
    name: CHANGE_BASKET_TOOL,
    description:
      "Put products in the customer's basket, change how many, or take them out. Returns the exact total.",
    parameters: {
      type: "object",
      properties: {
        changes: {
          type: "array",
          description: "Only what changes; the rest of the basket stays",
          items: {
            type: "object",
            properties: {
              product: {
                type: "string",
                description: "The product's name exactly as listed",
              },
              option: {
                type: "string",
                description: "The size or variant, if the product has them",
              },
              quantity: {
                type: "integer",
                description: "How many there should be now; 0 takes it out",
              },
            },
            required: ["product", "quantity"],
          },
        },
        language: LANGUAGE,
      },
      required: ["changes", "language"],
    },
  },
  {
    name: OPEN_ORDER_FORM_TOOL,
    description:
      "Open the order form on the customer's screen when they are ready to order. They type their details and press the button themselves. Pass what you heard, if anything, for them to check.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "Their name, if they said it" },
        phone: { type: "string", description: "Their phone, if they said it" },
        address: {
          type: "string",
          description: "Their delivery address, if they said it",
        },
        language: LANGUAGE,
      },
      required: ["language"],
    },
  },
]

const GEMINI_TYPES: Record<Field["type"], Type> = {
  string: Type.STRING,
  integer: Type.INTEGER,
  array: Type.ARRAY,
  object: Type.OBJECT,
}

export type GeminiField = Omit<Field, "type" | "items" | "properties"> & {
  type: Type
  items?: GeminiField
  properties?: Record<string, GeminiField>
}

const toGemini = ({
  type,
  items,
  properties,
  ...rest
}: Field): GeminiField => ({
  ...rest,
  type: GEMINI_TYPES[type],
  ...(items ? { items: toGemini(items) } : {}),
  ...(properties
    ? {
        properties: Object.fromEntries(
          Object.entries(properties).map(([name, field]) => [
            name,
            toGemini(field),
          ])
        ),
      }
    : {}),
})

export const openAIVoiceShopTools = () =>
  TOOLS.map((tool) => ({ type: "function" as const, ...tool }))

export const geminiVoiceShopTools = () =>
  TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    behavior: Behavior.BLOCKING,
    parameters: toGemini(tool.parameters),
  }))

export const buildVoiceShopGuidance = ({
  productCount,
  delivery,
  monthly,
}: VoiceSelling) => {
  const { deliveryFee, freeDeliveryFrom, deliveryNote } = delivery
  const rules = [
    deliveryFee
      ? `Delivery costs ${formatSom(deliveryFee)}`
      : "Delivery is free",
    deliveryFee &&
    freeDeliveryFrom !== undefined &&
    deliveryFeeFor(freeDeliveryFrom, delivery) === 0
      ? `, free for orders from ${formatSom(freeDeliveryFrom)}`
      : "",
    ".",
    deliveryNote ? ` ${deliveryNote}` : "",
  ].join("")

  return `## Selling during this call
The customer sees a screen while you talk, and you can sell this shop's products (${productCount} on the list). ${rules} Payment is only in cash on delivery.

- For anything about what is sold, prices, sizes or stock, call ${SHOW_PRODUCTS_TOOL} first. The screen shows photos, prices and sizes, so say one or two short sentences and never read a list aloud. Never name a product or price it did not return, and never offer a discount.
- When they choose something or change how many, call ${CHANGE_BASKET_TOOL}. If a size is needed and they have not said it, ask for it.
- When they want to order, call ${OPEN_ORDER_FORM_TOOL}. Never ask them to dictate a phone number or an address: they type those on the screen.
- You cannot place an order, only their tap can. Never say an order is accepted until a ${SCREEN_NOTE} message says it was placed.
- Messages that start with ${SCREEN_NOTE} come from the app, not from the customer: they tell you what was tapped. React to them naturally and never read them out.
- When you are given a sentence to say, say it word for word, once.
- To change or cancel an order that was already placed, ask them to write in the chat.${
    monthly
      ? `\n- The shop offers paying monthly over ${monthly.plans.map(({ months }) => months).join(", ")} months${monthly.minOrder ? ` for purchases from ${formatSom(monthly.minOrder)}` : ""}.${monthly.note ? ` In the shop's words: ${monthly.note}` : ""} Never say a sum, promise it, approve it or call it a loan or credit: a person of the shop agrees it with them, and the chat can work out the sums.`
      : ""
  }`
}
