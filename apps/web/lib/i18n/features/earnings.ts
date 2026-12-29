/** Exact dashboard phrases. A key may exist only once across all dictionaries. */
export const translations: Record<string, { uz: string; ru: string }> = {
  Earnings: { uz: "Daromad", ru: "Доход" },

  // Telegram alerts
  "Evening summary": { uz: "Kechki hisobot", ru: "Итоги дня" },
  "Every day at 20:00: today's orders, who is waiting for you, tomorrow's bookings and one thing worth doing. Nothing on a quiet day.":
    {
      uz: "Har kuni soat 20:00 da: bugungi buyurtmalar, sizni kutayotgan mijozlar, ertangi yozilishlar va bitta foydali maslahat. Yangilik bo'lmagan kuni hech narsa kelmaydi.",
      ru: "Каждый день в 20:00: заказы за день, кто вас ждёт, записи на завтра и один полезный совет. Если новостей нет, сообщения не будет.",
    },
  "What an alert looks like": {
    uz: "Bildirishnoma qanday ko'rinadi",
    ru: "Как выглядит уведомление",
  },
  "Reply to it and the customer gets your answer.": {
    uz: "Unga javob yozsangiz, mijoz javobingizni oladi.",
    ru: "Ответьте на него, и клиент получит ваш ответ.",
  },

  // The page
  "Share this month": {
    uz: "Shu oyni ulashish",
    ru: "Поделиться итогами месяца",
  },
  "Orders your customers placed through Osonflow, and what they came to.": {
    uz: "Mijozlaringiz Osonflow orqali bergan buyurtmalar va ularning summasi.",
    ru: "Заказы, которые клиенты сделали через Osonflow, и их сумма.",
  },
  Period: { uz: "Davr", ru: "Период" },
  "Counting the orders you already have. The page fills in by itself.": {
    uz: "Avvalgi buyurtmalaringiz hisoblanmoqda. Sahifa o'zi to'ladi.",
    ru: "Считаем заказы, которые у вас уже есть. Страница заполнится сама.",
  },
  "No orders yet today": {
    uz: "Bugun hali buyurtma yo'q",
    ru: "Сегодня заказов ещё нет",
  },
  "1 order today": { uz: "Bugun 1 ta buyurtma", ru: "1 заказ сегодня" },
  "See what your assistant brings in": {
    uz: "Yordamchingiz qancha savdo keltirayotganini ko'ring",
    ru: "Смотрите, сколько приносит ваш ассистент",
  },
  "When a customer orders through Osonflow, the so'm shows up here: how much, from where, and what people buy. For example:":
    {
      uz: "Mijoz Osonflow orqali buyurtma bersa, summasi shu yerda ko'rinadi: qancha, qayerdan va nima olishgani. Masalan:",
      ru: "Когда клиент заказывает через Osonflow, сумма появляется здесь: сколько, откуда и что покупают. Например:",
    },
  "Do you still have the winter jacket? I want one": {
    uz: "Qishki kurtka hali bormi? Bitta olmoqchiman",
    ru: "Зимняя куртка ещё есть? Хочу одну",
  },
  "Yes. With delivery it comes to 915 000 so'm. Shall I place the order?": {
    uz: "Ha, bor. Yetkazib berish bilan 915 000 so'm bo'ladi. Buyurtma beraymi?",
    ru: "Да, есть. С доставкой выходит 915 000 сум. Оформить заказ?",
  },
  "To start selling, add your products and switch on orders.": {
    uz: "Savdoni boshlash uchun mahsulotlaringizni qo'shing va buyurtmalarni yoqing.",
    ru: "Чтобы начать продавать, добавьте товары и включите заказы.",
  },
  "Day by day": { uz: "Kunma-kun", ru: "По дням" },
  "So'm per week. Use the arrow keys to read each week.": {
    uz: "Haftalik summa. Har bir haftani o'qish uchun strelka tugmalaridan foydalaning.",
    ru: "Сумма по неделям. Стрелками можно пройти по каждой неделе.",
  },
  "So'm per day. Use the arrow keys to read each day.": {
    uz: "Kunlik summa. Har bir kunni o'qish uchun strelka tugmalaridan foydalaning.",
    ru: "Сумма по дням. Стрелками можно пройти по каждому дню.",
  },
  "How is this counted?": {
    uz: "Bu qanday hisoblanadi?",
    ru: "Как это считается?",
  },
  "Only orders customers placed through Osonflow count: in a chat, by voice call, in a workflow, on your shop page or in your shop inside Telegram. Sales you made yourself are not here.":
    {
      uz: "Faqat mijozlar Osonflow orqali bergan buyurtmalar hisoblanadi: chatda, ovozli qo'ng'iroqda, workflow'da, do'kon sahifangizda yoki Telegram ichidagi do'koningizda. O'zingiz qilgan savdo bu yerda yo'q.",
      ru: "Считаются только заказы через Osonflow: в чате, по голосовому звонку, в workflow, на странице магазина или в магазине внутри Telegram. Ваших собственных продаж здесь нет.",
    },
  "The sum is what the customer pays, with delivery and after any discount. For single products it is price times amount, without delivery and discounts.":
    {
      uz: "Summa — mijoz to'laydigan pul: yetkazib berish bilan, chegirma ayirilgan. Alohida mahsulotlarda esa narx soniga ko'paytirilgan, yetkazib berish va chegirmalarsiz.",
      ru: "Сумма — это то, что платит клиент: с доставкой и за вычетом скидки. По отдельным товарам — цена на количество, без доставки и скидок.",
    },
  "An order belongs to the day it was placed, Tashkent time. A cancelled order is taken out, and comes back if you restore it.":
    {
      uz: "Buyurtma berilgan kuniga yoziladi, Toshkent vaqti bilan. Bekor qilingan buyurtma hisobdan chiqadi, tiklasangiz, qaytadi.",
      ru: "Заказ относится к дню, когда его сделали, по ташкентскому времени. Отменённый заказ не считается, а если вернуть его, снова считается.",
    },
  "Customers pay in cash on delivery, so “Delivered” means paid. “On the way” is every order you have not marked as delivered yet.":
    {
      uz: "Mijozlar yetkazilganda naqd to'laydi, shuning uchun «yetkazildi» — pul olindi degani. «Yo'lda» — siz hali yetkazildi deb belgilamagan hamma buyurtma.",
      ru: "Клиенты платят наличными при получении, поэтому «доставлен» значит «оплачен». «В пути» — все заказы, которые вы ещё не отметили доставленными.",
    },
  "People who had bought before are recognised by their phone number.": {
    uz: "Avval ham xarid qilganlar telefon raqami orqali aniqlanadi.",
    ru: "Тех, кто уже покупал, узнаём по номеру телефона.",
  },
  "You are on the free plan, so Osonflow costs you nothing right now.": {
    uz: "Siz bepul tarifdasiz, shuning uchun Osonflow hozir sizga tekin.",
    ru: "Вы на бесплатном тарифе, поэтому Osonflow сейчас ничего вам не стоит.",
  },
  "1 dollar is": { uz: "1 dollar —", ru: "1 доллар —" },
  Compare: { uz: "Solishtirish", ru: "Сравнить" },
  "A whole month of Osonflow": {
    uz: "Osonflow'ning bir oyi",
    ru: "Целый месяц Osonflow",
  },
  "Three months of Osonflow": {
    uz: "Osonflow'ning uch oyi",
    ru: "Три месяца Osonflow",
  },
  "Change the dollar rate": {
    uz: "Dollar kursini o'zgartirish",
    ru: "Изменить курс доллара",
  },
  "Both bars are on the same scale. That is sales, not profit.": {
    uz: "Ikkala chiziq bir xil masshtabda. Bu savdo summasi, foyda emas.",
    ru: "Обе полосы в одном масштабе. Это продажи, а не прибыль.",
  },
  "Enter how many so'm one dollar costs, such as 12 500.": {
    uz: "Bir dollar necha so'mligini kiriting, masalan 12 500.",
    ru: "Введите, сколько сумов стоит один доллар, например 12 500.",
  },
  "In chats": { uz: "Chatlarda", ru: "В чатах" },
  "By voice call": { uz: "Ovozli qo'ng'iroqda", ru: "По голосовому звонку" },
  "In a workflow": { uz: "Workflow'da", ru: "В workflow" },
  "On your shop page": {
    uz: "Do'kon sahifangizda",
    ru: "На странице магазина",
  },
  "In your shop inside Telegram": {
    uz: "Telegram ichidagi do'koningizda",
    ru: "В магазине внутри Telegram",
  },
  "Where customers ordered": {
    uz: "Mijozlar qayerda buyurtma berdi",
    ru: "Где клиенты заказали",
  },
  "Customers ordered the most in chats": {
    uz: "Mijozlar eng ko'p chatlarda buyurtma berdi",
    ru: "Больше всего заказали в чатах",
  },
  "Customers ordered the most by voice call": {
    uz: "Mijozlar eng ko'p ovozli qo'ng'iroqda buyurtma berdi",
    ru: "Больше всего заказали по голосовым звонкам",
  },
  "Customers ordered the most in your workflow": {
    uz: "Mijozlar eng ko'p workflow'da buyurtma berdi",
    ru: "Больше всего заказали в workflow",
  },
  "Customers ordered the most on your shop page": {
    uz: "Mijozlar eng ko'p do'kon sahifangizda buyurtma berdi",
    ru: "Больше всего заказали на странице магазина",
  },
  "Customers ordered the most in your shop inside Telegram": {
    uz: "Mijozlar eng ko'p Telegram ichidagi do'koningizda buyurtma berdi",
    ru: "Больше всего заказали в магазине внутри Telegram",
  },
  "Reminder about an unfinished order": {
    uz: "Tugallanmagan buyurtma haqida eslatma",
    ru: "Напоминание о незаконченном заказе",
  },
  "News that a product is back": {
    uz: "Mahsulot yana kelgani haqida xabar",
    ru: "Сообщение, что товар снова в наличии",
  },
  "Message to a customer who went quiet": {
    uz: "Jim qolgan mijozga xabar",
    ru: "Сообщение клиенту, который давно не писал",
  },
  "Offer on your website": {
    uz: "Saytingizdagi taklif",
    ru: "Предложение на вашем сайте",
  },
  "Reply to an Instagram comment": {
    uz: "Instagram izohiga javob",
    ru: "Ответ на комментарий в Instagram",
  },
  "Your broadcast": { uz: "Ommaviy xabaringiz", ru: "Ваша рассылка" },
  "1 order followed something Osonflow sent": {
    uz: "Osonflow xabaridan keyin 1 ta buyurtma keldi",
    ru: "После сообщений Osonflow пришёл 1 заказ",
  },
  "These customers got a message or an offer from Osonflow shortly before they ordered. Some of them might have ordered anyway.":
    {
      uz: "Bu mijozlar buyurtmadan sal oldin Osonflow'dan xabar yoki taklif olgan. Ba'zilari baribir buyurtma bergan bo'lishi mumkin.",
      ru: "Незадолго до заказа эти клиенты получили от Osonflow сообщение или предложение. Кто-то из них мог заказать и так.",
    },
  "Counted by your opening hours in Bookings.": {
    uz: "«Yozilishlar»dagi ish vaqtingiz bo'yicha hisoblandi.",
    ru: "Посчитано по часам работы из раздела «Записи».",
  },
  "See your hours": { uz: "Ish vaqtini ko'rish", ru: "Посмотреть часы работы" },
  "Counted from 20:00 to 09:00, because your opening hours are not set.": {
    uz: "Ish vaqtingiz kiritilmagani uchun 20:00 dan 09:00 gacha hisoblandi.",
    ru: "Посчитано с 20:00 до 09:00, потому что часы работы не указаны.",
  },
  "Orders by hour of the day": {
    uz: "Kun soatlari bo'yicha buyurtmalar",
    ru: "Заказы по часам",
  },
  "While you were closed": {
    uz: "Siz yopiq paytda",
    ru: "Пока вы были закрыты",
  },
  "While you were open": { uz: "Siz ishlayotganda", ru: "Пока вы работали" },
  "What sells best": {
    uz: "Eng ko'p sotilayotganlar",
    ru: "Что продаётся лучше всего",
  },
  "Sold out now": { uz: "Hozir tugagan", ru: "Сейчас закончился" },
  "Asked for, but sold out": {
    uz: "So'rashdi, lekin tugagan",
    ru: "Спрашивали, но закончилось",
  },
  "1 person asked": { uz: "1 kishi so'radi", ru: "Спросил 1 человек" },
  "Had bought before": {
    uz: "Avval ham xarid qilgan",
    ru: "Уже покупали раньше",
  },
  "Bought for the first time": {
    uz: "Birinchi marta xarid qilgan",
    ru: "Купили впервые",
  },
  "A picture for your Telegram group, channel or story.": {
    uz: "Telegram guruhingiz, kanalingiz yoki storis uchun rasm.",
    ru: "Картинка для вашей группы, канала или истории в Telegram.",
  },
  Month: { uz: "Oy", ru: "Месяц" },
  "This month": { uz: "Shu oy", ru: "Этот месяц" },
  "Last month": { uz: "O'tgan oy", ru: "Прошлый месяц" },
  "No orders this month yet. The picture appears after the first one.": {
    uz: "Bu oy hali buyurtma yo'q. Rasm birinchi buyurtmadan keyin paydo bo'ladi.",
    ru: "В этом месяце заказов ещё нет. Картинка появится после первого.",
  },
  "Your month in orders": {
    uz: "Oyingiz buyurtmalarda",
    ru: "Ваш месяц в заказах",
  },
  "Show the sum": { uz: "Summani ko'rsatish", ru: "Показать сумму" },
  "Off: only the number of orders is on the picture.": {
    uz: "O'chirilsa, rasmda faqat buyurtmalar soni bo'ladi.",
    ru: "Если выключить, на картинке будет только число заказов.",
  },
  "Couldn't share it. Download it instead.": {
    uz: "Ulashib bo'lmadi. Rasmni yuklab oling.",
    ru: "Не удалось поделиться. Скачайте картинку.",
  },
  "See earnings": { uz: "Daromadni ko'rish", ru: "Посмотреть доход" },
  "1 customer wrote to you this month. On Free only your team answers. On Pro your assistant answers by itself, day and night, and takes orders.":
    {
      uz: "Bu oy sizga 1 mijoz yozdi. Bepul tarifda faqat jamoangiz javob beradi. Pro'da yordamchingiz kechayu kunduz o'zi javob beradi va buyurtma oladi.",
      ru: "В этом месяце вам написал 1 клиент. На бесплатном тарифе отвечает только ваша команда. На Pro ассистент отвечает сам, днём и ночью, и принимает заказы.",
    },
}

