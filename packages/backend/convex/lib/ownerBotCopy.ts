import type { TeamLanguage } from "./teamTelegram"

/**
 * What the team bot says about orders and products. Names and other words that
 * people typed are passed in already escaped.
 */

type OrderState = "new" | "sent" | "delivered" | "cancelled"

const EN = {
  money: (amount: string) => `${amount} so'm`,
  order: (number: number) => `🛍 <b>Order №${number}</b>`,
  state: {
    new: "Not sent yet",
    sent: "🚚 On the way",
    delivered: "✅ Delivered",
    cancelled: "✖️ Cancelled",
  } as Record<OrderState, string>,
  cancelledByCustomer: "✖️ The customer cancelled it",
  sentButton: "🚚 On the way",
  deliveredButton: "✅ Delivered",
  cancelButton: "Cancel order",
  cancelQuestion: "<b>Cancel this order?</b>",
  cancelYes: "Yes, cancel it",
  cancelNo: "No, keep it",
  undoButton: "↩️ Undo",
  already: (state: string) => `Already done: ${state}`,
  undone: "Undone.",
  undoTooLate: "Too late to undo here. Change it in Osonflow.",
  undoFailed:
    "Couldn't bring it back: something in it is sold out, or its promo code has been used up.",
  nothingToSend: "Nothing to send. Every order is on its way or delivered.",
  toSend: (count: number, isMore: boolean) =>
    `<b>Still to send: ${count}${isMore ? "+" : ""}</b>`,
  moreButton: "Show more",
  noMore: "That was the last one.",

  notFound: "That isn't in your shop any more.",
  notAllowed:
    "You get alerts here, but can't change orders or products. An admin of your shop can allow it in Osonflow → Telegram alerts.",
  removed:
    "You are no longer on this shop's team, so its alerts are disconnected.",
  unsure: "Couldn't check your access just now. Try again in a minute.",
  slowDown: "Too fast. Wait a few seconds.",
  failed: "That didn't work. Try again.",
  chooseShop: "Which shop?",
  shopChosen: (name: string) =>
    `You're now working in <b>${name}</b>. To change shops, send /shop.`,
  oneShop: "You are connected to one shop only.",
  shopNumber: (number: number) => `Shop ${number}`,

  tooManyPhotos: (count: number) =>
    `I read the first ${count} photos. Send the rest separately.`,
  nothingOnPhoto:
    "I couldn't tell what this is. Send a clearer photo, or write the name and price under it.",
  photoLimit:
    "That's 100 photos today, the most I can read in a day. Try tomorrow, or add products in Osonflow.",
  photoFailed: "I couldn't open that photo. Send it again.",
  sendAsPhoto: "Send it as a photo, not as a file, and I'll read it.",
  sizes: (sizes: string) => `Sizes: ${sizes}`,
  priceReadFrom: (words: string) => `written as “${words}”`,
  noPrice: "No price yet",
  notOnSale: "Not on sale yet. Check it, then tap “Put on sale”.",
  needsPrice: "Not on sale yet: it needs a price.",
  onSale: "✅ On sale",
  dropped: "Dropped. Nothing was added.",
  addButton: "Put on sale",
  setPriceButton: "Write the price",
  priceButton: "Change price",
  nameButton: "Change name",
  dropButton: "Drop it",
  changeButton: "Change something",
  nameTaken:
    "You already have a product with this name. Change the name first.",
  tooManyProducts: "Your product list is full (500).",
  askPrice: (name: string) =>
    `What does <b>${name}</b> cost? Write the price in so'm, for example <code>189 000</code> or <code>189 ming</code>.`,
  askName: (name: string) => `Write the new name for <b>${name}</b>.`,
  badPrice:
    "I need one price in so'm, from 1 000. For example <code>189 000</code> or <code>189 ming</code>.",
  badName: "A name can be up to 120 characters.",
  priceExample: "189 000",

  findHint:
    "To find one, write a word after the command: <code>/products shirt</code>",
  newest: "<b>Your newest products</b>",
  found: (count: number) => `<b>Found: ${count}</b>. Which one?`,
  noneFound: (word: string) => `Nothing found for “${word}”.`,
  noProducts: "No products yet. Send me a photo of one to add it.",
  hidden: "🙈 Hidden from customers",
  inStock: "In stock",
  left: (count: number) => `${count} left`,
  soldOut: "Sold out",
  saleOn: (price: string) => `On sale now, normally ${price}`,
  soldOutButton: "Sold out",
  backButton: "Back in stock",
  hideButton: "Hide",
  showButton: "Show",
  soldOutQuestion:
    "<b>Mark as sold out?</b> The counts above will become zero.",
  soldOutYes: "Yes, sold out",
  no: "No",
  saveButton: "Save",
  keepButton: "Keep the old price",
  confirmPrice: (from: string, to: string) =>
    `Change the price from ${from} to <b>${to}</b>?`,
  priceKept: "The price stays as it was.",
  saved: "Saved.",
  expired: "That question is out of date. Start again.",
  endSaleFirst:
    "This product is in a sale now. End the sale in Osonflow first, then change the price.",
  askStock: (name: string) =>
    `How many <b>${name}</b> do you have? Write a number.`,
  askStockEach: (name: string, sizes: string) =>
    `<b>${name}</b>: how many of each of these do you have? ${sizes}\nWrite one number for each of them.`,
  dontCountButton: "Don't count, just in stock",
  badStock: "Write a whole number, from 1 to 1 000 000.",
  openButton: "Open in Osonflow",

  help: (canManage: boolean, isSeveral: boolean) =>
    [
      "<b>What you can do here</b>",
      ...(canManage
        ? [
            "/orders — orders still to send, each with its buttons",
            "Send a photo — I read the name and price and add the product",
            "/products <i>word</i> — change the price, mark sold out, hide",
          ]
        : []),
      "/today — today's orders and who is waiting",
      ...(isSeveral ? ["/shop — switch to another shop"] : []),
      "",
      "Reply to an alert to answer that customer.",
      "/stop pauses alerts, /resume turns them back on.",
    ].join("\n"),
  menu: {
    orders: "Orders still to send",
    products: "Find and change a product",
    today: "Today's orders",
    shop: "Switch shops",
    help: "What this bot can do",
  },
  linkedMore: "You can also run the shop from here. Send /help to see how.",
}

