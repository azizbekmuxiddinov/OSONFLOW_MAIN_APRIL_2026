/** Exact dashboard phrases. A key may exist only once across all dictionaries. */
export const translations: Record<string, { uz: string; ru: string }> = {
  "Shop in Telegram": { uz: "Telegramdagi do'kon", ru: "Магазин в Telegram" },
  "Orders from your chats and your shop page. Customers pay in cash when it arrives.":
    {
      uz: "Suhbatlar va do'kon sahifangizdan kelgan buyurtmalar. Mijozlar yetkazilganda naqd to'laydi.",
      ru: "Заказы из диалогов и со страницы магазина. Клиенты платят наличными при получении.",
    },
  "Anyone with the link sees the products you have on sale.": {
    uz: "Havolani ochgan har bir kishi sotuvdagi mahsulotlaringizni ko'radi.",
    ru: "Каждый, у кого есть ссылка, видит товары, которые вы продаёте.",
  },
  "Take orders on the page": {
    uz: "Sahifada buyurtma qabul qilish",
    ru: "Принимать заказы на странице",
  },
  "Switch on selling first, then customers can order here too.": {
    uz: "Avval sotuvni yoqing, shunda mijozlar bu yerda ham buyurtma bera oladi.",
    ru: "Сначала включите продажи, тогда клиенты смогут заказывать и здесь.",
  },
  "Customers fill a cart and order without writing to you. Orders arrive as usual.":
    {
      uz: "Mijozlar savatni to'ldirib, sizga yozmasdan buyurtma beradi. Buyurtmalar odatdagidek keladi.",
      ru: "Клиенты собирают корзину и заказывают без переписки. Заказы приходят как обычно.",
    },
  "Customers only look here and order in chat.": {
    uz: "Mijozlar bu yerda faqat ko'radi, buyurtmani suhbatda beradi.",
    ru: "Здесь клиенты только смотрят, а заказывают в диалоге.",
  },
  "Open your shop inside Telegram": {
    uz: "Do'koningizni Telegram ichida ochish",
    ru: "Открывать магазин прямо в Telegram",
  },
  "Your Telegram bot is not connected yet.": {
    uz: "Telegram botingiz hali ulanmagan.",
    ru: "Ваш бот в Telegram ещё не подключён.",
  },
  "Connect the bot": { uz: "Botni ulash", ru: "Подключить бота" },
  "Your bot now has a shop button next to the message box.": {
    uz: "Botingizda xabar yozish joyi yonida do'kon tugmasi bor.",
    ru: "В вашем боте рядом с полем сообщения есть кнопка магазина.",
  },
  "Your bot gets a shop button. Customers choose and order without leaving Telegram.":
    {
      uz: "Botingizda do'kon tugmasi paydo bo'ladi. Mijozlar Telegramdan chiqmasdan tanlab, buyurtma beradi.",
      ru: "В боте появится кнопка магазина. Клиенты выбирают и заказывают, не выходя из Telegram.",
    },
  "Get a link that opens the shop at once": {
    uz: "Do'konni darhol ochadigan havola olish",
    ru: "Получить ссылку, которая сразу открывает магазин",
  },
  "Open @BotFather in Telegram, send /mybots and choose your bot.": {
    uz: "Telegramda @BotFather'ni oching, /mybots deb yozing va botingizni tanlang.",
    ru: "Откройте @BotFather в Telegram, отправьте /mybots и выберите своего бота.",
  },
  "Press Bot Settings, then Configure Mini App, then Enable.": {
    uz: "Bot Settings, keyin Configure Mini App, keyin Enable tugmasini bosing.",
    ru: "Нажмите Bot Settings, затем Configure Mini App, затем Enable.",
  },
  "Send this address when it asks for one.": {
    uz: "Manzil so'raganda shuni yuboring.",
    ru: "Когда он попросит адрес, отправьте этот.",
  },
  "Done, check it": { uz: "Tayyor, tekshirish", ru: "Готово, проверить" },
  "Connect your Telegram bot first.": {
    uz: "Avval Telegram botingizni ulang.",
    ru: "Сначала подключите бота в Telegram.",
  },
  "Open your shop page first.": {
    uz: "Avval do'kon sahifangizni oching.",
    ru: "Сначала откройте страницу магазина.",
  },
  "Telegram didn't accept the shop button. Try again in a minute, or connect the bot again.":
    {
      uz: "Telegram do'kon tugmasini qabul qilmadi. Bir daqiqadan keyin urinib ko'ring yoki botni qayta ulang.",
      ru: "Telegram не принял кнопку магазина. Попробуйте через минуту или подключите бота заново.",
    },
  "Telegram didn't take the button away. Try again in a minute.": {
    uz: "Telegram tugmani olib tashlamadi. Bir daqiqadan keyin urinib ko'ring.",
    ru: "Telegram не убрал кнопку. Попробуйте через минуту.",
  },
  "Telegram could not be reached. Try again in a minute.": {
    uz: "Telegram bilan bog'lanib bo'lmadi. Bir daqiqadan keyin urinib ko'ring.",
    ru: "Не удалось связаться с Telegram. Попробуйте через минуту.",
  },
}

/** Phrases with a value baked in; see the placeholders in dashboard-patterns.ts. */
export const patterns: [pattern: string, uz: string, ru: string][] = [
  [
    "Telegram doesn't show it yet for @{x}.",
    "Telegram hali @{0} uchun buni ko'rsatmayapti.",
    "Telegram пока не показывает это для @{0}.",
  ],
]
