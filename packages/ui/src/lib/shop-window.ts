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

const MONTHS: Record<ShopLanguage, string[]> = {
  uz: "yanvar fevral mart aprel may iyun iyul avgust sentabr oktabr noyabr dekabr".split(
    " "
  ),
  ru: "января февраля марта апреля мая июня июля августа сентября октября ноября декабря".split(
    " "
  ),
  en: "January February March April May June July August September October November December".split(
    " "
  ),
}

const DAY_MS = 24 * 60 * 60 * 1000
const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000

/** "5-yanvargacha": the last day of a sale, which ends at the midnight after. */
export const saleUntil = (endsAt: number, language: ShopLanguage) => {
  const last = new Date(endsAt - 1 + TASHKENT_OFFSET_MS)
  const day = last.getUTCDate()
  const month = MONTHS[language][last.getUTCMonth()]

  return {
    uz: `${day}-${month}gacha`,
    ru: `до ${day} ${month}`,
    en: `until ${day} ${month}`,
  }[language]
}

/**
 * The price to show, with the one before the sale and its last day. A page left
 * open past that day must not go on promising a price nobody can get.
 */
export const shopPrice = (
  product: {
    price: number
    regularPrice?: number | null
    saleEndsAt?: number | null
  },
  language: ShopLanguage,
  now = Date.now()
): { price: number; was: number | null; until: string | null } => {
  const { price, regularPrice, saleEndsAt } = product

  return !regularPrice
    ? { price, was: null, until: null }
    : saleEndsAt && saleEndsAt <= now
      ? { price: regularPrice, was: null, until: null }
      : {
          price,
          was: regularPrice,
          until: saleEndsAt ? saleUntil(saleEndsAt, language) : null,
        }
}

export type MonthlyPrice = { months: number; perMonth: number }

/** What paying monthly is called and what it is not, wherever it is shown. */
export const SHOP_MONTHLY_COPY: Record<
  ShopLanguage,
  {
    title: string
    from: (price: string, months: number) => string
    line: (months: number) => string
    each: (price: string) => string
    /** It is the shop's own arrangement, and nothing is approved here. */
    honest: string
    howToPay: string
    cash: string
    choice: (months: number, price: string) => string
    asked: (cash: string) => string
    before: string
  }
> = {
  uz: {
    title: "Muddatli to'lash",
    from: (price, months) => `oyiga ${price}dan, ${months} oy`,
    line: (months) => `${months} oy`,
    each: (price) => `oyiga ${price}`,
    honest: "Shartlarini do'kon xodimi siz bilan alohida kelishadi.",
    howToPay: "Qanday to'laysiz?",
    cash: "Naqd, yetkazilganda",
    choice: (months, price) => `${months} oy, oyiga ${price}`,
    asked: (cash) =>
      `Bu so'rov xolos: do'kon xodimi siz bilan bog'lanib kelishadi. Naqd narxi ${cash}.`,
    before: "Avvalgi narxi",
  },
  ru: {
    title: "Оплата по месяцам",
    from: (price, months) => `от ${price} в месяц, ${months} мес.`,
    line: (months) => `${months} мес.`,
    each: (price) => `${price} в месяц`,
    honest: "Условия с вами отдельно согласует сотрудник магазина.",
    howToPay: "Как хотите платить?",
    cash: "Наличными при получении",
    choice: (months, price) => `${months} мес. по ${price}`,
    asked: (cash) =>
      `Это только запрос: сотрудник магазина свяжется с вами и согласует условия. Цена наличными ${cash}.`,
    before: "Прежняя цена",
  },
  en: {
    title: "Paying monthly",
    from: (price, months) => `from ${price} a month, ${months} months`,
    line: (months) => `${months} months`,
    each: (price) => `${price} a month`,
    honest: "A person from the shop agrees the terms with you separately.",
    howToPay: "How would you like to pay?",
    cash: "In cash when it arrives",
    choice: (months, price) => `${months} months, ${price} a month`,
    asked: (cash) =>
      `This is only a request: a person from the shop will contact you to agree it. The cash price is ${cash}.`,
    before: "Price before",
  },
}

/** The smallest payment there is, to show beside a price. */
export const smallestMonthly = (prices: readonly MonthlyPrice[] | undefined) =>
  (prices ?? []).reduce<MonthlyPrice | null>(
    (best, item) => (!best || item.perMonth < best.perMonth ? item : best),
    null
  )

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
    previewText: (shop) => `${shop}: see the products and order.`,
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
    previewText: (shop) => `${shop}: mahsulotlarni ko'ring va buyurtma bering.`,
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
    previewText: (shop) => `${shop}: посмотрите товары и закажите.`,
    notFound: "Эта страница магазина закрыта",
    notFoundHint: "Магазин мог её закрыть, или в адресе ошибка.",
    madeWith: "Сделано в Osonflow",
    language: "Язык",
  },
}