export type OwnerCopy = typeof EN

const UZ: OwnerCopy = {
  money: (amount) => `${amount} so'm`,
  order: (number) => `🛍 <b>Buyurtma №${number}</b>`,
  state: {
    new: "Hali yuborilmagan",
    sent: "🚚 Yo'lda",
    delivered: "✅ Yetkazildi",
    cancelled: "✖️ Bekor qilindi",
  },
  cancelledByCustomer: "✖️ Mijoz bekor qildi",
  sentButton: "🚚 Yo'lga chiqdi",
  deliveredButton: "✅ Yetkazildi",
  cancelButton: "Bekor qilish",
  cancelQuestion: "<b>Buyurtma bekor qilinsinmi?</b>",
  cancelYes: "Ha, bekor qilinsin",
  cancelNo: "Yo'q, qolsin",
  undoButton: "↩️ Qaytarish",
  already: (state) => `Allaqachon bajarilgan: ${state}`,
  undone: "Qaytarildi.",
  undoTooLate: "Endi bu yerdan qaytarib bo'lmaydi. Osonflow'da o'zgartiring.",
  undoFailed:
    "Qaytarib bo'lmadi: undagi mahsulot tugagan yoki promokod ishlatib bo'lingan.",
  nothingToSend:
    "Yuboriladigan buyurtma yo'q. Hammasi yo'lda yoki yetkazilgan.",
  toSend: (count, isMore) =>
    `<b>Hali yuborilmagan: ${count}${isMore ? "+" : ""} ta</b>`,
  moreButton: "Yana ko'rsatish",
  noMore: "Boshqa qolmadi.",

  notFound: "Bu endi do'koningizda yo'q.",
  notAllowed:
    "Sizga bildirishnomalar keladi, lekin buyurtma va mahsulotlarni o'zgartira olmaysiz. Do'kon administratori bunga Osonflow → Telegram bildirishnomalari bo'limida ruxsat berishi mumkin.",
  removed:
    "Siz endi bu do'kon jamoasida emassiz, shuning uchun bildirishnomalar uzildi.",
  unsure:
    "Ruxsatingizni hozir tekshirib bo'lmadi. Bir daqiqadan keyin urinib ko'ring.",
  slowDown: "Juda tez. Bir necha soniya kuting.",
  failed: "Bajarilmadi. Yana urinib ko'ring.",
  chooseShop: "Qaysi do'kon?",
  shopChosen: (name) =>
    `Endi <b>${name}</b> do'konida ishlayapsiz. Almashtirish uchun /shop yuboring.`,
  oneShop: "Siz faqat bitta do'konga ulangansiz.",
  shopNumber: (number) => `${number}-do'kon`,

  tooManyPhotos: (count) =>
    `Birinchi ${count} ta rasmni o'qidim. Qolganini alohida yuboring.`,
  nothingOnPhoto:
    "Bu nima ekanini tushunmadim. Aniqroq rasm yuboring yoki rasm tagiga nomi va narxini yozing.",
  photoLimit:
    "Bugun 100 ta rasm o'qildi, bir kunda bundan ko'p o'qiy olmayman. Ertaga davom eting yoki mahsulotni Osonflow'da qo'shing.",
  photoFailed: "Rasmni ochib bo'lmadi. Qaytadan yuboring.",
  sendAsPhoto: "Fayl qilib emas, rasm qilib yuboring, shunda o'qiyman.",
  sizes: (sizes) => `O'lchamlar: ${sizes}`,
  priceReadFrom: (words) => `“${words}” deb yozilgan`,
  noPrice: "Narxi hali yo'q",
  notOnSale: "Hali sotuvda emas. Tekshirib, «Sotuvga qo'yish»ni bosing.",
  needsPrice: "Hali sotuvda emas: narxi kerak.",
  onSale: "✅ Sotuvda",
  dropped: "Olib tashlandi. Hech narsa qo'shilmadi.",
  addButton: "Sotuvga qo'yish",
  setPriceButton: "Narxini yozish",
  priceButton: "Narxini o'zgartirish",
  nameButton: "Nomini o'zgartirish",
  dropButton: "Kerak emas",
  changeButton: "O'zgartirish",
  nameTaken: "Bunday nomli mahsulot bor. Avval nomini o'zgartiring.",
  tooManyProducts: "Mahsulotlar ro'yxati to'lgan (500 ta).",
  askPrice: (name) =>
    `<b>${name}</b> narxi qancha? So'mda yozing, masalan <code>189 000</code> yoki <code>189 ming</code>.`,
  askName: (name) => `<b>${name}</b> uchun yangi nom yozing.`,
  badPrice:
    "Bitta narx kerak, so'mda, 1 000 dan boshlab. Masalan <code>189 000</code> yoki <code>189 ming</code>.",
  badName: "Nom 120 ta belgidan oshmasin.",
  priceExample: "189 000",

  findHint:
    "Topish uchun buyruqdan keyin so'z yozing: <code>/products ko'ylak</code>",
  newest: "<b>Oxirgi qo'shilgan mahsulotlar</b>",
  found: (count) => `<b>Topildi: ${count} ta</b>. Qaysi biri?`,
  noneFound: (word) => `“${word}” bo'yicha hech narsa topilmadi.`,
  noProducts: "Hali mahsulot yo'q. Qo'shish uchun rasmini yuboring.",
  hidden: "🙈 Mijozlarga ko'rinmaydi",
  inStock: "Bor",
  left: (count) => `${count} ta qoldi`,
  soldOut: "Tugagan",
  saleOn: (price) => `Hozir chegirmada, odatda ${price}`,
  soldOutButton: "Tugadi",
  backButton: "Yana bor",
  hideButton: "Yashirish",
  showButton: "Ko'rsatish",
  soldOutQuestion:
    "<b>Tugadi deb belgilansinmi?</b> Yuqoridagi sonlar nolga tushadi.",
  soldOutYes: "Ha, tugadi",
  no: "Yo'q",
  saveButton: "Saqlash",
  keepButton: "Eski narx qolsin",
  confirmPrice: (from, to) => `Narx ${from} edi, <b>${to}</b> bo'lsinmi?`,
  priceKept: "Narx o'zgarmadi.",
  saved: "Saqlandi.",
  expired: "Bu savol eskirgan. Boshidan boshlang.",
  endSaleFirst:
    "Bu mahsulot hozir chegirmada. Avval Osonflow'da chegirmani tugating, keyin narxini o'zgartiring.",
  askStock: (name) => `<b>${name}</b> nechta bor? Sonini yozing.`,
  askStockEach: (name, sizes) =>
    `<b>${name}</b>: bularning har biridan nechtadan bor? ${sizes}\nHar biri uchun bitta son yozing.`,
  dontCountButton: "Sanamasdan, shunchaki bor",
  badStock: "1 dan 1 000 000 gacha butun son yozing.",
  openButton: "Osonflow'da ochish",

  help: (canManage, isSeveral) =>
    [
      "<b>Bu yerda nimalar qila olasiz</b>",
      ...(canManage
        ? [
            "/orders — hali yuborilmagan buyurtmalar, har birida tugmalari bilan",
            "Rasm yuboring — nomi va narxini o'qib, mahsulotni qo'shaman",
            "/products <i>so'z</i> — narxini o'zgartirish, tugadi deb belgilash, yashirish",
          ]
        : []),
      "/today — bugungi buyurtmalar va kim kutayotgani",
      ...(isSeveral ? ["/shop — boshqa do'konga o'tish"] : []),
      "",
      "Mijozga javob berish uchun uning bildirishnomasiga javob yozing.",
      "/stop bildirishnomalarni to'xtatadi, /resume qayta yoqadi.",
    ].join("\n"),
  menu: {
    orders: "Yuborilmagan buyurtmalar",
    products: "Mahsulotni topish va o'zgartirish",
    today: "Bugungi buyurtmalar",
    shop: "Do'konni almashtirish",
    help: "Bu bot nimalar qila oladi",
  },
  linkedMore:
    "Do'konni ham shu yerdan boshqarishingiz mumkin. Ko'rish uchun /help yuboring.",
}

