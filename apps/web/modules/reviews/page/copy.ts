import type { ShopLanguage } from "@workspace/ui/lib/shop-window"

/** What a customer reads on the review page. */

type Notice = { title: string; hint: string }

type Copy = {
  title: string
  order: (number: number) => string
  stars: (count: number) => string
  starsOf: (product: string) => string
  /** What each number of stars says, shown beside them. */
  meaning: [string, string, string, string, string]
  words: (stars: number) => string
  wordsHint: string
  addPhoto: string
  photo: (index: number) => string
  removePhoto: string
  photoFailed: string
  name: string
  nameHint: string
  send: string
  sending: string
  pickFirst: string
  failed: string
  busyNow: string
  tooLate: string
  thanks: string
  thanksHint: (until: string) => string
  badHint: string
  change: string
  toShop: (shop: string) => string
  madeWith: string
  closed: string
  shopAnswered: string
  gone: Notice
  expired: Notice
  busy: Notice
}

export const REVIEW_PAGE_COPY: Record<ShopLanguage, Copy> = {
  uz: {
    title: "Buyurtmangiz yoqdimi?",
    order: (number) => `${number}-\u2060buyurtma`,
    stars: (count) => `5 yulduzdan ${count} ta`,
    starsOf: (product) => `Baho: ${product}`,
    meaning: ["Juda yomon", "Yomon", "O'rtacha", "Yaxshi", "A'lo"],
    words: (stars) =>
      stars <= 2 ? "Nima yoqmadi?" : "Bir-ikki so'z yozasizmi?",
    wordsHint: "Ixtiyoriy",
    addPhoto: "Rasm qo'shish",
    photo: (index) => `${index}-rasm`,
    removePhoto: "Rasmni olib tashlash",
    photoFailed: "Bu rasm qo'shilmadi. Boshqasini tanlab ko'ring.",
    name: "Sharhda chiqadigan ism",
    nameHint: "Telefon va manzilingiz hech qayerda ko'rinmaydi.",
    send: "Yuborish",
    sending: "Yuborilmoqda…",
    pickFirst: "Avval yulduzlarni belgilang.",
    failed:
      "Yuborilmadi. Yozganlaringiz shu yerda turibdi, qayta urinib ko'ring.",
    busyNow: "Biroz kuting va qayta yuboring.",
    tooLate: "7 kun o'tgan, bu sharhni endi o'zgartirib bo'lmaydi.",
    thanks: "Rahmat, sharhingiz yozildi",
    thanksHint: (until) =>
      `Bahongiz o'rtacha bahoga qo'shildi. Uni ${until} o'zgartira olasiz.`,
    badHint: "Do'kon sharhingizni hozir oladi.",
    change: "O'zgartirish",
    toShop: (shop) => `Do'konga o'tish: ${shop}`,
    madeWith: "Osonflow yordamida yaratilgan",
    closed: "Bu sharhni endi o'zgartirib bo'lmaydi.",
    shopAnswered: "Do'kon javobi",
    gone: {
      title: "Bu havola ishlamaydi",
      hint: "Havola to'liq ochilganini tekshiring yoki do'kondan yangisini so'rang.",
    },
    expired: {
      title: "Bu havolaning muddati tugagan",
      hint: "Sharhni havola kelganidan keyin 60 kun ichida yozish mumkin.",
    },
    busy: {
      title: "Hozir ochilmadi",
      hint: "Bir daqiqadan keyin sahifani yangilang.",
    },
  },
  ru: {
    title: "Понравился ли вам заказ?",
    order: (number) => `Заказ\u00a0${number}`,
    stars: (count) => `${count} из 5 звёзд`,
    starsOf: (product) => `Оценка: ${product}`,
    meaning: ["Ужасно", "Плохо", "Нормально", "Хорошо", "Отлично"],
    words: (stars) =>
      stars <= 2 ? "Что не понравилось?" : "Напишете пару слов?",
    wordsHint: "По желанию",
    addPhoto: "Добавить фото",
    photo: (index) => `Фото ${index}`,
    removePhoto: "Убрать фото",
    photoFailed: "Это фото не добавилось. Попробуйте другое.",
    name: "Имя в отзыве",
    nameHint: "Ваш телефон и адрес нигде не показываются.",
    send: "Отправить",
    sending: "Отправляем…",
    pickFirst: "Сначала поставьте звёзды.",
    failed:
      "Не отправилось. Всё, что вы написали, осталось здесь, попробуйте ещё раз.",
    busyNow: "Немного подождите и отправьте ещё раз.",
    tooLate: "Прошло 7 дней, этот отзыв уже нельзя изменить.",
    thanks: "Спасибо, отзыв записан",
    thanksHint: (until) =>
      `Ваша оценка вошла в средний балл. Изменить её можно ${until}.`,
    badHint: "Магазин получит ваш отзыв прямо сейчас.",
    change: "Изменить",
    toShop: (shop) => `Перейти в магазин: ${shop}`,
    madeWith: "Сделано в Osonflow",
    closed: "Этот отзыв уже нельзя изменить.",
    shopAnswered: "Ответ магазина",
    gone: {
      title: "Эта ссылка не работает",
      hint: "Проверьте, что ссылка открылась целиком, или попросите у магазина новую.",
    },
    expired: {
      title: "Срок этой ссылки закончился",
      hint: "Отзыв можно оставить в течение 60 дней после того, как пришла ссылка.",
    },
    busy: {
      title: "Сейчас не открылось",
      hint: "Обновите страницу через минуту.",
    },
  },
  en: {
    title: "Did you like your order?",
    order: (number) => `Order\u00a0${number}`,
    stars: (count) => `${count} of 5 stars`,
    starsOf: (product) => `Rating: ${product}`,
    meaning: ["Very bad", "Bad", "Okay", "Good", "Excellent"],
    words: (stars) =>
      stars <= 2 ? "What was wrong?" : "Would you add a few words?",
    wordsHint: "Only if you like",
    addPhoto: "Add a photo",
    photo: (index) => `Photo ${index}`,
    removePhoto: "Remove the photo",
    photoFailed: "This photo wasn't added. Try another one.",
    name: "Name on the review",
    nameHint: "Your phone and address are never shown.",
    send: "Send",
    sending: "Sending…",
    pickFirst: "Choose the stars first.",
    failed: "Not sent. What you wrote is still here, try again.",
    busyNow: "Wait a little and send again.",
    tooLate: "7 days have passed, so this review can't be changed any more.",
    thanks: "Thank you, your review is saved",
    thanksHint: (until) =>
      `Your rating is now part of the average. You can change it ${until}.`,
    badHint: "The shop gets your review right now.",
    change: "Change it",
    toShop: (shop) => `Go to the shop: ${shop}`,
    madeWith: "Made with Osonflow",
    closed: "This review can't be changed any more.",
    shopAnswered: "The shop's answer",
    gone: {
      title: "This link doesn't work",
      hint: "Check that the whole link opened, or ask the shop for a new one.",
    },
    expired: {
      title: "This link has run out",
      hint: "A review can be left within 60 days after the link came.",
    },
    busy: {
      title: "It didn't open just now",
      hint: "Refresh the page in a minute.",
    },
  },
}
