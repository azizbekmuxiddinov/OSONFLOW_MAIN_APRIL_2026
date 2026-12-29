import type { ShopLanguage } from "@workspace/ui/lib/shop-window"

import type { Preview } from "./api"

/** What a customer of the previewed shop reads and might ask. */

export const CHAT_WORDS: Record<
  ShopLanguage,
  {
    greeting: string
    placeholder: string
    price: (name: string) => string
    size: (size: string) => string
    cheapest: string
    failed: string
  }
> = {
  uz: {
    greeting:
      "Assalomu alaykum! Mahsulotlar haqida so'rang: narxi, o'lchami, nimalar borligi.",
    placeholder: "Savolingizni yozing",
    price: (name) => `${name} narxi qancha?`,
    size: (size) => `${size} o'lcham bormi?`,
    cheapest: "Eng arzoni qaysi?",
    failed: "Javob kelmadi. Yana bir marta yozing.",
  },
  ru: {
    greeting: "Здравствуйте! Спрашивайте о товарах: цена, размер, что есть.",
    placeholder: "Напишите вопрос",
    price: (name) => `Сколько стоит ${name}?`,
    size: (size) => `Есть размер ${size}?`,
    cheapest: "Что самое недорогое?",
    failed: "Ответ не пришёл. Напишите ещё раз.",
  },
  en: {
    greeting: "Hello! Ask about the goods: prices, sizes, what there is.",
    placeholder: "Write your question",
    price: (name) => `How much is ${name}?`,
    size: (size) => `Do you have size ${size}?`,
    cheapest: "Which one is the cheapest?",
    failed: "No answer came. Write it once more.",
  },
}

/** Three questions its own goods can answer, each to be used once. */
export const firstQuestions = (
  products: Preview["products"],
  language: ShopLanguage
) => {
  const words = CHAT_WORDS[language]
  const sized = products.find((product) => product.options.length > 1)
  const size = sized?.options[Math.floor(sized.options.length / 2)]?.name

  return [
    products[0] ? words.price(products[0].name) : null,
    size ? words.size(size) : null,
    words.cheapest,
  ].filter((text) => text !== null)
}