/* ── what buyers say ─────────────────────────────────────────────────────── */

/** "4,8", and "4.8" in English. */
export const formatRating = (average: number, language: ShopLanguage) =>
  language === "en" ? String(average) : String(average).replace(".", ",")

export const SHOP_REVIEW_COPY: Record<
  ShopLanguage,
  {
    title: string
    /** Read aloud in place of the star. */
    rating: (average: string, count: number) => string
    count: (count: number) => string
    /** Why they can be believed. */
    honest: string
    stars: (count: number) => string
    shopAnswered: string
    photo: (index: number, name: string) => string
    showAll: string
    /** Beside a delivered order. */
    leave: string
    leaveFailed: string
  }
> = {
  uz: {
    title: "Xaridorlar bahosi",
    rating: (average, count) => `Baho: 5 dan ${average}, ${count} ta`,
    count: (count) => `${count} ta baho`,
    honest: "Faqat buyurtmasi yetkazilgan xaridorlar baho qo'ya oladi.",
    stars: (count) => `5 yulduzdan ${count} ta`,
    shopAnswered: "Do'kon javobi",
    photo: (index, name) => `${name} yuborgan ${index}-rasm`,
    showAll: "Hammasini ko'rsatish",
    leave: "Baho qo'yish",
    leaveFailed: "Hozir ochilmadi. Birozdan keyin urinib ko'ring.",
  },
  ru: {
    title: "Оценка покупателей",
    rating: (average, count) => `Оценка ${average} из 5, всего ${count}`,
    count: (count) => `оценок: ${count}`,
    honest: "Оценить могут только те, кому доставили заказ.",
    stars: (count) => `${count} из 5 звёзд`,
    shopAnswered: "Ответ магазина",
    photo: (index, name) => `Фото ${index}, ${name}`,
    showAll: "Показать все",
    leave: "Оценить",
    leaveFailed: "Сейчас не открылось. Попробуйте чуть позже.",
  },
  en: {
    title: "What buyers say",
    rating: (average, count) => `Rated ${average} out of 5, ${count} in all`,
    count: (count) => (count === 1 ? "1 rating" : `${count} ratings`),
    honest: "Only people whose order was delivered can rate it.",
    stars: (count) => `${count} of 5 stars`,
    shopAnswered: "The shop's answer",
    photo: (index, name) => `Photo ${index} from ${name}`,
    showAll: "Show all",
    leave: "Rate it",
    leaveFailed: "It didn't open just now. Try again in a little while.",
  },
}

/* ── the cart, on the shop page only ─────────────────────────────────────── */

type OrderStatus = "new" | "sent" | "delivered" | "cancelled"

type ShopCartCopy = {
  cart: string
  openCart: string
  count: (count: number) => string
  addToCart: string
  addOne: (product: string) => string
  removeOne: (product: string) => string
  chooseOf: (product: string) => string
  inCart: (count: number) => string
  share: string
  linkCopied: string
  ask: string
  askMessage: (product: string) => string
  /** What delivery costs, said under the shop's name. */
  delivery: (price: string) => string
  deliveryFree: string
  deliveryFreeFrom: (price: string) => string
  moreForFree: (price: string) => string
  payment: string
  emptyCart: string
  emptyCartHint: string
  toProducts: string
  gone: string
  onlyLeft: (count: number) => string
  choiceGone: string
  takeLeft: (count: number) => string
  remove: string
  goesWith: string
  havePromo: string
  promo: string
  apply: string
  promoWorks: (code: string) => string
  promoUnknown: string
  promoEnded: string
  promoUsed: string
  promoUsedUp: string
  promoMin: (price: string) => string
  goods: string
  discount: string
  deliveryLine: string
  free: string
  total: string
  details: string
  name: string
  phone: string
  usePhone: string
  address: string
  addressHint: string
  note: string
  noteHint: string
  missing: Record<"name" | "phone" | "address", string>
  orderFor: (price: string) => string
  ordering: string
  changed: (price: string) => string
  changedGone: string
  busy: string
  closed: string
  expired: string
  offline: string
  accepted: (number: number) => string
  alreadyAccepted: (number: number) => string
  acceptedHint: string
  done: string
  yourOrders: string
  /** A joiner keeps "1042-" and the word it belongs to on one line. */
  orderNumber: (number: number) => string
  status: Record<OrderStatus, string>
  shopWrote: string
  deliverTo: string
  bonus: string
  bonusUse: (amount: string) => string
  bonusBack: (amount: string) => string
}

