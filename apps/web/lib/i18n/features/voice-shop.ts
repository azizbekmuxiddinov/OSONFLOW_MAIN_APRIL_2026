/** Exact dashboard phrases. A key may exist only once across all dictionaries. */
export const translations: Record<string, { uz: string; ru: string }> = {
  "Selling in calls": {
    uz: "Qo'ng'iroqda sotish",
    ru: "Продажи во время звонка",
  },
  "Customers see your products on the screen while they talk.": {
    uz: "Mijozlar gaplashayotganda mahsulotlaringizni ekranda ko'radi.",
    ru: "Клиенты видят ваши товары на экране, пока разговаривают.",
  },
  "Sell during calls": {
    uz: "Qo'ng'iroq paytida sotish",
    ru: "Продавать во время звонка",
  },
  "The assistant shows photos, prices and sizes and fills the basket. An order is only placed when the customer checks it and taps the button.":
    {
      uz: "Yordamchi rasm, narx va o'lchamlarni ko'rsatadi hamda savatni to'ldiradi. Buyurtma faqat mijoz uni tekshirib, tugmani bosganda beriladi.",
      ru: "Ассистент показывает фото, цены и размеры и собирает корзину. Заказ оформляется, только когда клиент проверит его и нажмёт кнопку.",
    },
  "Add your products first. Until then calls only answer questions.": {
    uz: "Avval mahsulotlaringizni qo'shing. Ungacha qo'ng'iroqda faqat savollarga javob beriladi.",
    ru: "Сначала добавьте товары. До этого в звонках ассистент только отвечает на вопросы.",
  },
  "Your assistant does not take orders now, so calls do not either.": {
    uz: "Yordamchingiz hozir buyurtma olmaydi, shuning uchun qo'ng'iroqda ham olinmaydi.",
    ru: "Ассистент сейчас не принимает заказы, поэтому в звонках тоже.",
  },
  "Turn on orders": { uz: "Buyurtmani yoqish", ru: "Включить заказы" },
  "A published workflow is running your chat, so calls do not sell.": {
    uz: "Chatingizni e'lon qilingan workflow boshqaryapti, shuning uchun qo'ng'iroqda sotilmaydi.",
    ru: "Вашим чатом управляет опубликованный workflow, поэтому в звонках продаж нет.",
  },
  "Ordered in this call": {
    uz: "Shu qo'ng'iroqda buyurtma qilingan",
    ru: "Заказано в этом звонке",
  },
  "Left in the basket, not ordered": {
    uz: "Savatda qolgan, buyurtma qilinmagan",
    ru: "Осталось в корзине, не заказано",
  },
  "Products shown": {
    uz: "Ko'rsatilgan mahsulotlar",
    ru: "Показанные товары",
  },
  "See workflows": { uz: "Workflowlarni ko'rish", ru: "Открыть workflow" },
}

/** Phrases with a value baked in; see the placeholders in dashboard-patterns.ts. */
export const patterns: [pattern: string, uz: string, ru: string][] = [
  ["Order №{x}", "Buyurtma №{0}", "Заказ №{0}"],
]
