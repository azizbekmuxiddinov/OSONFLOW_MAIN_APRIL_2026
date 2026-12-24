/**
 * What customers read while looking through a business's products, in the
 * widget and on its shop page. The dashboard's own translations do not reach
 * either, and these are the customer's words, not the owner's.
 */

export type ShopLanguage = "en" | "uz" | "ru"

export const SHOP_LANGUAGES: Record<ShopLanguage, string> = {
  uz: "O'zbekcha",
  ru: "Русский",
  en: "English",
}

export const isShopLanguage = (value: unknown): value is ShopLanguage =>
  value === "en" || value === "uz" || value === "ru"

/**
 * The first of the customer's languages we speak. Many phones here are left in
 * English by people who are not, so English gives way to the language the
 * business itself writes in.
 */
export const pickShopLanguage = (
  preferred: readonly string[],
  business?: ShopLanguage | null
): ShopLanguage => {
  const known = preferred
    .map((tag) => tag.trim().slice(0, 2).toLowerCase())
    .find(isShopLanguage)

  return known && known !== "en" ? known : (business ?? known ?? "en")
}

/** The language a business's own greeting is written in, when it is clear. */
export const guessShopLanguage = (text: string): ShopLanguage | null => {
  if (/[ўқғҳ]/i.test(text)) return "uz"
  if (/[а-яё]/i.test(text)) return "ru"

  return /[og]['‘’ʻ`]|\b(?:salom|assalomu|qanday|yordam|savol\w*|sizga|siz|uchun|kerak|yozing|xush|kelibsiz)\b/i.test(
    text
  )
    ? "uz"
    : null
}

/** 1250000 → "1 250 000 so'm", with spaces that never break across lines. */
export const formatShopPrice = (value: number, language: ShopLanguage) =>
  `${String(Math.round(value)).replace(/\B(?=(\d{3})+$)/g, "\u00a0")}\u00a0${
    language === "ru" ? "сум" : "so'm"
  }`

type ShopCopy = {
  products: string
  search: string
  close: string
  back: string
  soldOut: string
  left: (count: number) => string
  choose: string
  chooseFirst: string
  order: string
  orderInChat: string
  orderInTelegram: string
  writeToUs: string
  /** The customer's own first message. */
  orderMessage: (product: string, option?: string) => string
  showMore: string
  loading: string
  nothingFound: string
  tryAnother: string
  empty: string
  emptyHint: string
  failed: string
  retry: string
  gone: string
  cash: string
  /** Under the link in Telegram and Instagram. */
  previewText: (shop: string) => string
  notFound: string
  notFoundHint: string
  madeWith: string
  language: string
}

const named = (product: string, option?: string) =>
  option ? `${product}, ${option}` : product

export const SHOP_COPY: Record<ShopLanguage, ShopCopy> = {
  en: {
    products: "Products",
    search: "Search products",
    close: "Close",
    back: "Back",
    soldOut: "Sold out",
    left: (count) => `Only ${count} left`,
    choose: "Choose",
    chooseFirst: "Choose one first",
    order: "Order this",
    orderInChat: "Order in chat",
    orderInTelegram: "Order in Telegram",
    writeToUs: "Write to us",
    orderMessage: (product, option) =>
      `I'd like to order: ${named(product, option)}`,
    showMore: "Show more",
    loading: "Loading…",
    nothingFound: "Nothing found",
    tryAnother: "Try another word.",
    empty: "No products yet",
    emptyHint: "Come back a little later.",
    failed: "Couldn't load the products",
    retry: "Try again",
    gone: "This product is no longer on sale.",
    cash: "Pay in cash when it arrives",
    previewText: (shop) => `${shop}: see the products and order in chat.`,
    notFound: "This shop page isn't open",
    notFoundHint: "The shop may have closed it, or the address has a typo.",
    madeWith: "Made with Osonflow",
    language: "Language",
  },
  uz: {
    products: "Mahsulotlar",
    search: "Mahsulot qidirish",
    close: "Yopish",
    back: "Orqaga",
    soldOut: "Tugagan",
    left: (count) => `${count} ta qoldi`,
    choose: "Tanlang",
    chooseFirst: "Avval bittasini tanlang",
    order: "Buyurtma berish",
    orderInChat: "Chatda buyurtma berish",
    orderInTelegram: "Telegramda buyurtma berish",
    writeToUs: "Bizga yozing",
    orderMessage: (product, option) =>
      `Buyurtma bermoqchiman: ${named(product, option)}`,
    showMore: "Yana ko'rsatish",
    loading: "Yuklanmoqda…",
    nothingFound: "Hech narsa topilmadi",
    tryAnother: "Boshqa so'z bilan qidirib ko'ring.",
    empty: "Hozircha mahsulot yo'q",
    emptyHint: "Birozdan keyin qayta kiring.",
    failed: "Mahsulotlar yuklanmadi",
    retry: "Qayta urinish",
    gone: "Bu mahsulot endi sotuvda yo'q.",
    cash: "To'lov yetkazilganda naqd pulda",
    previewText: (shop) =>
      `${shop}: mahsulotlarni ko'ring va chatda buyurtma bering.`,
    notFound: "Bu do'kon sahifasi ochiq emas",
    notFoundHint: "Do'kon uni yopgan yoki manzilda xato bo'lishi mumkin.",
    madeWith: "Osonflow yordamida yaratilgan",
    language: "Til",
  },
  ru: {
    products: "Товары",
    search: "Поиск товаров",
    close: "Закрыть",
    back: "Назад",
    soldOut: "Нет в наличии",
    left: (count) => `Осталось ${count}`,
    choose: "Выберите",
    chooseFirst: "Сначала выберите вариант",
    order: "Заказать",
    orderInChat: "Заказать в чате",
    orderInTelegram: "Заказать в Telegram",
    writeToUs: "Написать нам",
    orderMessage: (product, option) =>
      `Хочу заказать: ${named(product, option)}`,
    showMore: "Показать ещё",
    loading: "Загрузка…",
    nothingFound: "Ничего не найдено",
    tryAnother: "Попробуйте другое слово.",
    empty: "Товаров пока нет",
    emptyHint: "Загляните чуть позже.",
    failed: "Не удалось загрузить товары",
    retry: "Повторить",
    gone: "Этого товара больше нет в продаже.",
    cash: "Оплата наличными при получении",
    previewText: (shop) => `${shop}: посмотрите товары и закажите в чате.`,
    notFound: "Эта страница магазина закрыта",
    notFoundHint: "Магазин мог её закрыть, или в адресе ошибка.",
    madeWith: "Сделано в Osonflow",
    language: "Язык",
  },
}
