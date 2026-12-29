import type { FunctionReturnType } from "convex/server"
import type { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import type { ShopLanguage } from "@workspace/ui/lib/shop-window"
import {
  OFFER_WORDS,
  type OfferSlice,
  type SiteOffer,
} from "@workspace/ui/lib/site-offer-words"

import { dayOf, lastDayOf } from "@/modules/shop/lib/promo-date"

/** What is being typed in the editor, and how it turns into an offer. */

export type OffersData = FunctionReturnType<
  typeof api.private.siteOffers.getAll
>
export type Offer = OffersData["offers"][number]
export type OfferKind = Offer["kind"]
export type OfferWhen = Offer["when"]
export type ShopProduct = FunctionReturnType<
  typeof api.private.products.getShop
>["products"][number]
export type PromoCode = FunctionReturnType<
  typeof api.private.promos.getAll
>["promos"][number]

export const KIND_LABELS: Record<OfferKind, string> = {
  message: "A message",
  product: "A product",
  discount: "A discount",
  wheel: "Lucky wheel",
}

export type PrizeDraft = {
  id: string
  kind: "percent" | "fixed" | "gift"
  value?: number
  text: string
  minOrder?: number
  chance?: number
  limit?: number
  /** The owner has said they hand this gift over themselves. */
  isPromised: boolean
}

export type OfferDraft = {
  kind: OfferKind
  title: string
  text: string
  button: string
  /** What the button of a message does. */
  opens: "chat" | "product"
  question: string
  productId: string
  promoCodeId: string
  prizes: PrizeDraft[]
  codeDays?: number
  when: OfferWhen
  seconds?: number
  page: string
  newOnly: boolean
  firstDay: string
  lastDay: string
  quietDays?: number
}

/** How it reads before the owner has named it: what a visitor would see. */
export const titleOf = (offer: Offer, language: ShopLanguage) =>
  offer.title ??
  (offer.kind === "product"
    ? (offer.product?.name ?? KIND_LABELS.product)
    : OFFER_WORDS[language][offer.kind])

let made = 0

export const newPrize = (prize: Partial<PrizeDraft> = {}): PrizeDraft => ({
  id: `p${Date.now().toString(36)}${(made += 1)}`,
  kind: "percent",
  text: "",
  chance: 10,
  limit: 20,
  isPromised: false,
  ...prize,
})

export const newDraft = (kind: OfferKind): OfferDraft => ({
  kind,
  title: "",
  text: "",
  button: "",
  opens: "chat",
  question: "",
  productId: "",
  promoCodeId: "",
  prizes:
    kind === "wheel"
      ? [
          newPrize({ value: 5, chance: 30, limit: 50 }),
          newPrize({ value: 10, chance: 10, limit: 20 }),
          newPrize({
            kind: "fixed",
            value: 50_000,
            minOrder: 300_000,
            chance: 5,
            limit: 10,
          }),
        ]
      : [],
  codeDays: 14,
  when: "leaving",
  seconds: 20,
  page: "",
  newOnly: false,
  firstDay: "",
  lastDay: "",
  quietDays: 7,
})

export const draftOf = (offer: Offer): OfferDraft => ({
  kind: offer.kind,
  title: offer.title ?? "",
  text: offer.text ?? "",
  button: offer.button ?? "",
  opens: offer.productId ? "product" : "chat",
  question: offer.question ?? "",
  productId: offer.productId ?? "",
  promoCodeId: offer.promoCodeId ?? "",
  prizes: (offer.prizes ?? []).map((prize) => ({
    ...prize,
    text: prize.text ?? "",
    isPromised: true,
  })),
  codeDays: offer.codeDays ?? 14,
  when: offer.when,
  seconds: offer.seconds ?? 20,
  page: offer.page ?? "",
  newOnly: offer.newOnly,
  firstDay: offer.startsAt === undefined ? "" : dayOf(offer.startsAt),
  lastDay: offer.endsAt === undefined ? "" : lastDayOf(offer.endsAt),
  quietDays: offer.quietDays,
})

export const winnersOf = (prizes: PrizeDraft[]) =>
  prizes.reduce((sum, prize) => sum + (prize.chance ?? 0), 0)

/** 20 out of 100 is "about 1 in 5". */
export const oddsText = (chance: number) => {
  if (chance >= 100) {
    return "everyone wins this"
  }

  const oneIn = 100 / chance

  return chance < 25 || Math.abs(oneIn - Math.round(oneIn)) < 0.15
    ? `about 1 in ${Math.round(oneIn)}`
    : `about ${Math.round(chance / 10)} in 10`
}

/** What still has to be filled in, as one sentence, or null. */
export const missingIn = (draft: OfferDraft): string | null => {
  if (draft.kind === "product" || opensProduct(draft)) {
    if (!draft.productId) {
      return "Choose a product."
    }
  }

  if (draft.kind === "discount" && !draft.promoCodeId) {
    return "Choose one of your promo codes."
  }

  if (draft.kind === "wheel") {
    if (
      draft.prizes.some((prize) => prize.kind === "gift" && !prize.text.trim())
    ) {
      return "Write what the gift is."
    }

    if (
      draft.prizes.some((prize) => prize.kind === "gift" && !prize.isPromised)
    ) {
      return "Confirm that you will hand over the gift yourself."
    }

    if (draft.prizes.some((prize) => prize.kind !== "gift" && !prize.value)) {
      return "Enter how much the prize takes off."
    }
  }

  return null
}

const opensProduct = (draft: OfferDraft) =>
  draft.kind === "message" && draft.opens === "product"

/** The draft as the server takes it. */
export const toArgs = (draft: OfferDraft) => ({
  kind: draft.kind,
  title: draft.title,
  text: draft.text,
  button: draft.button,
  question: draft.question,
  productId:
    draft.kind === "product" || opensProduct(draft)
      ? (draft.productId as Id<"products">)
      : undefined,
  promoCodeId:
    draft.kind === "discount"
      ? (draft.promoCodeId as Id<"promoCodes">)
      : undefined,
  prizes:
    draft.kind === "wheel"
      ? draft.prizes.map((prize) => ({
          id: prize.id,
          kind: prize.kind,
          chance: prize.chance ?? 0,
          limit: prize.limit ?? 0,
          ...(prize.kind === "gift"
            ? { text: prize.text }
            : { value: prize.value, minOrder: prize.minOrder }),
        }))
      : undefined,
  codeDays: draft.kind === "wheel" ? (draft.codeDays ?? 0) : undefined,
  when: draft.when,
  seconds: draft.when === "seconds" ? (draft.seconds ?? 0) : undefined,
  page: draft.page,
  newOnly: draft.newOnly,
  firstDay: draft.firstDay || undefined,
  lastDay: draft.lastDay || undefined,
  quietDays: draft.quietDays ?? 0,
})

/** The draft as a visitor would get it. */
export const toSiteOffer = (
  draft: OfferDraft,
  products: ShopProduct[],
  promos: PromoCode[]
): SiteOffer => {
  const product =
    draft.kind === "product" || opensProduct(draft)
      ? products.find((item) => item._id === draft.productId)
      : undefined
  const promo =
    draft.kind === "discount"
      ? promos.find((item) => item._id === draft.promoCodeId)
      : undefined
  const slices: OfferSlice[] = draft.prizes
    .filter((prize) =>
      prize.kind === "gift" ? prize.text.trim() : prize.value
    )
    .map(({ id, kind, value, text }) => ({ id, kind, value, text }))

  return {
    id: "preview",
    kind: draft.kind,
    title: draft.title.trim() || undefined,
    text: draft.text.trim() || undefined,
    button: draft.button.trim() || undefined,
    question: draft.question.trim() || undefined,
    product: product
      ? {
          id: product._id,
          name: product.name,
          price: product.price,
          imageUrl: product.imageUrl ?? null,
        }
      : null,
    code: promo ?? null,
    slices:
      winnersOf(draft.prizes) < 100 || slices.length === 0
        ? [...slices, { id: null, kind: "none" }]
        : slices,
  }
}
