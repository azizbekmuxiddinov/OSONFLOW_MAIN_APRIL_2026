import type { OrderUpdateLanguage } from "./orderUpdates"

/** Finished sentences about couriers, in the reader's language. */

export type CourierProblem =
  | "no_answer"
  | "refused"
  | "wrong_address"
  | "tomorrow"
  | "late"

const spacedPhone = (phone: string) =>
  phone.replace(/^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/, "+998 $1 $2 $3 $4")

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? ""

/** Added to "on its way" when the owner allows it. The dashboard shows it too. */
export const courierSentence = (
  language: OrderUpdateLanguage,
  courier: { name: string; phone?: string }
) => {
  const name = firstName(courier.name)
  const phone = courier.phone ? spacedPhone(courier.phone) : null

  return {
    uz: phone
      ? `Buyurtmani ${name} olib boradi, telefoni: ${phone}.`
      : `Buyurtmani ${name} olib boradi.`,
    ru: phone
      ? `Курьер: ${name}, телефон: ${phone}.`
      : `Курьер: ${name}.`,
    en: phone
      ? `Your courier is ${name}, phone: ${phone}.`
      : `Your courier is ${name}.`,
  }[language]
}

const PROBLEMS: Record<OrderUpdateLanguage, Record<CourierProblem, string>> = {
  uz: {
    no_answer: "mijoz telefonni ko'tarmadi",
    refused: "mijoz olmadi",
    wrong_address: "manzil noto'g'ri",
    tomorrow: "mijoz ertaga olib kelishni so'radi",
    late: "",
  },
  ru: {
    no_answer: "клиент не ответил",
    refused: "клиент отказался",
    wrong_address: "неверный адрес",
    tomorrow: "клиент просит привезти завтра",
    late: "",
  },
  en: {
    no_answer: "the customer didn't answer",
    refused: "the customer refused it",
    wrong_address: "the address is wrong",
    tomorrow: "the customer asked for tomorrow",
    late: "",
  },
}

/** For the team's Telegram. `name` is already safe to put in HTML. */
export const problemAlert = (
  language: OrderUpdateLanguage,
  problem: { reason: CourierProblem; number: number; name: string; cash: string }
) => {
  const { reason, number, name, cash } = problem

  if (reason === "late") {
    return {
      uz: `⚠️ <b>№${number}</b>: ${name} buyurtmani topshirib, ${cash} olganini aytdi. Lekin buyurtma endi bu kuryerda emas. Tekshirib ko'ring.`,
      ru: `⚠️ <b>№${number}</b>: ${name} сообщает: заказ доставлен, взято ${cash}. Но заказ уже не у этого курьера. Проверьте, пожалуйста.`,
      en: `⚠️ <b>№${number}</b>: ${name} says it is delivered and took ${cash}, but the order is no longer with them. Please check.`,
    }[language]
  }

  const why = PROBLEMS[language][reason]

  return {
    uz: `🚚 <b>№${number}</b> yetkazilmadi: ${why}. Kuryer: ${name}. Buyurtma hali kuryerda.`,
    ru: `🚚 <b>№${number}</b> не доставлен: ${why}. Курьер: ${name}. Заказ пока у курьера.`,
    en: `🚚 <b>№${number}</b> was not delivered: ${why}. Courier: ${name}. The order is still with them.`,
  }[language]
}

/** A line of the evening summary. */
export const courierCashLine = (language: OrderUpdateLanguage, cash: string) =>
  ({
    uz: `Kuryerlardagi naqd pul: <b>${cash}</b>`,
    ru: `Наличные у курьеров: <b>${cash}</b>`,
    en: `Cash with couriers: <b>${cash}</b>`,
  })[language]