/** Phrases with a value baked in; see the placeholders in dashboard-patterns.ts. */
export const patterns: [pattern: string, uz: string, ru: string][] = [
  [
    "{n} orders today",
    "Bugun {0} ta buyurtma",
    "{0} {0:заказ|заказа|заказов} сегодня",
  ],
  [
    "1 order in the last {n} days",
    "Oxirgi {0} kunda 1 ta buyurtma",
    "1 заказ за последние {0} дней",
  ],
  [
    "{n} orders in the last {n} days",
    "Oxirgi {1} kunda {0} ta buyurtma",
    "{0} {0:заказ|заказа|заказов} за последние {1} дней",
  ],
  [
    "No orders in the last {n} days",
    "Oxirgi {0} kunda buyurtma yo'q",
    "За последние {0} дней заказов нет",
  ],
  [
    "About the same as in the {n} days before.",
    "Undan oldingi {0} kun bilan deyarli bir xil.",
    "Почти столько же, сколько за предыдущие {0} дней.",
  ],
  [
    "{x} more than in the {n} days before.",
    "Undan oldingi {1} kundagidan {0} ko'p.",
    "На {0} больше, чем за предыдущие {1} дней.",
  ],
  [
    "{x} less than in the {n} days before.",
    "Undan oldingi {1} kundagidan {0} kam.",
    "На {0} меньше, чем за предыдущие {1} дней.",
  ],
  [
    "Osonflow costs {x} a month. Type what a dollar is worth to see it next to your orders.",
    "Osonflow oyiga {0} turadi. Dollar necha so'mligini yozing, buyurtmalaringiz bilan yonma-yon ko'rasiz.",
    "Osonflow стоит {0} в месяц. Введите курс доллара, чтобы увидеть это рядом с вашими заказами.",
  ],
  [
    "Osonflow costs {x} for three months. Type what a dollar is worth to see it next to your orders.",
    "Osonflow uch oyga {0} turadi. Dollar necha so'mligini yozing, buyurtmalaringiz bilan yonma-yon ko'rasiz.",
    "Osonflow стоит {0} за три месяца. Введите курс доллара, чтобы увидеть это рядом с вашими заказами.",
  ],
  [
    "Orders came to {n} times what Osonflow costs. That is sales, not profit.",
    "Buyurtmalar summasi Osonflow narxidan {0} baravar ko'p. Bu savdo, foyda emas.",
    "Сумма заказов больше стоимости Osonflow в {0} {0:раз|раза|раз}. Это продажи, а не прибыль.",
  ],
  [
    "{n} orders followed something Osonflow sent",
    "Osonflow xabarlaridan keyin {0} ta buyurtma keldi",
    "После сообщений Osonflow {0:пришёл|пришли|пришло} {0} {0:заказ|заказа|заказов}",
  ],
  [
    "1 order for {x} came while you were closed",
    "Siz yopiq paytda {0}lik 1 ta buyurtma keldi",
    "Пока вы были закрыты, пришёл 1 заказ на {0}",
  ],
  [
    "{n} orders for {x} came while you were closed",
    "Siz yopiq paytda {1}lik {0} ta buyurtma keldi",
    "Пока вы были закрыты, {0:пришёл|пришли|пришло} {0} {0:заказ|заказа|заказов} на {1}",
  ],
  [
    "{n} of {n} orders came from people who had bought from you before",
    "{1} ta buyurtmadan {0} tasini avval ham xarid qilganlar berdi",
    "{0} из {1} {1:заказа|заказов|заказов} сделали те, кто уже покупал у вас",
  ],
  ["{n} sold", "{0} ta sotildi", "Продано: {0}"],
  [
    "{n} people asked",
    "{0} kishi so'radi",
    "{0:Спросил|Спросили|Спросило} {0} {0:человек|человека|человек}",
  ],
  [
    "Osonflow took orders for {x} in the last 30 days",
    "Oxirgi 30 kunda Osonflow {0}lik buyurtma oldi",
    "За последние 30 дней Osonflow принял заказов на {0}",
  ],
  [
    "This month Osonflow took orders for {x}.",
    "Bu oy Osonflow {0}lik buyurtma oldi.",
    "В этом месяце Osonflow принял заказов на {0}.",
  ],
  [
    "{n} customers wrote to you this month. On Free only your team answers. On Pro your assistant answers by itself, day and night, and takes orders.",
    "Bu oy sizga {0} ta mijoz yozdi. Bepul tarifda faqat jamoangiz javob beradi. Pro'da yordamchingiz kechayu kunduz o'zi javob beradi va buyurtma oladi.",
    "В этом месяце вам {0:написал|написали|написали} {0} {0:клиент|клиента|клиентов}. На бесплатном тарифе отвечает только ваша команда. На Pro ассистент отвечает сам, днём и ночью, и принимает заказы.",
  ],
]
