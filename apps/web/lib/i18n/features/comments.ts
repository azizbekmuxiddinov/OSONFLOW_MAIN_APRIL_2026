/** Exact dashboard phrases. A key may exist only once across all dictionaries. */
export const translations: Record<string, { uz: string; ru: string }> = {
  "Comments to Direct": { uz: "Izohdan Directga", ru: "Из комментариев в Direct" },
  "Someone comments under your Instagram post and gets your answer in Direct.": {
    uz: "Instagram postingiz ostiga izoh yozgan odam javobni Directda oladi.",
    ru: "Человек пишет комментарий под вашим постом в Instagram и получает ответ в Direct.",
  },
  "New rule": { uz: "Yangi qoida", ru: "Новое правило" },
  "Answer everyone who asks the price under your posts": {
    uz: "Post ostida narx so'raganlarning hammasiga javob bering",
    ru: "Отвечайте каждому, кто спросил цену под постом",
  },
  "They write one word in the comments and get the price in Direct within seconds. When they answer, your assistant takes the order there.": {
    uz: "Mijoz izohda bitta so'z yozadi va bir necha soniyada narxni Directda oladi. U javob yozsa, yordamchingiz buyurtmani o'sha yerda qabul qiladi.",
    ru: "Человек пишет в комментариях одно слово и через несколько секунд получает цену в Direct. Когда он ответит, ассистент примет заказ прямо там.",
  },
  "Write your first rule": { uz: "Birinchi qoidani yozish", ru: "Создать первое правило" },
  "Connect Instagram": { uz: "Instagramni ulash", ru: "Подключить Instagram" },
  "And this arrives in Direct:": { uz: "Directga esa shu xabar keladi:", ru: "А это приходит в Direct:" },

  "For example": { uz: "Masalan", ru: "Например" },

  // Whether comments reach us
  "Instagram isn't connected, so nobody gets a message yet": {
    uz: "Instagram ulanmagan, shuning uchun hozircha hech kimga xabar bormaydi",
    ru: "Instagram не подключён, поэтому пока никто не получает сообщений",
  },
  "You can write rules and try them out here. They start answering once your Instagram is connected and you switch them on.": {
    uz: "Qoidalarni shu yerda yozib, sinab ko'rishingiz mumkin. Instagram ulangach, ularni yoqasiz va ular javob bera boshlaydi.",
    ru: "Правила можно написать и проверить здесь. Отвечать они начнут, когда вы подключите Instagram и включите их.",
  },
  "Instagram isn't sending us your comments": {
    uz: "Instagram izohlaringizni bizga yubormayapti",
    ru: "Instagram не передаёт нам ваши комментарии",
  },
  "Your chats work as before. Disconnect Instagram in Integrations, connect it again and allow comments when it asks. If this message stays, Instagram hasn't approved comments for Osonflow yet, and rules won't answer until it does.": {
    uz: "Suhbatlaringiz avvalgidek ishlayapti. Integratsiyalar bo'limida Instagramni uzib, qaytadan ulang va so'ralganda izohlarga ruxsat bering. Bu yozuv baribir tursa, demak, Instagram Osonflow'ga izohlar bilan ishlashni hali tasdiqlamagan. Tasdiqlamaguncha qoidalar javob bermaydi.",
    ru: "Диалоги работают как раньше. В разделе интеграций отключите Instagram, подключите снова и разрешите доступ к комментариям. Если это сообщение осталось, значит, Instagram ещё не одобрил Osonflow работу с комментариями. До этого правила отвечать не будут.",
  },
  "Instagram stopped letting us answer": {
    uz: "Instagram javob yozishimizga ruxsat bermayapti",
    ru: "Instagram перестал разрешать нам отвечать",
  },
  "Connect it again in Integrations and allow both messages and comments. New comments are answered from then on.": {
    uz: "Uni Integratsiyalar bo'limida qaytadan ulang, xabarlarga ham, izohlarga ham ruxsat bering. Shundan keyin yangi izohlarga javob boradi.",
    ru: "Подключите его заново в разделе интеграций и разрешите и сообщения, и комментарии. После этого мы будем отвечать на новые комментарии.",
  },
  "No comment has reached us yet": { uz: "Bizga hali birorta izoh kelmadi", ru: "К нам пока не пришёл ни один комментарий" },
  "Write one under your own post from another account. If it doesn't show up here in a minute, check that your Instagram is public. If it is, Instagram hasn't approved comments for Osonflow yet.": {
    uz: "Postingiz ostiga boshqa akkauntdan izoh yozib ko'ring. Bir daqiqada shu yerda ko'rinmasa, Instagramingiz ochiqligini tekshiring. Ochiq bo'lsa, demak, Instagram Osonflow'ga izohlar bilan ishlashni hali tasdiqlamagan.",
    ru: "Напишите комментарий под своим постом с другого аккаунта. Если через минуту он здесь не появится, проверьте, открыт ли ваш Instagram. Если открыт, значит, Instagram ещё не одобрил Osonflow работу с комментариями.",
  },
  "Instagram now sends us your comments": { uz: "Endi Instagram izohlaringizni bizga yuboradi", ru: "Теперь Instagram передаёт нам ваши комментарии" },
  "Still nothing. Instagram hasn't allowed it yet.": { uz: "Hali ham yo'q. Instagram ruxsat bermadi.", ru: "Пока нет. Instagram ещё не разрешил." },
  "Couldn't check. Try again.": { uz: "Tekshirib bo'lmadi. Qayta urinib ko'ring.", ru: "Не удалось проверить. Попробуйте ещё раз." },
  "Connect Instagram first.": { uz: "Avval Instagramni ulang.", ru: "Сначала подключите Instagram." },

  // A rule, read as a sentence
  "When anyone comments under this post,": { uz: "Bu post ostiga kim izoh yozsa ham,", ru: "Кто бы ни написал под этим постом," },
  "When anyone comments under any post,": { uz: "Istalgan post ostiga kim izoh yozsa ham,", ru: "Кто бы ни написал под любым постом," },
  "When someone writes this under this post:": { uz: "Bu post ostiga kimdir shuni yozsa:", ru: "Когда под этим постом пишут:" },
  "When someone writes this under any post:": { uz: "Istalgan post ostiga kimdir shuni yozsa:", ru: "Когда под любым постом пишут:" },
  "we write to them in Direct:": { uz: "Directiga shunday yozamiz:", ru: "мы пишем в Direct:" },
  "and answer under the comment:": { uz: "va izoh ostida javob beramiz:", ru: "и отвечаем под комментарием:" },
  "Nothing: this product is no longer on sale. Choose another one.": {
    uz: "Hech narsa: bu mahsulot endi sotuvda yo'q. Boshqasini tanlang.",
    ru: "Ничего: этот товар больше не продаётся. Выберите другой.",
  },
  "Answer these comments": { uz: "Bu izohlarga javob berish", ru: "Отвечать на эти комментарии" },
  "No comments answered yet": { uz: "Hali birorta izohga javob berilmagan", ru: "Пока ни на один комментарий не ответили" },
  "1 comment answered": { uz: "1 ta izohga javob berildi", ru: "Ответили на 1 комментарий" },
  "1 person wrote back": { uz: "1 kishi javob yozdi", ru: "1 человек написал в ответ" },

  // Try it
  "Write a comment the way your customers do. Nothing is sent from here.": {
    uz: "Mijozlaringizdek izoh yozib ko'ring. Bu yerdan hech kimga hech narsa ketmaydi.",
    ru: "Напишите комментарий так, как пишут ваши клиенты. Отсюда никому ничего не отправляется.",
  },
  "Any post": { uz: "Istalgan post", ru: "Любой пост" },
  "This post": { uz: "Bu post", ru: "Этот пост" },
  "Comment": { uz: "Izoh", ru: "Комментарий" },
  "When they answer, your assistant carries on the chat and takes the order.": {
    uz: "Mijoz javob yozsa, suhbatni yordamchingiz davom ettiradi va buyurtmani qabul qiladi.",
    ru: "Когда человек ответит, ассистент продолжит диалог и примет заказ.",
  },
  "This is what the rule would write. It is switched off now, so nobody gets it.": {
    uz: "Qoida shunday yozardi. Hozir u o'chirilgan, shuning uchun xabar hech kimga bormaydi.",
    ru: "Так ответило бы правило. Сейчас оно выключено, поэтому никто этого не получает.",
  },
  "Nothing is sent: the product in this rule is no longer on sale.": {
    uz: "Hech narsa yuborilmaydi: qoidadagi mahsulot endi sotuvda yo'q.",
    ru: "Ничего не отправляется: товар из этого правила больше не продаётся.",
  },
  "No rule answers this comment, so nothing is sent.": {
    uz: "Bu izohga birorta qoida mos kelmaydi, shuning uchun hech narsa yuborilmaydi.",
    ru: "Под этот комментарий нет правила, поэтому ничего не отправляется.",
  },

  // Latest comments
  "Latest Instagram comments": { uz: "So'nggi izohlar", ru: "Последние комментарии" },
  "Ordered": { uz: "Buyurtma berdi", ru: "Есть заказ" },
  "Wrote back": { uz: "Javob yozdi", ru: "Пришёл ответ" },
  "Answered in Direct": { uz: "Directda javob berildi", ru: "Ответили в Direct" },
  "Already answered today": { uz: "Bugun javob berilgan", ru: "Сегодня уже ответили" },
  "Not answered: the product is off sale": { uz: "Javob berilmadi: mahsulot sotuvda yo'q", ru: "Не ответили: товар снят с продажи" },
  "Not answered: too many comments at once": { uz: "Javob berilmadi: birdaniga juda ko'p izoh keldi", ru: "Не ответили: слишком много комментариев сразу" },
  "Not sent: Instagram needs connecting again": { uz: "Yuborilmadi: Instagramni qayta ulash kerak", ru: "Не отправлено: нужно заново подключить Instagram" },
  "Not sent: Instagram didn't allow it": { uz: "Yuborilmadi: Instagram ruxsat bermadi", ru: "Не отправлено: Instagram не разрешил" },
  "Not sent: Instagram refused it": { uz: "Yuborilmadi: Instagram qabul qilmadi", ru: "Не отправлено: Instagram не принял" },
  "Not sure it arrived": { uz: "Yetib borgani noaniq", ru: "Неизвестно, дошло ли" },

  // The form
  "Edit rule": { uz: "Qoidani o'zgartirish", ru: "Изменить правило" },
  "Which comment to answer, and what to write.": { uz: "Qaysi izohga javob berish va nima yozish.", ru: "На какой комментарий ответить и что написать." },
  "Under which post": { uz: "Qaysi post ostida", ru: "Под каким постом" },
  "Every post": { uz: "Hamma postlar", ru: "Все посты" },
  "One post": { uz: "Bitta post", ru: "Один пост" },
  "Your posts show up here once Instagram is connected.": { uz: "Instagram ulangach, postlaringiz shu yerda chiqadi.", ru: "Ваши посты появятся здесь, когда вы подключите Instagram." },
  "Choose another post": { uz: "Boshqa post tanlash", ru: "Выбрать другой пост" },
  "Instagram post": { uz: "Instagram posti", ru: "Пост в Instagram" },
  "There are no posts on this Instagram yet.": { uz: "Bu Instagramda hali postlar yo'q.", ru: "В этом Instagram пока нет постов." },
  "Show older posts": { uz: "Eskiroq postlarni ko'rsatish", ru: "Показать более старые посты" },
  "Which comments": { uz: "Qaysi izohlarga", ru: "На какие комментарии" },
  "Certain words": { uz: "Ma'lum so'zlar", ru: "Определённые слова" },
  "Any comment": { uz: "Har qanday izoh", ru: "Любой комментарий" },
  "Even “beautiful” or a heart gets your message. Better for a giveaway than for every day.": {
    uz: "“Chiroyli” yoki yurakcha yozgan odam ham xabaringizni oladi. Bu har kungi savdodan ko'ra konkurs uchun yaxshi.",
    ru: "Ваше сообщение получит даже тот, кто написал «красиво» или поставил сердечко. Это лучше для розыгрыша, чем на каждый день.",
  },
  "They ask the price": { uz: "Narxni so'rashsa", ru: "Спрашивают цену" },
  "Other words": { uz: "Boshqa so'zlar", ru: "Другие слова" },
  "Separate them with commas. Latin or Cyrillic, both are understood.": { uz: "Vergul bilan ajrating. Lotincha ham, kirillcha ham tushuniladi.", ru: "Разделяйте запятыми. Латиница и кириллица понимаются одинаково." },
  "What we write in Direct": { uz: "Directda nima yozamiz", ru: "Что мы пишем в Direct" },
  "About a product": { uz: "Mahsulot haqida", ru: "О товаре" },
  "No product": { uz: "Mahsulotsiz", ru: "Без товара" },
  "We write its name, price and the sizes you have at that moment.": { uz: "Nomini, narxini va o'sha paytda bor o'lchamlarini yozamiz.", ru: "Мы напишем название, цену и размеры, которые есть в этот момент." },
  "Your own words": { uz: "O'z so'zlaringiz", ru: "Своими словами" },
  "It goes after the price. You can leave it empty.": { uz: "Narxdan keyin qo'shiladi. Bo'sh qoldirsangiz ham bo'ladi.", ru: "Добавится после цены. Можно оставить пустым." },
  "It is sent exactly as you write it. A question works best: once they answer, your assistant carries on.": {
    uz: "Qanday yozsangiz, shundayligicha boradi. Savol yozgan ma'qul: mijoz javob bersa, suhbatni yordamchingiz davom ettiradi.",
    ru: "Уйдёт ровно так, как вы напишете. Лучше всего задать вопрос: когда человек ответит, диалог продолжит ассистент.",
  },
  "Under the comment": { uz: "Izoh ostida", ru: "Под комментарием" },
  "Short reply": { uz: "Qisqa javob", ru: "Короткий ответ" },
  "Everyone sees it. Leave it empty to answer in Direct only.": { uz: "Uni hamma ko'radi. Faqat Directda javob berish uchun bo'sh qoldiring.", ru: "Его видят все. Оставьте пустым, чтобы отвечать только в Direct." },
  "How it looks": { uz: "Qanday ko'rinadi", ru: "Как это выглядит" },
  "Save, but keep it off": { uz: "Saqlash, lekin yoqmaslik", ru: "Сохранить, но не включать" },
  "Switch on": { uz: "Yoqish", ru: "Включить" },
  "The rule is on": { uz: "Qoida yoqildi", ru: "Правило включено" },
  "Choose the post": { uz: "Postni tanlang", ru: "Выберите пост" },
  "Say which comments to answer": { uz: "Qaysi izohlarga javob berishni belgilang", ru: "Укажите, на какие комментарии отвечать" },
  "Say which comments to answer.": { uz: "Qaysi izohlarga javob berishni belgilang.", ru: "Укажите, на какие комментарии отвечать." },
  "Choose a product or write a message": { uz: "Mahsulot tanlang yoki xabar yozing", ru: "Выберите товар или напишите сообщение" },
  "Choose a product or write the message.": { uz: "Mahsulot tanlang yoki xabar yozing.", ru: "Выберите товар или напишите сообщение." },
  "Choose the product again.": { uz: "Mahsulotni qaytadan tanlang.", ru: "Выберите товар ещё раз." },
  "Choose the post again.": { uz: "Postni qaytadan tanlang.", ru: "Выберите пост ещё раз." },
  "The message is too long.": { uz: "Xabar juda uzun.", ru: "Сообщение слишком длинное." },
  "Delete rule": { uz: "Qoidani o'chirish", ru: "Удалить правило" },
  "Delete this rule?": { uz: "Bu qoida o'chirilsinmi?", ru: "Удалить это правило?" },
  "It stops answering comments right away. Messages already sent stay in Direct.": { uz: "U izohlarga javob berishni darhol to'xtatadi. Yuborilgan xabarlar Directda qoladi.", ru: "Оно сразу перестанет отвечать на комментарии. Отправленные сообщения останутся в Direct." },
  "Rule deleted": { uz: "Qoida o'chirildi", ru: "Правило удалено" },
  "Couldn't delete the rule. Try again.": { uz: "Qoidani o'chirib bo'lmadi. Qayta urinib ko'ring.", ru: "Не удалось удалить правило. Попробуйте ещё раз." },
  "Instagram didn't show your posts. Try again in a minute.": { uz: "Instagram postlaringizni ko'rsatmadi. Bir daqiqadan keyin qayta urinib ko'ring.", ru: "Instagram не показал ваши посты. Попробуйте через минуту." },
  "Instagram has signed you out. Connect it again in Integrations.": { uz: "Instagram hisobingizdan chiqarib yuborgan. Integratsiyalar bo'limida qaytadan ulang.", ru: "Instagram завершил ваш сеанс. Подключите его заново в разделе интеграций." },
}

/** Phrases with a value baked in; see the placeholders in dashboard-patterns.ts. */
export const patterns: [pattern: string, uz: string, ru: string][] = [
  ["{n} comments answered", "{0} ta izohga javob berildi", "Ответили на {0} {0:комментарий|комментария|комментариев}"],
  ["{n} people wrote back", "{0} kishi javob yozdi", "{0} {0:человек написал|человека написали|человек написали} в ответ"],
  ["One rule can have up to {n} words.", "Bitta qoidada ko'pi bilan {0} ta so'z bo'lishi mumkin.", "В одном правиле может быть до {0} слов."],
  ["You can have up to {n} rules.", "Ko'pi bilan {0} ta qoida bo'lishi mumkin.", "Можно создать до {0} правил."],
]
