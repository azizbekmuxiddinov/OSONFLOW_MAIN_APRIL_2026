/**
 * Three sample businesses for the landing page's live demo. Each ships in all
 * three page languages, because matching compares the words a visitor types.
 */
export type DemoLanguage = "en" | "uz" | "ru"
export type SampleKey = "shop" | "dental" | "food"
type Localized = Record<DemoLanguage, string>
type Sample = {
  name: string
  asks: string[]
  pages: { title: Localized; text: Localized; keys: Localized }[]
}

export const DEMO_SAMPLES: Record<SampleKey, Sample> = {
  shop: {
    name: "Libos Store",
    asks: [
      "Do you deliver on Sundays?",
      "Can I return a jacket after a week?",
      "Can I pay in installments?",
      "Do you sell gift cards?",
    ],
    pages: [
      {
        title: { en: "Delivery", uz: "Yetkazib berish", ru: "Доставка" },
        text: {
          en: "We deliver across Tashkent the next day for 25 000 soms, and for free on orders over 500 000 soms. Delivery to the regions takes 2 to 4 days. Couriers also work on Saturdays and Sundays.",
          uz: "Toshkent bo'ylab ertasi kuni 25 000 so'mga yetkazib beramiz, 500 000 so'mdan ortiq buyurtmalar uchun esa bepul. Viloyatlarga yetkazish 2–4 kun davom etadi. Kuryerlar shanba va yakshanba kunlari ham ishlaydi.",
          ru: "Доставляем по Ташкенту на следующий день за 25 000 сумов, а при заказе от 500 000 сумов бесплатно. Доставка в регионы занимает 2–4 дня. Курьеры работают и в субботу, и в воскресенье.",
        },
        keys: {
          en: "shipping courier weekend cost free",
          uz: "dostavka kuryer dam olish narxi bepul yetkazasizmi",
          ru: "курьер доставляете выходные стоимость бесплатно",
        },
      },
      {
        title: { en: "Returns", uz: "Qaytarish", ru: "Возврат" },
        text: {
          en: "You can return or exchange unworn items within 14 days if you have the receipt. The money goes back to your card within 3 to 5 working days.",
          uz: "Kiyilmagan mahsulotni chek bilan 14 kun ichida qaytarish yoki almashtirish mumkin. Pul kartangizga 3–5 ish kunida qaytariladi.",
          ru: "Неношеные вещи можно вернуть или обменять в течение 14 дней при наличии чека. Деньги возвращаются на карту за 3–5 рабочих дней.",
        },
        keys: {
          en: "refund return exchange swap money back week",
          uz: "qaytarsam almashtirish pul hafta",
          ru: "возврат вернуть обмен деньги неделю",
        },
      },
      {
        title: { en: "Sizes", uz: "O'lchamlar", ru: "Размеры" },
        text: {
          en: "Our sizes go from XS to 3XL. If you are between two sizes, we recommend the larger one. You can try clothes on in the store before paying.",
          uz: "O'lchamlarimiz XS dan 3XL gacha. Ikki o'lcham orasida bo'lsangiz, kattarog'ini tavsiya qilamiz. Do'konda to'lashdan oldin kiyib ko'rishingiz mumkin.",
          ru: "Размеры от XS до 3XL. Если вы между двумя размерами, советуем брать больший. В магазине можно примерить одежду до оплаты.",
        },
        keys: {
          en: "size fit bigger smaller try fitting",
          uz: "o'lcham razmer kattaroq kichikroq kiyib",
          ru: "размер больше меньше примерить примерка",
        },
      },
      {
        title: { en: "Payment", uz: "To'lov", ru: "Оплата" },
        text: {
          en: "You can pay with Click, Payme, Uzcard, Humo, or in cash to the courier. Installments with Uzum Nasiya are available for orders over 1 000 000 soms.",
          uz: "Click, Payme, Uzcard, Humo orqali yoki kuryerga naqd pul bilan to'lashingiz mumkin. 1 000 000 so'mdan ortiq buyurtmalar uchun Uzum Nasiya orqali muddatli to'lov bor.",
          ru: "Оплатить можно через Click, Payme, Uzcard, Humo или наличными курьеру. Для заказов от 1 000 000 сумов доступна рассрочка через Uzum Nasiya.",
        },
        keys: {
          en: "pay payment card cash installments credit monthly",
          uz: "to'lov to'lash karta naqd muddatli nasiya kredit",
          ru: "оплата оплатить карта наличные рассрочка кредит частями",
        },
      },
      {
        title: {
          en: "Store and hours",
          uz: "Do'kon va ish vaqti",
          ru: "Магазин и часы работы",
        },
        text: {
          en: "Our store is at 12 Amir Temur Street in Tashkent. It is open every day from 10:00 to 21:00.",
          uz: "Do'konimiz Toshkentda, Amir Temur ko'chasi 12-uyda. Har kuni 10:00 dan 21:00 gacha ishlaydi.",
          ru: "Наш магазин находится в Ташкенте, на улице Амира Темура, 12. Работаем каждый день с 10:00 до 21:00.",
        },
        keys: {
          en: "address location located store shop open hours time working",
          uz: "manzil qayerda joylashgan do'kon ish vaqti ochiq soat",
          ru: "адрес где находится магазин часы работы время открыт",
        },
      },
      {
        title: { en: "Your order", uz: "Buyurtmangiz", ru: "Ваш заказ" },
        text: {
          en: "After you order, we send an SMS with a link to track it. The courier calls 30 minutes before arriving.",
          uz: "Buyurtma bergach, uni kuzatish havolasi bilan SMS yuboramiz. Kuryer yetib kelishidan 30 daqiqa oldin qo'ng'iroq qiladi.",
          ru: "После заказа мы отправляем SMS со ссылкой для отслеживания. Курьер звонит за 30 минут до приезда.",
        },
        keys: {
          en: "track tracking order status sms call courier arrive",
          uz: "buyurtma kuzatish holati sms qo'ng'iroq keladi",
          ru: "заказ отследить статус смс звонок приедет",
        },
      },
    ],
  },
  dental: {
    name: "Tabassum Dental",
    asks: [
      "How much is teeth cleaning?",
      "Are you open on Sunday?",
      "Do you treat children?",
      "Do you accept insurance?",
    ],
    pages: [
      {
        title: { en: "Prices", uz: "Narxlar", ru: "Цены" },
        text: {
          en: "A check-up with a dentist costs 100 000 soms. Professional teeth cleaning costs 350 000 soms. A filling starts from 400 000 soms.",
          uz: "Stomatolog ko'rigi 100 000 so'm turadi. Tishlarni professional tozalash 350 000 so'm. Plomba 400 000 so'mdan boshlanadi.",
          ru: "Осмотр у стоматолога стоит 100 000 сумов. Профессиональная чистка зубов стоит 350 000 сумов. Пломба от 400 000 сумов.",
        },
        keys: {
          en: "price cost checkup cleaning filling",
          uz: "narx narxi turadi tozalash ko'rik plomba",
          ru: "цена стоимость стоит осмотр чистка пломба",
        },
      },
      {
        title: { en: "Opening hours", uz: "Ish vaqti", ru: "Часы работы" },
        text: {
          en: "We are open Monday to Saturday from 9:00 to 20:00. On Sundays we only see patients with urgent pain.",
          uz: "Dushanbadan shanbagacha 9:00 dan 20:00 gacha ishlaymiz. Yakshanba kuni faqat shoshilinch og'riq bilan kelgan bemorlarni qabul qilamiz.",
          ru: "Работаем с понедельника по субботу с 9:00 до 20:00. В воскресенье принимаем только пациентов с острой болью.",
        },
        keys: {
          en: "open hours weekend time schedule working",
          uz: "ish vaqti ochiq dam olish jadval",
          ru: "часы открыты выходные график",
        },
      },
      {
        title: { en: "Booking", uz: "Qabulga yozilish", ru: "Запись" },
        text: {
          en: "Book a visit by calling +998 71 200 00 00 or by writing to us on Telegram. Most patients get an appointment the same week.",
          uz: "Qabulga +998 71 200 00 00 raqamiga qo'ng'iroq qilib yoki Telegram orqali yozilishingiz mumkin. Ko'pchilik bemorlar shu haftaning o'zida qabulga kiradi.",
          ru: "Записаться можно по телефону +998 71 200 00 00 или в Telegram. Большинство пациентов попадают на приём в ту же неделю.",
        },
        keys: {
          en: "book appointment visit schedule telegram phone call",
          uz: "yozilish navbat telegram telefon",
          ru: "записаться запись телеграм телефон",
        },
      },
      {
        title: { en: "Children", uz: "Bolalar", ru: "Дети" },
        text: {
          en: "We treat children from 3 years old. A parent can stay in the room during the visit.",
          uz: "3 yoshdan katta bolalarni davolaymiz. Ota-ona qabul vaqtida xonada qolishi mumkin.",
          ru: "Лечим детей с 3 лет. Родитель может находиться в кабинете во время приёма.",
        },
        keys: {
          en: "kids child children son daughter baby",
          uz: "bola bolalar farzand o'g'il qiz",
          ru: "дети ребёнок ребенка сын дочь",
        },
      },
      {
        title: { en: "Implants", uz: "Implantlar", ru: "Импланты" },
        text: {
          en: "A dental implant costs from 5 500 000 soms, crown included. The first consultation about implants is free.",
          uz: "Implant tojsi bilan birga 5 500 000 so'mdan turadi. Implant bo'yicha birinchi maslahat bepul.",
          ru: "Имплант с коронкой стоит от 5 500 000 сумов. Первая консультация по имплантам бесплатная.",
        },
        keys: {
          en: "implant tooth missing crown price",
          uz: "implant tish toj narxi",
          ru: "имплант зуб коронка цена",
        },
      },
      {
        title: { en: "Toothache", uz: "Tish og'rig'i", ru: "Если болит зуб" },
        text: {
          en: "If you are in pain, call us and we will see you the same day, even on Sunday.",
          uz: "Tishingiz og'risa, qo'ng'iroq qiling, sizni o'sha kuniyoq, hatto yakshanba kuni ham qabul qilamiz.",
          ru: "Если болит зуб, позвоните нам, и мы примем вас в тот же день, даже в воскресенье.",
        },
        keys: {
          en: "pain hurts emergency urgent toothache today",
          uz: "og'riq og'riyapti shoshilinch bugun",
          ru: "боль срочно экстренно сегодня",
        },
      },
    ],
  },
  food: {
    name: "Navro'z Kitchen",
    asks: [
      "Is plov served in the evening?",
      "Can I book a table for 12 people?",
      "Is delivery free?",
      "Do you have a halal certificate?",
    ],
    pages: [
      {
        title: { en: "Opening hours", uz: "Ish vaqti", ru: "Часы работы" },
        text: {
          en: "We are open every day from 11:00 to 23:00. The kitchen takes the last orders at 22:30.",
          uz: "Har kuni 11:00 dan 23:00 gacha ishlaymiz. Oshxona oxirgi buyurtmalarni 22:30 da qabul qiladi.",
          ru: "Работаем каждый день с 11:00 до 23:00. Последние заказы кухня принимает в 22:30.",
        },
        keys: {
          en: "open hours time close closing late working",
          uz: "ish vaqti ochiq yopiladi kech soat",
          ru: "часы открыты закрываетесь поздно время",
        },
      },
      {
        title: {
          en: "Table booking",
          uz: "Stol band qilish",
          ru: "Бронь столов",
        },
        text: {
          en: "Book a table by phone or on Telegram. For groups of more than 10 people, please book one day ahead.",
          uz: "Stolni telefon yoki Telegram orqali band qilishingiz mumkin. 10 kishidan ortiq guruhlar uchun bir kun oldin band qiling.",
          ru: "Забронировать стол можно по телефону или в Telegram. Для компаний больше 10 человек бронируйте за день.",
        },
        keys: {
          en: "book reserve reservation table people group seats",
          uz: "band bron stol kishi guruh odam",
          ru: "бронь забронировать стол человек компания гостей",
        },
      },
      {
        title: { en: "Delivery", uz: "Yetkazib berish", ru: "Доставка" },
        text: {
          en: "We deliver within 5 km with our own couriers. Delivery is free on orders over 150 000 soms, otherwise it costs 15 000 soms.",
          uz: "5 km radiusda o'z kuryerlarimiz orqali yetkazib beramiz. 150 000 so'mdan ortiq buyurtmalarga yetkazish bepul, aks holda 15 000 so'm.",
          ru: "Доставляем в радиусе 5 км своими курьерами. При заказе от 150 000 сумов доставка бесплатная, иначе 15 000 сумов.",
        },
        keys: {
          en: "deliver delivery courier free cost price",
          uz: "yetkazib yetkazasizmi dostavka kuryer bepul narxi",
          ru: "доставка доставляете курьер бесплатно стоимость",
        },
      },
      {
        title: { en: "Menu", uz: "Menyu", ru: "Меню" },
        text: {
          en: "Plov is served every day until 15:00, while it lasts. We also have vegetarian dishes and a children's menu.",
          uz: "Osh har kuni soat 15:00 gacha, tugaguncha tortiladi. Vegetarian taomlar va bolalar menyusi ham bor.",
          ru: "Плов подаём каждый день до 15:00, пока не закончится. Есть вегетарианские блюда и детское меню.",
        },
        keys: {
          en: "plov menu food dishes vegetarian kids evening lunch",
          uz: "osh palov menyu taom vegetarian bolalar kechqurun tushlik",
          ru: "плов меню блюда вегетарианское детское вечером обед",
        },
      },
      {
        title: { en: "Banquets", uz: "Banketlar", ru: "Банкеты" },
        text: {
          en: "Our banquet hall seats up to 80 guests. The banquet menu starts from 180 000 soms per person.",
          uz: "Banket zalimiz 80 nafargacha mehmonga mo'ljallangan. Banket menyusi bir kishi uchun 180 000 so'mdan boshlanadi.",
          ru: "Банкетный зал вмещает до 80 гостей. Банкетное меню от 180 000 сумов на человека.",
        },
        keys: {
          en: "banquet wedding party event hall guests birthday",
          uz: "banket to'y bazm tadbir zal mehmon tug'ilgan",
          ru: "банкет свадьба праздник мероприятие зал гости рождения",
        },
      },
      {
        title: { en: "Parking", uz: "Avtoturargoh", ru: "Парковка" },
        text: {
          en: "There is free parking for guests right next to the entrance.",
          uz: "Mehmonlar uchun kiraverishda bepul avtoturargoh bor.",
          ru: "Для гостей есть бесплатная парковка прямо у входа.",
        },
        keys: {
          en: "parking car park",
          uz: "parkovka avtoturargoh mashina",
          ru: "парковка машина авто",
        },
      },
    ],
  },
}

/**
 * Which sentence of the answering passage each suggested question is about.
 * Sentences keep their order in every language, so this holds in all three.
 */
export const ASKED_SENTENCE: Record<string, number> = {
  "Do you deliver on Sundays?": 2,
  "Can I return a jacket after a week?": 0,
  "Can I pay in installments?": 1,
  "How much is teeth cleaning?": 1,
  "Are you open on Sunday?": 1,
  "Do you treat children?": 0,
  "Is plov served in the evening?": 0,
  "Can I book a table for 12 people?": 1,
  "Is delivery free?": 1,
}
