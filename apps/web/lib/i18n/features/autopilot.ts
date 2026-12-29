/** Exact dashboard phrases. A key may exist only once across all dictionaries. */
export const translations: Record<string, { uz: string; ru: string }> = {
  Autopilot: { uz: "Avtopilot", ru: "Автопилот" },
  "Sell more": { uz: "Ko'proq soting", ru: "Продавайте больше" },
  "Writes to customers first when a sale was about to be lost. Everything is off until you switch it on.":
    {
      uz: "Savdo boy berilay deganda mijozga birinchi bo'lib yozadi. Siz yoqmaguningizcha hammasi o'chiq turadi.",
      ru: "Пишет клиенту первым, когда продажа вот-вот сорвётся. Пока вы не включите, всё выключено.",
    },
  "Writes to customers first when a sale was about to be lost.": {
    uz: "Savdo boy berilay deganda mijozga birinchi bo'lib yozadi.",
    ru: "Пишет клиенту первым, когда продажа вот-вот сорвётся.",
  },
  "Autopilot starts working once your assistant sells in the chat.": {
    uz: "Avtopilot yordamchingiz chatda sotishni boshlagach ishlaydi.",
    ru: "Автопилот заработает, когда ассистент начнёт продавать в чате.",
  },
  "Some orders only need a reminder": {
    uz: "Ba'zi buyurtmalarga bitta eslatma kifoya",
    ru: "Иногда заказу нужно только напоминание",
  },
  "A customer asks, sees the total and gets distracted. Autopilot writes to them once, with their order in the message. They only have to say yes.":
    {
      uz: "Mijoz so'raydi, jami summani ko'radi va chalg'ib ketadi. Avtopilot unga bir marta yozadi, xabarda buyurtmasi ham bo'ladi. Mijozga “ha” deyish qoladi.",
      ru: "Клиент спросил, увидел сумму и отвлёкся. Автопилот напишет ему один раз и покажет его заказ. Останется ответить «да».",
    },
  "An example with your product": {
    uz: "Sizning mahsulotingiz bilan misol",
    ru: "Пример с вашим товаром",
  },
  "Set up reminders": { uz: "Eslatmani sozlash", ru: "Настроить напоминания" },
  "When to write": { uz: "Qachon yozadi", ru: "Когда писать" },
  "Nobody gets more than one of these messages in 3 days.": {
    uz: "Bir mijozga 3 kunda bittadan ortiq bunday xabar bormaydi.",
    ru: "Один клиент получает не больше одного такого сообщения за 3 дня.",
  },

  "Unfinished orders": {
    uz: "Tugallanmagan buyurtmalar",
    ru: "Незавершённые заказы",
  },
  "Back in stock": { uz: "Yana sotuvda", ru: "Снова в продаже" },
  "Quiet customers": { uz: "Jim qolgan mijozlar", ru: "Притихшие клиенты" },
  "Unfinished order": {
    uz: "Tugallanmagan buyurtma",
    ru: "Незавершённый заказ",
  },
  "Quiet customer": { uz: "Jim qolgan mijoz", ru: "Притихший клиент" },
  "Reminds customers who saw the total and never said yes.": {
    uz: "Jami summani ko'rib, “ha” demagan mijozlarga eslatadi.",
    ru: "Напоминает тем, кто увидел сумму и не ответил «да».",
  },
  "Tells customers when something they asked for is back.": {
    uz: "Mijoz so'ragan mahsulot yana kelganda xabar beradi.",
    ru: "Сообщает, когда товар, о котором спрашивали, снова появился.",
  },
  "Writes to people who bought before and went silent.": {
    uz: "Avval xarid qilib, keyin jim qolganlarga yozadi.",
    ru: "Пишет тем, кто покупал раньше и пропал.",
  },
  "Needs Telegram, which isn't connected yet": {
    uz: "Telegram kerak, u hali ulanmagan",
    ru: "Нужен Telegram, он пока не подключён",
  },
  "1 hour later": { uz: "1 soatdan keyin", ru: "Через 1 час" },
  "1 customer is waiting": {
    uz: "1 ta mijoz kutmoqda",
    ru: "Ждёт 1 клиент",
  },

  "A customer saw the total and went quiet. They get one reminder with their order in it.":
    {
      uz: "Mijoz jami summani ko'rib, jim qoldi. Unga buyurtmasi yozilgan bitta eslatma boradi.",
      ru: "Клиент увидел сумму и замолчал. Он получит одно напоминание со своим заказом.",
    },
  "Your assistant offers to write when something sold out is back, and notes the customers who say yes.":
    {
      uz: "Tugagan mahsulot kelganda yozishni yordamchingiz o'zi taklif qiladi va rozi bo'lgan mijozlarni yozib qo'yadi.",
      ru: "Ассистент сам предложит написать, когда товар появится, и запомнит тех, кто согласился.",
    },
  "Someone who bought from you and has been silent since gets one friendly message.":
    {
      uz: "Sizdan xarid qilib, keyin yozmay qo'ygan mijozga bitta samimiy xabar boradi.",
      ru: "Тот, кто покупал у вас и с тех пор молчит, получит одно дружеское сообщение.",
    },
  "Prices and stock are checked again first, so the total is always right.": {
    uz: "Yozishdan oldin narx va qoldiq qayta tekshiriladi, jami summa doim to'g'ri bo'ladi.",
    ru: "Перед отправкой цены и остатки проверяются заново, поэтому сумма всегда верная.",
  },
  "Nothing is sent if they said no, already ordered, or your team took over the chat.":
    {
      uz: "Mijoz rad etgan, buyurtma bergan yoki suhbatni jamoangiz olgan bo'lsa, hech narsa yuborilmaydi.",
      ru: "Ничего не отправим, если клиент отказался, уже заказал или диалог взяла ваша команда.",
    },
  "Messages go out between 9:00 and 21:00.": {
    uz: "Xabarlar 9:00 dan 21:00 gacha yuboriladi.",
    ru: "Сообщения уходят с 9:00 до 21:00.",
  },
  "It starts when you raise the stock in Products. Whoever asked first is told first, and only as many people as there are pieces.":
    {
      uz: "Mahsulotlar bo'limida qoldiqni oshirsangiz, ishga tushadi. Kim oldin so'ragan bo'lsa, o'shanga oldin yozadi va nechta dona bo'lsa, shuncha odamga xabar beradi.",
      ru: "Срабатывает, когда вы увеличите остаток в разделе «Товары». Первым узнаёт тот, кто раньше спросил, и ровно столько людей, сколько штук.",
    },
  "Instagram and WhatsApp only allow this within 24 hours of the customer's last message. Telegram has no such limit.":
    {
      uz: "Instagram va WhatsApp bunga mijozning oxirgi xabaridan keyin faqat 24 soat ruxsat beradi. Telegramda bunday cheklov yo'q.",
      ru: "Instagram и WhatsApp разрешают это только 24 часа после последнего сообщения клиента. В Telegram такого ограничения нет.",
    },
  "On your website they see it when they open the chat again.": {
    uz: "Saytingizda mijoz xabarni chatni qayta ochganda ko'radi.",
    ru: "На сайте клиент увидит сообщение, когда снова откроет чат.",
  },
  "Only Telegram allows writing to someone after this long.": {
    uz: "Shuncha vaqtdan keyin yozishga faqat Telegram ruxsat beradi.",
    ru: "Написать спустя столько времени разрешает только Telegram.",
  },
  "On your website the message waits in their chat. The same browser opens it for 90 days after their last visit.": {
    uz: "Saytingizda xabar ularning suhbatida kutib turadi. O'sha brauzer uni oxirgi tashrifdan keyin 90 kun davomida ochadi.",
    ru: "На сайте сообщение ждёт в их чате. Тот же браузер открывает его ещё 90 дней после последнего визита.",
  },
  "They get it once. If they stay silent, we don't write again.": {
    uz: "Xabar bir marta boradi. Mijoz javob bermasa, qayta yozmaymiz.",
    ru: "Сообщение приходит один раз. Если клиент молчит, больше не пишем.",
  },
  "Messages go out in the morning, up to 50 a day.": {
    uz: "Xabarlar ertalab yuboriladi, kuniga ko'pi bilan 50 ta.",
    ru: "Сообщения уходят утром, не больше 50 в день.",
  },
  "Connect your Telegram bot first. No other channel lets a shop write after this long.":
    {
      uz: "Avval Telegram botingizni ulang. Shuncha vaqtdan keyin yozishga boshqa kanallar ruxsat bermaydi.",
      ru: "Сначала подключите Telegram-бота. Другие каналы не дают магазину писать спустя столько времени.",
    },

  "When to remind": { uz: "Qachon eslatamiz", ru: "Когда напомнить" },
  "Want to add a discount?": {
    uz: "Chegirma qo'shmoqchimisiz?",
    ru: "Хотите добавить скидку?",
  },
  "Create a promo code": { uz: "Promokod yarating", ru: "Создайте промокод" },
  "Without a code": { uz: "Promokodsiz", ru: "Без промокода" },
  "We add a line about it under your message, only for customers who can use it.":
    {
      uz: "Xabaringiz ostiga promokod haqida bir qator qo'shamiz, faqat uni ishlata oladigan mijozlarga.",
      ru: "Под вашим текстом добавим строку о промокоде, только тем, кто может им воспользоваться.",
    },
  "Add their order": { uz: "Buyurtmani qo'shish", ru: "Вставить заказ" },
  "Add the total": { uz: "Jami summani qo'shish", ru: "Вставить сумму" },
  "Add the product": { uz: "Mahsulotni qo'shish", ru: "Вставить товар" },
  "Add the price": { uz: "Narxni qo'shish", ru: "Вставить цену" },
  "What the customer gets": {
    uz: "Mijozga boradigan xabar",
    ru: "Что получит клиент",
  },
  "Save and leave it off": {
    uz: "Saqlash, lekin yoqmaslik",
    ru: "Сохранить, но не включать",
  },
  "It's on": { uz: "Yoqildi", ru: "Включено" },
  "Look at the message first, then switch it on.": {
    uz: "Avval xabarni ko'rib chiqing, keyin yoqing.",
    ru: "Сначала посмотрите сообщение, потом включайте.",
  },
  "This code no longer works. Choose another one.": {
    uz: "Bu promokod endi ishlamaydi. Boshqasini tanlang.",
    ru: "Этот промокод больше не работает. Выберите другой.",
  },

  "1 order placed after we wrote, in the last 30 days": {
    uz: "Oxirgi 30 kunda xabarimizdan keyin 1 ta buyurtma berildi",
    ru: "1 заказ после нашего сообщения за последние 30 дней",
  },
  "The latest one": { uz: "Eng so'nggisi", ru: "Последний из них" },
  "These customers saw their total in the last 3 days and haven't said yes.": {
    uz: "Bu mijozlar oxirgi 3 kunda jami summani ko'rgan, lekin hali “ha” demagan.",
    ru: "Эти клиенты за последние 3 дня увидели сумму, но пока не ответили «да».",
  },
  "No name given": { uz: "Ismini aytmagan", ru: "Имя не указано" },
  "What we wrote": { uz: "Yuborilgan xabarlar", ru: "Что мы написали" },
  "Not sent": { uz: "Yuborilmadi", ru: "Не отправлено" },
  "Show more": { uz: "Yana ko'rsatish", ru: "Показать ещё" },
}