const RU_GOODS = ["товар", "товара", "товаров"] as const
const ruGoods = (count: number) => {
  const last = count % 10
  const lastTwo = count % 100

  return RU_GOODS[
    last === 1 && lastTwo !== 11
      ? 0
      : last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)
        ? 1
        : 2
  ]
}

export const SHOP_CART_COPY: Record<ShopLanguage, ShopCartCopy> = {
  en: {
    cart: "Cart",
    openCart: "Open the cart",
    count: (count) => (count === 1 ? "1 item" : `${count} items`),
    addToCart: "Add to cart",
    addOne: (product) => `Add ${product}`,
    removeOne: (product) => `One less of ${product}`,
    chooseOf: (product) => `Choose: ${product}`,
    inCart: (count) => `${count} in your cart`,
    share: "Share",
    linkCopied: "Link copied",
    ask: "Ask a question",
    askMessage: (product) => `I have a question about: ${product}`,
    delivery: (price) => `Delivery ${price}`,
    deliveryFree: "Delivery is free",
    deliveryFreeFrom: (price) => `free from ${price}`,
    moreForFree: (price) => `${price} more and delivery is free`,
    payment: "Pay in cash when it arrives",
    emptyCart: "Your cart is empty",
    emptyCartHint: "Pick something you like and it will wait for you here.",
    toProducts: "See the products",
    gone: "No longer on sale",
    onlyLeft: (count) => `Only ${count} left`,
    choiceGone: "This choice is gone",
    takeLeft: (count) => `Take ${count}`,
    remove: "Remove",
    goesWith: "Goes well with this",
    havePromo: "I have a promo code",
    promo: "Promo code",
    apply: "Apply",
    promoWorks: (code) => `${code} is applied`,
    promoUnknown: "There is no such code. Check the spelling.",
    promoEnded: "This code has ended.",
    promoUsed: "You have already used this code.",
    promoUsedUp: "This code has been used up.",
    promoMin: (price) => `This code works from ${price} of products.`,
    goods: "Products",
    discount: "Discount",
    deliveryLine: "Delivery",
    free: "free",
    total: "Total",
    details: "Where should we bring it?",
    name: "Your name",
    phone: "Phone",
    usePhone: "Use my Telegram number",
    address: "Address",
    addressHint: "City, street, house, flat",
    note: "Note",
    noteHint: "Landmark, door code, good time to call",
    missing: {
      name: "Write your name.",
      phone: "Write the full phone number, so the courier can call.",
      address: "Write the full address.",
    },
    orderFor: (price) => `Order for ${price}`,
    ordering: "Placing the order…",
    changed: (price) =>
      `The price has changed. The new total is ${price}. If that's fine, tap once more.`,
    changedGone: "Something in your cart has just run out. Please check it.",
    busy: "Too many orders in a short time. Try again in a while or write to us.",
    closed: "The shop isn't taking orders here right now. Write to us.",
    expired:
      "Close the shop and open it again in Telegram. Your cart will be kept.",
    offline: "No connection. Your cart is kept, try again.",
    accepted: (number) => `Order ${number} is accepted`,
    alreadyAccepted: (number) => `Order ${number} was already accepted`,
    acceptedHint: "Come back to this page to see where your order is.",
    done: "Back to the shop",
    yourOrders: "Your orders",
    orderNumber: (number) => `Order ${number}`,
    status: {
      new: "Accepted",
      sent: "On its way",
      delivered: "Delivered",
      cancelled: "Cancelled",
    },
    shopWrote: "The shop wrote",
    deliverTo: "To",
    bonus: "Cashback used",
    bonusUse: (amount) => `Pay ${amount} with cashback`,
    bonusBack: (amount) => `You'll get ${amount} back once it is delivered`,
  },
  uz: {
    cart: "Savat",
    openCart: "Savatni ochish",
    count: (count) => `${count} ta`,
    addToCart: "Savatga qo'shish",
    addOne: (product) => `Savatga qo'shish: ${product}`,
    removeOne: (product) => `Bittaga kamaytirish: ${product}`,
    chooseOf: (product) => `Tanlang: ${product}`,
    inCart: (count) => `Savatda ${count} ta`,
    share: "Ulashish",
    linkCopied: "Havola nusxalandi",
    ask: "Savol berish",
    askMessage: (product) => `Savolim bor: ${product}`,
    delivery: (price) => `Yetkazib berish ${price}`,
    deliveryFree: "Yetkazib berish bepul",
    deliveryFreeFrom: (price) => `${price}dan bepul`,
    moreForFree: (price) =>
      `Yana ${price}lik xarid qilsangiz, yetkazib berish bepul`,
    payment: "To'lov yetkazilganda naqd pulda",
    emptyCart: "Savatingiz bo'sh",
    emptyCartHint: "Yoqqan narsangizni tanlang, u shu yerda turadi.",
    toProducts: "Mahsulotlarni ko'rish",
    gone: "Endi sotuvda yo'q",
    onlyLeft: (count) => `Faqat ${count} ta qoldi`,
    choiceGone: "Tanlaganingiz tugagan",
    takeLeft: (count) => `${count} ta olish`,
    remove: "O'chirish",
    goesWith: "Shu bilan yaxshi ketadi",
    havePromo: "Promokodim bor",
    promo: "Promokod",
    apply: "Qo'llash",
    promoWorks: (code) => `${code} qo'llandi`,
    promoUnknown: "Bunday promokod yo'q. Yozilishini tekshiring.",
    promoEnded: "Bu promokodning muddati tugagan.",
    promoUsed: "Siz bu promokoddan foydalangansiz.",
    promoUsedUp: "Bu promokod tugagan.",
    promoMin: (price) => `Bu promokod ${price}lik xariddan boshlab ishlaydi.`,
    goods: "Mahsulotlar",
    discount: "Chegirma",
    deliveryLine: "Yetkazib berish",
    free: "bepul",
    total: "Jami",
    details: "Qayerga olib boramiz?",
    name: "Ismingiz",
    phone: "Telefon",
    usePhone: "Telegramdagi raqamim",
    address: "Manzil",
    addressHint: "Shahar, ko'cha, uy, xonadon",
    note: "Izoh",
    noteHint: "Mo'ljal, domofon, qo'ng'iroq qilish vaqti",
    missing: {
      name: "Ismingizni yozing.",
      phone: "Telefon raqamini to'liq yozing, kuryer qo'ng'iroq qiladi.",
      address: "Manzilni to'liq yozing.",
    },
    orderFor: (price) => `${price}ga buyurtma berish`,
    ordering: "Buyurtma yuborilmoqda…",
    changed: (price) =>
      `Narx o'zgardi. Yangi jami: ${price}. Rozi bo'lsangiz, yana bir marta bosing.`,
    changedGone: "Savatdagi mahsulot hozirgina tugab qoldi. Tekshirib ko'ring.",
    busy: "Qisqa vaqtda juda ko'p buyurtma berildi. Birozdan keyin urinib ko'ring yoki bizga yozing.",
    closed: "Do'kon hozir bu yerda buyurtma olmayapti. Bizga yozing.",
    expired:
      "Do'konni yopib, Telegramda qayta oching. Savatingiz saqlanib qoladi.",
    offline: "Internet yo'q. Savatingiz saqlandi, qayta urinib ko'ring.",
    accepted: (number) => `${number}-\u2060buyurtma qabul qilindi`,
    alreadyAccepted: (number) =>
      `${number}-\u2060buyurtma avvalroq qabul qilingan`,
    acceptedHint: "Buyurtmangiz qayerdaligini shu sahifada ko'rasiz.",
    done: "Do'konga qaytish",
    yourOrders: "Buyurtmalaringiz",
    orderNumber: (number) => `${number}-\u2060buyurtma`,
    status: {
      new: "Qabul qilindi",
      sent: "Yo'lda",
      delivered: "Yetkazildi",
      cancelled: "Bekor qilindi",
    },
    shopWrote: "Do'kon yozdi",
    deliverTo: "Manzil",
    bonus: "Keshbekdan",
    bonusUse: (amount) => `Keshbekdan ${amount} ishlatish`,
    bonusBack: (amount) => `Yetkazilgach, ${amount} keshbek qaytadi`,
  },
  ru: {
    cart: "Корзина",
    openCart: "Открыть корзину",
    count: (count) => `${count} ${ruGoods(count)}`,
    addToCart: "В корзину",
    addOne: (product) => `Добавить: ${product}`,
    removeOne: (product) => `Убрать один: ${product}`,
    chooseOf: (product) => `Выберите: ${product}`,
    inCart: (count) => `В корзине: ${count}`,
    share: "Поделиться",
    linkCopied: "Ссылка скопирована",
    ask: "Задать вопрос",
    askMessage: (product) => `У меня вопрос о товаре: ${product}`,
    delivery: (price) => `Доставка ${price}`,
    deliveryFree: "Доставка бесплатно",
    deliveryFreeFrom: (price) => `от ${price} бесплатно`,
    moreForFree: (price) => `Ещё ${price}, и доставка бесплатно`,
    payment: "Оплата наличными при получении",
    emptyCart: "Корзина пуста",
    emptyCartHint: "Выберите то, что понравилось, и оно будет ждать здесь.",
    toProducts: "Смотреть товары",
    gone: "Больше не продаётся",
    onlyLeft: (count) => `Осталось только ${count}`,
    choiceGone: "Этого варианта больше нет",
    takeLeft: (count) => `Взять ${count}`,
    remove: "Убрать",
    goesWith: "К этому подойдёт",
    havePromo: "У меня есть промокод",
    promo: "Промокод",
    apply: "Применить",
    promoWorks: (code) => `${code} применён`,
    promoUnknown: "Такого промокода нет. Проверьте, как он написан.",
    promoEnded: "Срок промокода закончился.",
    promoUsed: "Вы уже использовали этот промокод.",
    promoUsedUp: "Этот промокод закончился.",
    promoMin: (price) => `Промокод действует при покупке от ${price}.`,
    goods: "Товары",
    discount: "Скидка",
    deliveryLine: "Доставка",
    free: "бесплатно",
    total: "Итого",
    details: "Куда привезти?",
    name: "Ваше имя",
    phone: "Телефон",
    usePhone: "Мой номер из Telegram",
    address: "Адрес",
    addressHint: "Город, улица, дом, квартира",
    note: "Комментарий",
    noteHint: "Ориентир, домофон, когда звонить",
    missing: {
      name: "Напишите ваше имя.",
      phone: "Напишите номер полностью, чтобы курьер мог позвонить.",
      address: "Напишите адрес полностью.",
    },
    orderFor: (price) => `Заказать за ${price}`,
    ordering: "Отправляем заказ…",
    changed: (price) =>
      `Цена изменилась. Новая сумма: ${price}. Если всё верно, нажмите ещё раз.`,
    changedGone: "Что-то из корзины только что закончилось. Проверьте её.",
    busy: "Слишком много заказов за короткое время. Попробуйте позже или напишите нам.",
    closed: "Магазин сейчас не принимает здесь заказы. Напишите нам.",
    expired:
      "Закройте магазин и откройте его в Telegram снова. Корзина сохранится.",
    offline: "Нет связи. Корзина сохранена, попробуйте ещё раз.",
    accepted: (number) => `Заказ ${number} принят`,
    alreadyAccepted: (number) => `Заказ ${number} уже был принят`,
    acceptedHint: "Возвращайтесь на эту страницу, чтобы узнать, где заказ.",
    done: "Вернуться в магазин",
    yourOrders: "Ваши заказы",
    orderNumber: (number) => `Заказ ${number}`,
    status: {
      new: "Принят",
      sent: "В пути",
      delivered: "Доставлен",
      cancelled: "Отменён",
    },
    shopWrote: "Магазин написал",
    deliverTo: "Адрес",
    bonus: "Кешбэк",
    bonusUse: (amount) => `Оплатить ${amount} кешбэком`,
    bonusBack: (amount) => `После доставки вернём ${amount} кешбэком`,
  },
}

/** On a shared computer: said in the widget and on the shop page alike. */
export const NOT_ME_COPY: Record<
  ShopLanguage,
  { ask: string; title: string; hint: string; confirm: string; keep: string }
> = {
  en: {
    ask: "This is not me",
    title: "Forget everything on this device?",
    hint: "The shop keeps the chat and the orders, but this browser will no longer show them.",
    confirm: "Forget",
    keep: "Cancel",
  },
  uz: {
    ask: "Bu men emasman",
    title: "Bu qurilmadagi ma'lumotlar unutilsinmi?",
    hint: "Suhbat va buyurtmalar do'konda qoladi, lekin bu brauzer ularni boshqa ko'rsatmaydi.",
    confirm: "Unutish",
    keep: "Bekor qilish",
  },
  ru: {
    ask: "Это не я",
    title: "Забыть всё на этом устройстве?",
    hint: "Переписка и заказы останутся у магазина, но в этом браузере их больше не будет видно.",
    confirm: "Забыть",
    keep: "Отмена",
  },
}
