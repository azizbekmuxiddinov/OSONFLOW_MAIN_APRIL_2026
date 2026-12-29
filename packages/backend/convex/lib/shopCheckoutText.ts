import type { OrderUpdateLanguage } from "./orderUpdates"
import { cleanCode, MAX_CODE_LENGTH } from "./promos"
import { describeLine, groupDigits, type Quote } from "./shop"
import type { BuyerDetails } from "./shopCheckout"

export const readPromo = (value: string | undefined) => {
  const code = cleanCode((value ?? "").slice(0, 60))
  return code && code.length <= MAX_CODE_LENGTH * 2 ? code : undefined
}

/** The order as the customer would have written it; it opens the chat. */
export const orderMessage = (
  language: OrderUpdateLanguage,
  quote: Quote,
  { name, phone, address, note }: BuyerDetails
) => {
  const words = {
    uz: ["Buyurtma bermoqchiman:", "Promokod", "Ism", "Telefon", "Manzil", "Izoh", "Jami", "so'm"],
    ru: ["Хочу заказать:", "Промокод", "Имя", "Телефон", "Адрес", "Комментарий", "Итого", "сум"],
    en: ["I'd like to order:", "Promo code", "Name", "Phone", "Address", "Note", "Total", "so'm"],
  }[language] as [string, string, string, string, string, string, string, string]
  const [open, promo, whose, tel, where, comment, total, som] = words

  return [
    open,
    ...quote.lines.map(describeLine),
    "",
    `${whose}: ${name}`,
    `${tel}: ${phone}`,
    `${where}: ${address}`,
    ...(note ? [`${comment}: ${note}`] : []),
    ...(quote.promoCode ? [`${promo}: ${quote.promoCode}`] : []),
    `${total}: ${groupDigits(quote.total)} ${som}`,
  ].join("\n")
}
