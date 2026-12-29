import type { ShopLanguage } from "@workspace/ui/lib/shop-window"

/**
 * The shop as its owner sees it before it exists. Everything works but the
 * order itself, and what nobody has decided yet is not made up: a delivery
 * price of zero would read as a promise.
 */
export type ShopPreview = {
  /** Where this page is, instead of /shop/<address>. */
  path: string
  /** A question goes to the chat beside the preview. */
  ask: (text: string) => void
}

export const PREVIEW_COPY: Record<
  ShopLanguage,
  { sign: string; delivery: string; deliveryPrice: string; ordered: string }
> = {
  uz: {
    sign: "Ko'rib chiqish uchun. Bu do'kon hali ochilmagan.",
    delivery: "Yetkazish narxini o'zingiz belgilaysiz",
    deliveryPrice: "o'zingiz belgilaysiz",
    ordered:
      "Bu ko'rib chiqish, hech narsa buyurtma qilinmadi. Do'kon ochilgach, buyurtma shu yerdan sizga keladi.",
  },
  ru: {
    sign: "Предпросмотр. Этот магазин ещё не открыт.",
    delivery: "Цену доставки задаёте вы",
    deliveryPrice: "задаёте вы",
    ordered:
      "Это предпросмотр, заказ не оформлен. Когда магазин откроется, заказы отсюда будут приходить вам.",
  },
  en: {
    sign: "Preview. This shop isn't open yet.",
    delivery: "You set the delivery price",
    deliveryPrice: "you set it",
    ordered:
      "This is a preview, so nothing was ordered. Once the shop is open, orders from here come to you.",
  },
}
