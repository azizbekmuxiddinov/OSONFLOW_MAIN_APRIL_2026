/** The Customers page, a customer's profile, and the server's answers there. */
export const translations: Record<string, { uz: string; ru: string }> = {
  "Everyone who wrote to you or bought from you, with their orders and chats in one place.":
    {
      uz: "Sizga yozgan yoki sizdan xarid qilganlarning hammasi: buyurtmalari va chatlari bir joyda.",
      ru: "Все, кто писал вам или покупал у вас, вместе с их заказами и чатами.",
    },
  "Gathering customers from your past chats and orders. You can keep working.":
    {
      uz: "Avvalgi chat va buyurtmalaringizdan mijozlar yig'ilmoqda. Ishingizni davom ettirishingiz mumkin.",
      ru: "Собираем клиентов из ваших прошлых чатов и заказов. Можно продолжать работу.",
    },

  // Filters.
  "Filter customers": { uz: "Mijozlarni saralash", ru: "Фильтр клиентов" },
  "Bought before": { uz: "Xarid qilganlar", ru: "Уже покупали" },
  "Wrote but never bought": {
    uz: "Yozgan, lekin xarid qilmagan",
    ru: "Писали, но не покупали",
  },
  "Quiet for 30 days": {
    uz: "30 kundan beri jim",
    ru: "Молчат 30 дней",
  },
  "All tags": { uz: "Barcha belgilar", ru: "Все метки" },
  Tag: { uz: "Belgi", ru: "Метка" },
  "Search customers": { uz: "Mijozlarni qidirish", ru: "Поиск клиентов" },
  "Name, phone or tag": {
    uz: "Ism, telefon yoki belgi",
    ru: "Имя, телефон или метка",
  },
  "No customers to show.": {
    uz: "Ko'rsatadigan mijoz yo'q.",
    ru: "Клиентов пока нет.",
  },
  "No one has bought yet. Their first order puts them here.": {
    uz: "Hali hech kim xarid qilmagan. Birinchi buyurtma bilan mijoz shu yerda chiqadi.",
    ru: "Пока никто не купил. Клиент появится здесь после первого заказа.",
  },
  "Everyone who wrote to you has bought something.": {
    uz: "Sizga yozganlarning hammasi biror narsa xarid qilgan.",
    ru: "Все, кто вам писал, что-нибудь купили.",
  },
  "Everyone has written to you in the last 30 days.": {
    uz: "So'nggi 30 kunda hamma sizga yozgan.",
    ru: "За последние 30 дней вам написали все.",
  },
  "No customer matches this.": {
    uz: "Bunday mijoz topilmadi.",
    ru: "Такого клиента не нашлось.",
  },
  "No orders yet": { uz: "Hali buyurtma yo'q", ru: "Заказов пока нет" },
  "Has not written yet": { uz: "Hali yozmagan", ru: "Ещё не писал(а)" },

  // Export.
  "No customers to export": {
    uz: "Eksport qilinadigan mijoz yo'q",
    ru: "Нет клиентов для экспорта",
  },
  "Couldn't export. Try again.": {
    uz: "Eksport qilib bo'lmadi. Qayta urinib ko'ring.",
    ru: "Не удалось экспортировать. Попробуйте ещё раз.",
  },
  "Customer name": { uz: "Mijoz ismi", ru: "Имя клиента" },
  "Total spent": { uz: "Jami xarid", ru: "Всего потрачено" },
  "Last wrote": { uz: "Oxirgi marta yozgan", ru: "Последнее сообщение" },

  // Empty page.
  "Your customers gather here": {
    uz: "Mijozlaringiz shu yerda yig'iladi",
    ru: "Здесь соберутся ваши клиенты",
  },
  "When someone writes to you, leaves their details or orders in the chat, they appear here with their phone, orders and chats. You can add tags and notes to remember them by.":
    {
      uz: "Kimdir sizga yozsa, ma'lumotini qoldirsa yoki chatda buyurtma bersa, telefoni, buyurtmalari va chatlari bilan shu yerda chiqadi. Eslab qolish uchun belgi va izoh qo'shishingiz mumkin.",
      ru: "Когда кто-то напишет вам, оставит контакты или закажет в чате, он появится здесь с телефоном, заказами и чатами. Добавляйте метки и заметки, чтобы помнить о каждом.",
    },
  "Connect Telegram or Instagram": {
    uz: "Telegram yoki Instagramni ulash",
    ru: "Подключить Telegram или Instagram",
  },
  "Set up your website chat": {
    uz: "Sayt chatini sozlash",
    ru: "Настроить чат на сайте",
  },

  // Profile.
  "Customer profile": { uz: "Mijoz profili", ru: "Профиль клиента" },
  "This customer isn't here anymore": {
    uz: "Bu mijoz endi bu yerda emas",
    ru: "Этого клиента здесь больше нет",
  },
  "Two of their chats may have been joined into one. Look for them by phone in the list.":
    {
      uz: "Uning ikki chati bittaga birlashgan bo'lishi mumkin. Ro'yxatdan telefon raqami bo'yicha qidiring.",
      ru: "Возможно, два его чата объединились в один. Найдите его в списке по телефону.",
    },
  "Change name": { uz: "Ismni o'zgartirish", ru: "Изменить имя" },
  "Has not bought anything yet.": {
    uz: "Hali hech narsa xarid qilmagan.",
    ru: "Пока ничего не купил(а).",
  },
  "Spent on 1 order": {
    uz: "1 ta buyurtma uchun sarflagan",
    ru: "Потрачено на 1 заказ",
  },
  Tags: { uz: "Belgilar", ru: "Метки" },
  "Add a tag": { uz: "Belgi qo'shish", ru: "Добавить метку" },
  "New tag": { uz: "Yangi belgi", ru: "Новая метка" },
  "Remove tag": { uz: "Belgini olib tashlash", ru: "Убрать метку" },
  "Tags you use": { uz: "Siz ishlatadigan belgilar", ru: "Ваши метки" },
  "VIP, wholesale, regular": {
    uz: "VIP, ulgurji, doimiy",
    ru: "VIP, опт, постоянный",
  },
  "Note for your team": {
    uz: "Jamoangiz uchun izoh",
    ru: "Заметка для команды",
  },
  "Prefers evening delivery, pays by the month…": {
    uz: "Kechqurun yetkazishni xohlaydi, oylik to'laydi…",
    ru: "Просит доставку вечером, платит раз в месяц…",
  },
  "Only your team sees this. The assistant never does.": {
    uz: "Buni faqat jamoangiz ko'radi. Yordamchi ko'rmaydi.",
    ru: "Это видит только ваша команда. Ассистент этого не видит.",
  },
  "Show all orders": {
    uz: "Barcha buyurtmalarni ko'rsatish",
    ru: "Показать все заказы",
  },
  Chats: { uz: "Chatlar", ru: "Чаты" },
  "Open customer memory": {
    uz: "Mijozlar xotirasini ochish",
    ru: "Открыть память о клиентах",
  },
  "Last address": { uz: "Oxirgi manzil", ru: "Последний адрес" },
  "Same chat, another number": {
    uz: "Shu chat, boshqa raqam",
    ru: "Тот же чат, другой номер",
  },
  "Someone in this chat also ordered with a different phone number.": {
    uz: "Bu chatdan boshqa telefon raqami bilan ham buyurtma berilgan.",
    ru: "Из этого чата заказывали и с другого номера телефона.",
  },

  // What the server answers.
  "Customer not found": { uz: "Mijoz topilmadi", ru: "Клиент не найден" },
  "This name is too long.": {
    uz: "Bu ism juda uzun.",
    ru: "Слишком длинное имя.",
  },
  "This note is too long.": {
    uz: "Bu izoh juda uzun.",
    ru: "Слишком длинная заметка.",
  },
  "This tag is too long.": {
    uz: "Bu belgi juda uzun.",
    ru: "Слишком длинная метка.",
  },
  "Use letters or numbers in a tag.": {
    uz: "Belgida harf yoki raqam ishlating.",
    ru: "Используйте в метке буквы или цифры.",
  },
  "This customer has enough tags. Remove one first.": {
    uz: "Bu mijozda belgilar yetarli. Avval bittasini olib tashlang.",
    ru: "У клиента уже достаточно меток. Сначала уберите одну.",
  },
  "You have many tags already. Pick one you use.": {
    uz: "Belgilaringiz ko'p. Borlaridan birini tanlang.",
    ru: "У вас уже много меток. Выберите одну из них.",
  },
}
