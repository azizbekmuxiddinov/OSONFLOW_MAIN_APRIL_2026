/** Exact dashboard phrases. A key may exist only once across all dictionaries. */
export const translations: Record<string, { uz: string; ru: string }> = {
  "Add from photos": { uz: "Rasmlardan qo'shish", ru: "Добавить по фото" },
  "We write the name and description. The price is taken only if it is written on the photo or in the post.": {
    uz: "Nomi va tavsifini biz yozamiz. Narx faqat rasmda yoki postda yozilgan bo'lsa olinadi.",
    ru: "Название и описание напишем мы. Цену берём, только если она написана на фото или в посте.",
  },
  "Choose photos": { uz: "Rasmlarni tanlang", ru: "Выберите фото" },
  "Add more photos": { uz: "Yana rasm qo'shish", ru: "Добавить ещё фото" },
  "Up to 20 at once. Several photos of one product are fine.": {
    uz: "Bir martada 20 tagacha. Bitta mahsulotning bir nechta rasmi bo'lsa ham bo'ladi.",
    ru: "До 20 за раз. Можно несколько фото одного товара.",
  },
  "Choose from Instagram posts": { uz: "Instagram postlaridan tanlash", ru: "Выбрать из постов Instagram" },
  "Choose posts": { uz: "Postlarni tanlang", ru: "Выберите посты" },
  "Read 1 post": { uz: "1 ta postni o'qish", ru: "Прочитать 1 пост" },
  "Looking at 1 photo": { uz: "1 ta rasm ko'rilmoqda", ru: "Смотрим 1 фото" },
  "We found nothing to sell on these photos": { uz: "Bu rasmlarda sotiladigan narsa topilmadi", ru: "На этих фото мы не нашли товаров" },
  "The photos couldn't be read this time. Try again.": { uz: "Bu safar rasmlarni o'qib bo'lmadi. Qayta urinib ko'ring.", ru: "В этот раз не удалось прочитать фото. Попробуйте ещё раз." },
  "Those photos couldn't be opened. Try others.": { uz: "Bu rasmlar ochilmadi. Boshqalarini tanlab ko'ring.", ru: "Эти фото не открылись. Попробуйте другие." },
  "Instagram didn't give us that photo.": { uz: "Instagram bu rasmni bermadi.", ru: "Instagram не отдал это фото." },
  "That's 100 photos today, the most we read in a day. Go on tomorrow, or add products by hand.": {
    uz: "Bugun 100 ta rasm o'qildi, bir kunda bundan ko'p o'qilmaydi. Ertaga davom eting yoki mahsulotlarni o'zingiz qo'shing.",
    ru: "Сегодня прочитано 100 фото, это предел на день. Продолжите завтра или добавьте товары вручную.",
  },
  "Fill them in myself": { uz: "O'zim to'ldiraman", ru: "Заполню сам" },
  "Leave them out": { uz: "Kerak emas", ru: "Не добавлять" },
  "1 photo couldn't be opened. Try a JPG or PNG.": { uz: "1 ta rasm ochilmadi. JPG yoki PNG tanlab ko'ring.", ru: "1 фото не открылось. Попробуйте JPG или PNG." },
  "Write what it is": { uz: "Nomini yozing", ru: "Напишите, что это" },
  "Write the price": { uz: "Narxini yozing", ru: "Напишите цену" },
  "You already have this one. Rename it or take it out.": { uz: "Bunday mahsulot bor. Nomini o'zgartiring yoki olib tashlang.", ru: "Такой товар уже есть. Измените название или уберите его." },
  "Show this photo to customers": { uz: "Mijozlarga shu rasmni ko'rsatish", ru: "Показывать клиентам это фото" },
  "Sizes: S, M, L": { uz: "O'lchamlar: S, M, L", ru: "Размеры: S, M, L" },
  "The large photo is another product": { uz: "Katta rasmdagi boshqa mahsulot", ru: "На большом фото другой товар" },
  "Same product as above": { uz: "Yuqoridagi mahsulotning o'zi", ru: "Тот же товар, что выше" },
  "Take it out": { uz: "Olib tashlash", ru: "Убрать" },
  "Couldn't add it. Try again.": { uz: "Qo'shib bo'lmadi. Qayta urinib ko'ring.", ru: "Не удалось добавить. Попробуйте ещё раз." },
  "1 product isn't ready yet. It stays here until you fill it in.": { uz: "1 ta mahsulot hali tayyor emas. To'ldirguningizcha shu yerda turadi.", ru: "1 товар ещё не готов. Он останется здесь, пока вы его не заполните." },
  "Leave without adding them?": { uz: "Qo'shmasdan chiqasizmi?", ru: "Выйти, не добавив товары?" },
  "What was read from the photos is not kept.": { uz: "Rasmlardan o'qilgan ma'lumotlar saqlanmaydi.", ru: "То, что прочитано с фото, не сохранится." },
  "Stay here": { uz: "Qolish", ru: "Остаться" },
}

/** Phrases with a value baked in; see the placeholders in dashboard-patterns.ts. */
export const patterns: [pattern: string, uz: string, ru: string][] = [
  ["Read {n} posts", "{0} ta postni o'qish", "Прочитать {0} {0:пост|поста|постов}"],
  ["Looking at {n} photos", "{0} ta rasm ko'rilmoqda", "Смотрим {0} фото"],
  ["Looked at {n} of {n} photos", "{1} ta rasmdan {0} tasi ko'rildi", "Просмотрено {0} из {1} фото"],
  ["Room for {n} more", "Yana {0} ta sig'adi", "Можно ещё {0}"],
  ["{n} photos couldn't be opened. Try JPG or PNG.", "{0} ta rasm ochilmadi. JPG yoki PNG tanlab ko'ring.", "Не открылись {0} фото. Попробуйте JPG или PNG."],
  ["{n} products aren't ready yet. They stay here until you fill them in.", "{0} ta mahsulot hali tayyor emas. To'ldirguningizcha shu yerda turadi.", "Ещё не готовы {0} {0:товар|товара|товаров}. Они останутся здесь, пока вы их не заполните."],
  ["We read the price as “{x}”", "Narxni shunday o'qidik: “{0}”", "Цену прочитали так: «{0}»"],
]
