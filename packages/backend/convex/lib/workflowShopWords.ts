import { groupDigits } from "./shop"
import type { OrderUpdateLanguage } from "./orderUpdates"

/**
 * What the shop steps say on their own, in the customer's language. Anything
 * the owner wrote in the step is used instead of these.
 */
const WORDS = {
  uz: {
    choose: "Tanlash",
    noneOfThese: "Hech biri to'g'ri kelmadi",
    chooseFromList:
      "Iltimos, ro'yxatdagi mahsulotlardan birini tanlang yoki boshqacha yozib ko'ring.",
    nothingToShow: "Afsuski, hozir mos mahsulot topilmadi.",
    justSoldOut: "Afsuski, {product} hozirgina tugadi.",
    askProduct: "Qaysi mahsulotni buyurtma qilasiz?",
    askSize: "{product}: qaysi variant kerak?",
    askAmount: "Nechta kerak?",
    askName: "Ismingizni yozing.",
    askPhone: "Telefon raqamingizni yozing. Masalan: 90 123 45 67.",
    askAddress:
      "Qayerga yetkazib beramiz? Shahar, ko'cha va uy raqamini yozing.",
    wrongSize: "Bunday variant yo'q. Quyidagilardan birini tanlang.",
    wrongAmount: "Sonini raqam bilan yozing, masalan: 2.",
    onlyLeft: "{product} dan {left} ta qoldi. Nechta kerak?",
    sizeSoldOut: "Bu variant hozirgina tugadi. Boshqasini tanlaysizmi?",
    wrongName: "Buyurtma kimga? Ismingizni yozing.",
    wrongPhone:
      "Bu raqam to'liq emasga o'xshaydi. Telefon raqamingizni qayta yozing, masalan: 90 123 45 67.",
    wrongAddress: "Manzilni to'liqroq yozing: shahar, ko'cha va uy raqami.",
    yes: "Ha, buyurtma beraman",
    change: "O'zgartirish",
    no: "Yo'q, kerak emas",
    pressYes: "Buyurtma berish uchun quyidagi tugmani bosing.",
    whatToChange: "Nimani o'zgartiramiz?",
    size: "Variant",
    amount: "Soni",
    name: "Ism",
    phone: "Telefon",
    address: "Manzil",
    totalChanged: "Narx hozirgina o'zgardi. Yangi hisob:",
    codeRefused:
      "{code} kodi bu buyurtmaga qo'llanmadi, shuning uchun narx chegirmasiz.",
    declined: "Xo'p, buyurtma berilmadi.",
    soldOut: "Afsuski, {product} tugagan.",
    ordersOff: "Hozircha bu yerda buyurtma qabul qilinmayapti.",
    personHelps: "Xodimimiz shu yerda yordam beradi.",
    needPerson:
      "Buyurtmani hozir rasmiylashtirib bo'lmadi. Xodimimiz shu yerda yordam beradi.",
    chooseOneOf: "Iltimos, birini tanlang: {options}.",
    noAnswerYet:
      "Bu yerda davom ettirib bo'lmadi. Xodimimiz shu yerda javob beradi.",
    money: "{sum} so'm",
  },
  ru: {
    choose: "Выбрать",
    noneOfThese: "Ничего не подошло",
    chooseFromList:
      "Пожалуйста, выберите товар из списка или напишите по-другому.",
    nothingToShow: "К сожалению, сейчас ничего подходящего нет.",
    justSoldOut: "К сожалению, {product} только что закончился.",
    askProduct: "Какой товар хотите заказать?",
    askSize: "{product}: какой вариант нужен?",
    askAmount: "Сколько штук нужно?",
    askName: "Напишите, пожалуйста, ваше имя.",
    askPhone: "Напишите номер телефона. Например: 90 123 45 67.",
    askAddress: "Куда доставить? Напишите город, улицу и номер дома.",
    wrongSize: "Такого варианта нет. Выберите один из этих.",
    wrongAmount: "Напишите количество цифрой, например: 2.",
    onlyLeft: "{product}: осталось {left} шт. Сколько нужно?",
    sizeSoldOut: "Этот вариант только что закончился. Выберете другой?",
    wrongName: "На кого оформить заказ? Напишите ваше имя.",
    wrongPhone:
      "Похоже, номер неполный. Напишите его ещё раз, например: 90 123 45 67.",
    wrongAddress: "Напишите адрес полнее: город, улица и номер дома.",
    yes: "Да, заказываю",
    change: "Изменить",
    no: "Нет, не нужно",
    pressYes: "Чтобы оформить заказ, нажмите кнопку ниже.",
    whatToChange: "Что изменить?",
    size: "Вариант",
    amount: "Количество",
    name: "Имя",
    phone: "Телефон",
    address: "Адрес",
    totalChanged: "Цена только что изменилась. Новый расчёт:",
    codeRefused:
      "Промокод {code} к этому заказу не применился, поэтому цена без скидки.",
    declined: "Хорошо, заказ не оформлен.",
    soldOut: "К сожалению, {product} закончился.",
    ordersOff: "Сейчас заказы здесь не принимаются.",
    personHelps: "Наш сотрудник поможет вам прямо здесь.",
    needPerson:
      "Сейчас не получилось оформить заказ. Наш сотрудник поможет вам прямо здесь.",
    chooseOneOf: "Пожалуйста, выберите одно из: {options}.",
    noAnswerYet:
      "Здесь продолжить не получилось. Наш сотрудник ответит вам прямо здесь.",
    money: "{sum} сум",
  },
  en: {
    choose: "Choose",
    noneOfThese: "None of these",
    chooseFromList:
      "Please choose a product from the list, or try other words.",
    nothingToShow: "Sorry, there is nothing suitable right now.",
    justSoldOut: "Sorry, {product} has just sold out.",
    askProduct: "Which product would you like to order?",
    askSize: "{product}: which one do you need?",
    askAmount: "How many do you need?",
    askName: "What is your name?",
    askPhone: "What is your phone number? For example: 90 123 45 67.",
    askAddress:
      "Where should we deliver it? Please write the city, street and house number.",
    wrongSize: "There is no such option. Please choose one of these.",
    wrongAmount: "Please write the amount as a number, for example: 2.",
    onlyLeft: "Only {left} of {product} left. How many do you need?",
    sizeSoldOut: "That one has just sold out. Would you like another?",
    wrongName: "Who is the order for? Please write your name.",
    wrongPhone:
      "That number looks incomplete. Please write it again, for example: 90 123 45 67.",
    wrongAddress:
      "Please write the full address: city, street and house number.",
    yes: "Yes, place the order",
    change: "Change something",
    no: "No, thank you",
    pressYes: "To place the order, press the button below.",
    whatToChange: "What should we change?",
    size: "Option",
    amount: "Amount",
    name: "Name",
    phone: "Phone",
    address: "Address",
    totalChanged: "The price has just changed. The new total:",
    codeRefused:
      "The code {code} does not work for this order, so the price is without a discount.",
    declined: "All right, no order was placed.",
    soldOut: "Sorry, {product} is sold out.",
    ordersOff: "Orders are not being taken here right now.",
    personHelps: "A person from our team will help you here.",
    needPerson:
      "The order could not be placed right now. A person from our team will help you here.",
    chooseOneOf: "Please choose one of: {options}.",
    noAnswerYet:
      "We could not carry on here. A person from our team will answer you here.",
    money: "{sum} so'm",
  },
} satisfies Record<OrderUpdateLanguage, Record<string, string>>

type Word = keyof (typeof WORDS)["uz"]

export type ShopWords = (
  word: Word,
  values?: Record<string, string | number>
) => string

export const shopWords =
  (language: OrderUpdateLanguage): ShopWords =>
  (word, values = {}) =>
    // A function, so a "$" in a product name is not read as a pattern.
    WORDS[language][word].replace(/\{(\w+)\}/g, (_match, key: string) =>
      String(values[key] ?? "")
    )

export const moneyWords = (words: ShopWords, sum: number) =>
  words("money", { sum: groupDigits(sum) })
