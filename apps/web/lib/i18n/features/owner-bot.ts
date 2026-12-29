/** Exact dashboard phrases. A key may exist only once across all dictionaries. */
export const translations: Record<string, { uz: string; ru: string }> = {
  "Run the shop from Telegram": {
    uz: "Do'konni Telegramdan boshqarish",
    ru: "Управление магазином из Telegram",
  },
  "The same bot does the everyday work too, right in the chat.": {
    uz: "Shu bot kundalik ishlarni ham bajaradi, to'g'ridan-to'g'ri chatda.",
    ru: "Этот же бот помогает и с ежедневной работой, прямо в чате.",
  },
  "Move an order with one tap": {
    uz: "Buyurtma holatini bir bosishda o'zgartirish",
    ru: "Менять статус заказа одним нажатием",
  },
  "Each new order comes with buttons: on the way, delivered, cancel. You have 3 minutes to undo, and the customer isn't told before that.":
    {
      uz: "Har bir yangi buyurtma tugmalar bilan keladi: yo'lga chiqdi, yetkazildi, bekor qilish. Qaytarish uchun 3 daqiqa bor, mijozga ungacha xabar bormaydi.",
      ru: "Каждый новый заказ приходит с кнопками: в пути, доставлен, отменить. Вернуть можно в течение 3 минут, до этого клиенту ничего не сообщается.",
    },
  "Add a product by sending its photo": {
    uz: "Rasmini yuborib mahsulot qo'shish",
    ru: "Добавить товар, отправив его фото",
  },
  "The bot reads the name, price and sizes. If there is no price, it asks you. Nothing goes on sale until you tap the button.":
    {
      uz: "Bot nomi, narxi va o'lchamlarini o'qiydi. Narxi yozilmagan bo'lsa, sizdan so'raydi. Siz tugmani bosmaguningizcha hech narsa sotuvga chiqmaydi.",
      ru: "Бот прочитает название, цену и размеры. Если цены нет, спросит у вас. Пока вы не нажмёте кнопку, товар не появится в продаже.",
    },
  "Change a product": {
    uz: "Mahsulotni o'zgartirish",
    ru: "Изменить товар",
  },
  "Send /products and a word from its name. Then change the price, mark it sold out or hide it.":
    {
      uz: "/products va nomidan bir so'z yuboring. Keyin narxini o'zgartiring, tugadi deb belgilang yoki yashiring.",
      ru: "Отправьте /products и слово из названия. Затем измените цену, отметьте, что товар закончился, или скройте его.",
    },
  "See what's left to do": {
    uz: "Nima ish qolganini ko'rish",
    ru: "Увидеть, что осталось сделать",
  },
  "/orders shows what still has to be sent. /today shows today's orders and who is waiting for you.":
    {
      uz: "/orders hali yuborilmagan buyurtmalarni ko'rsatadi. /today bugungi buyurtmalar va sizni kim kutayotganini ko'rsatadi.",
      ru: "/orders покажет, что ещё нужно отправить. /today покажет заказы за сегодня и кто ждёт вашего ответа.",
    },
  "This is switched off for you. An admin can switch it on in the list below.":
    {
      uz: "Bu siz uchun o'chirilgan. Administrator uni quyidagi ro'yxatda yoqishi mumkin.",
      ru: "Для вас это выключено. Администратор может включить это в списке ниже.",
    },
  "An example order. Try its buttons.": {
    uz: "Namuna buyurtma. Tugmalarini bosib ko'ring.",
    ru: "Пример заказа. Попробуйте нажать кнопки.",
  },
  "Can manage orders and products from Telegram": {
    uz: "Buyurtma va mahsulotlarni Telegramdan boshqara oladi",
    ru: "Может управлять заказами и товарами из Telegram",
  },
  "Couldn't save this": {
    uz: "Saqlab bo'lmadi",
    ru: "Не удалось сохранить",
  },
  "Only an admin of your team can change this.": {
    uz: "Buni faqat jamoangiz administratori o'zgartira oladi.",
    ru: "Это может изменить только администратор вашей команды.",
  },
  "Couldn't check that you are an admin. Try again in a minute.": {
    uz: "Administrator ekaningizni tekshirib bo'lmadi. Bir daqiqadan keyin urinib ko'ring.",
    ru: "Не удалось проверить, что вы администратор. Попробуйте через минуту.",
  },
  "This person is no longer connected.": {
    uz: "Bu xodim endi ulanmagan.",
    ru: "Этот сотрудник больше не подключён.",
  },
}

/** Phrases with a value baked in; see the placeholders in dashboard-patterns.ts. */
export const patterns: [pattern: string, uz: string, ru: string][] = []