const RU: OwnerCopy = {
  money: (amount) => `${amount} сум`,
  order: (number) => `🛍 <b>Заказ №${number}</b>`,
  state: {
    new: "Ещё не отправлен",
    sent: "🚚 В пути",
    delivered: "✅ Доставлен",
    cancelled: "✖️ Отменён",
  },
  cancelledByCustomer: "✖️ Клиент отменил",
  sentButton: "🚚 В пути",
  deliveredButton: "✅ Доставлен",
  cancelButton: "Отменить заказ",
  cancelQuestion: "<b>Отменить этот заказ?</b>",
  cancelYes: "Да, отменить",
  cancelNo: "Нет, оставить",
  undoButton: "↩️ Вернуть",
  already: (state) => `Уже сделано: ${state}`,
  undone: "Возвращено.",
  undoTooLate: "Здесь вернуть уже нельзя. Измените в Osonflow.",
  undoFailed:
    "Не удалось вернуть: товар из заказа закончился или промокод уже использован.",
  nothingToSend: "Отправлять нечего. Все заказы в пути или доставлены.",
  toSend: (count, isMore) =>
    `<b>Ещё не отправлено: ${count}${isMore ? "+" : ""}</b>`,
  moreButton: "Показать ещё",
  noMore: "Больше нет.",

  notFound: "Этого уже нет в вашем магазине.",
  notAllowed:
    "Вам приходят уведомления, но менять заказы и товары нельзя. Администратор магазина может разрешить это в Osonflow → Уведомления в Telegram.",
  removed:
    "Вы больше не в команде этого магазина, поэтому уведомления отключены.",
  unsure: "Не удалось проверить ваш доступ. Попробуйте через минуту.",
  slowDown: "Слишком быстро. Подождите несколько секунд.",
  failed: "Не получилось. Попробуйте ещё раз.",
  chooseShop: "Какой магазин?",
  shopChosen: (name) =>
    `Теперь вы работаете в магазине <b>${name}</b>. Чтобы сменить, отправьте /shop.`,
  oneShop: "Вы подключены только к одному магазину.",
  shopNumber: (number) => `Магазин ${number}`,

  tooManyPhotos: (count) =>
    `Прочитаны первые ${count} фото. Остальные пришлите отдельно.`,
  nothingOnPhoto:
    "Не понимаю, что на фото. Пришлите фото почётче или напишите под ним название и цену.",
  photoLimit:
    "Сегодня прочитано 100 фото, больше за день нельзя. Продолжите завтра или добавьте товар в Osonflow.",
  photoFailed: "Не удалось открыть фото. Пришлите ещё раз.",
  sendAsPhoto: "Пришлите как фото, а не как файл, и я прочитаю.",
  sizes: (sizes) => `Размеры: ${sizes}`,
  priceReadFrom: (words) => `написано «${words}»`,
  noPrice: "Цены пока нет",
  notOnSale: "Ещё не в продаже. Проверьте и нажмите «Выставить на продажу».",
  needsPrice: "Ещё не в продаже: нужна цена.",
  onSale: "✅ В продаже",
  dropped: "Убрано. Ничего не добавлено.",
  addButton: "Выставить на продажу",
  setPriceButton: "Написать цену",
  priceButton: "Изменить цену",
  nameButton: "Изменить название",
  dropButton: "Не нужно",
  changeButton: "Изменить",
  nameTaken: "Товар с таким названием уже есть. Сначала измените название.",
  tooManyProducts: "Список товаров заполнен (500).",
  askPrice: (name) =>
    `Сколько стоит <b>${name}</b>? Напишите цену в сумах, например <code>189 000</code> или <code>189 тыс</code>.`,
  askName: (name) => `Напишите новое название для <b>${name}</b>.`,
  badPrice:
    "Нужна одна цена в сумах, от 1 000. Например <code>189 000</code> или <code>189 тыс</code>.",
  badName: "Название должно быть не длиннее 120 символов.",
  priceExample: "189 000",

  findHint:
    "Чтобы найти товар, напишите слово после команды: <code>/products рубашка</code>",
  newest: "<b>Последние добавленные товары</b>",
  found: (count) => `<b>Найдено: ${count}</b>. Какой из них?`,
  noneFound: (word) => `По слову «${word}» ничего не найдено.`,
  noProducts: "Товаров пока нет. Чтобы добавить, пришлите фото.",
  hidden: "🙈 Скрыт от клиентов",
  inStock: "Есть",
  left: (count) => `осталось ${count}`,
  soldOut: "Закончился",
  saleOn: (price) => `Сейчас со скидкой, обычно ${price}`,
  soldOutButton: "Закончился",
  backButton: "Снова есть",
  hideButton: "Скрыть",
  showButton: "Показать",
  soldOutQuestion:
    "<b>Отметить, что закончился?</b> Остатки выше станут нулевыми.",
  soldOutYes: "Да, закончился",
  no: "Нет",
  saveButton: "Сохранить",
  keepButton: "Оставить старую цену",
  confirmPrice: (from, to) => `Была цена ${from}, сделать <b>${to}</b>?`,
  priceKept: "Цена осталась прежней.",
  saved: "Сохранено.",
  expired: "Этот вопрос устарел. Начните сначала.",
  endSaleFirst:
    "Этот товар сейчас со скидкой. Сначала завершите скидку в Osonflow, потом меняйте цену.",
  askStock: (name) => `Сколько у вас <b>${name}</b>? Напишите число.`,
  askStockEach: (name, sizes) =>
    `<b>${name}</b>: сколько у вас каждого из них? ${sizes}\nНапишите одно число для каждого.`,
  dontCountButton: "Не считать, просто есть",
  badStock: "Напишите целое число от 1 до 1 000 000.",
  openButton: "Открыть в Osonflow",

  help: (canManage, isSeveral) =>
    [
      "<b>Что здесь можно делать</b>",
      ...(canManage
        ? [
            "/orders — заказы, которые ещё не отправлены, с кнопками",
            "Пришлите фото — прочитаю название и цену и добавлю товар",
            "/products <i>слово</i> — изменить цену, отметить, что закончился, скрыть",
          ]
        : []),
      "/today — заказы за сегодня и кто ждёт ответа",
      ...(isSeveral ? ["/shop — перейти в другой магазин"] : []),
      "",
      "Чтобы ответить клиенту, ответьте на его уведомление.",
      "/stop приостановит уведомления, /resume включит снова.",
    ].join("\n"),
  menu: {
    orders: "Неотправленные заказы",
    products: "Найти и изменить товар",
    today: "Заказы за сегодня",
    shop: "Сменить магазин",
    help: "Что умеет этот бот",
  },
  linkedMore:
    "Отсюда можно и управлять магазином. Отправьте /help, чтобы узнать как.",
}

const COPY: Record<TeamLanguage, OwnerCopy> = { en: EN, uz: UZ, ru: RU }

export const ownerCopy = (language: TeamLanguage) => COPY[language]