/** Phrases with a value baked in; see the placeholders in dashboard-patterns.ts. */
export const patterns: [pattern: string, uz: string, ru: string][] = [
  ["{n} hours later", "{0} soatdan keyin", "Через {0} {0:час|часа|часов}"],
  [
    "After {n} days of silence",
    "{0} kun jim qolgandan keyin",
    "После {0} {0:дня|дней|дней} тишины",
  ],
  ["With code {x}", "{0} promokodi bilan", "С промокодом {0}"],
  [
    "{n} customers are waiting",
    "{0} ta mijoz kutmoqda",
    "{0:Ждёт|Ждут|Ждут} {0} {0:клиент|клиента|клиентов}",
  ],
  ["Reminder at {x}", "Eslatma soat {0} da", "Напомним в {0}"],
  [
    "Reminder tomorrow at {x}",
    "Eslatma ertaga soat {0} da",
    "Напомним завтра в {0}",
  ],
  [
    "Keep “{x}” in the message, so the customer knows what it is about.",
    "Xabarda “{0}” qolsin, shunda mijoz gap nima haqida ekanini biladi.",
    "Оставьте «{0}» в сообщении, чтобы клиент понял, о чём речь.",
  ],
  [
    "This code works on orders from {x}, so this example goes without it.",
    "Bu promokod {0}dan boshlab ishlaydi, shuning uchun misolda u yo'q.",
    "Этот промокод действует на заказы от {0}, поэтому в примере его нет.",
  ],
  [
    "{n} orders placed after we wrote, in the last 30 days",
    "Oxirgi 30 kunda xabarimizdan keyin {0} ta buyurtma berildi",
    "{0} {0:заказ|заказа|заказов} после нашего сообщения за последние 30 дней",
  ],
  ["order №{n} for {x}", "№{0} buyurtma, {1}", "заказ №{0} на {1}"],
  [
    "1 order left unfinished, {x}",
    "1 ta buyurtma tugallanmay qoldi, {0}",
    "1 заказ не завершён, {0}",
  ],
  [
    "{n} orders left unfinished, {x}",
    "{0} ta buyurtma tugallanmay qoldi, {1}",
    "{0} {0:заказ не завершён|заказа не завершены|заказов не завершены}, {1}",
  ],
  ["Ordered for {x}", "{0}lik buyurtma berdi", "Заказ на {0}"],
]
