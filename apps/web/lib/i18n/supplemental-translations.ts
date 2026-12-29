import { translations as channelTexts } from "./features/channel"
import { translations as saleTexts } from "./features/sale"
import { translations as couriersTexts } from "./features/couriers"
import { translations as reviewsTexts } from "./features/reviews"
import { translations as ownerBotTexts } from "./features/owner-bot"
import { translations as instantShopTexts } from "./features/instant-shop"
import { translations as autopilotTexts } from "./features/autopilot"
import { translations as loyaltyTexts } from "./features/loyalty"
import { translations as commentsTexts } from "./features/comments"
import { translations as productImportTexts } from "./features/product-import"
import { translations as voiceShopTexts } from "./features/voice-shop"
import { translations as workflowShopTexts } from "./features/workflow-shop"
import { translations as offersTexts } from "./features/offers"
import { translations as earningsTexts } from "./features/earnings"
import { translations as shopCheckoutTexts } from "./features/shop-checkout"
import { translations as homepage } from "./features/homepage"
import { translations as orderUpdates } from "./features/order-updates"
import { translations as ratingTranslations } from "./features/ratings"
import { translations as promoTranslations } from "./features/promos"
import { translations as customers } from "./features/customers"
import { translations as bookings } from "./features/bookings"
import { translations as widgetSettings } from "./features/widget-settings"
import { translations as catalogue } from "./features/catalogue"
import { translations as workflowCanvas } from "./features/workflow-canvas"
import { translations as tools } from "./features/tools"
import { translations as toolApps } from "./features/tool-apps"
import { translations as docs } from "./features/docs"

type TranslationValue = {
  uz: string
  ru: string
}

export const supplementalTranslations: Record<string, TranslationValue> = {
  ...orderUpdates,
  ...ratingTranslations,
  ...promoTranslations,
  ...bookings,
  ...widgetSettings,
  ...catalogue,
  ...workflowCanvas,
  ...tools,
  ...toolApps,
  "(optional)": {
    uz: "(ixtiyoriy)",
    ru: "(необязательно)",
  },
  "/month": {
    uz: "/oy",
    ru: "/мес.",
  },
  "A support workflow that does not split AI from people.": {
    uz: "AI va odamlarni ajratmaydigan qo'llab-quvvatlash workflowi.",
    ru: "Workflow поддержки, который не разделяет AI и людей.",
  },
  "AI ready": {
    uz: "AI tayyor",
    ru: "AI готов",
  },
  "AI replies": {
    uz: "AI javoblari",
    ru: "AI-ответы",
  },
  "AI resolved": {
    uz: "AI hal qildi",
    ru: "Решено AI",
  },
  "Answers with receipts": {
    uz: "Manbasi bor javoblar",
    ru: "Ответы с подтверждением",
  },
  "answer confidence": {
    uz: "javob ishonchi",
    ru: "уверенность ответа",
  },
  "Billing question": {
    uz: "Billing savoli",
    ru: "Вопрос по биллингу",
  },
  "Chat, voice, messaging, files, and human notes stay attached to the same customer record.":
    {
      uz: "Chat, ovoz, messenjerlar, fayllar va inson eslatmalari bir xil mijoz yozuviga biriktirilgan holda qoladi.",
      ru: "Чат, голос, мессенджеры, файлы и заметки людей остаются привязанными к одной записи клиента.",
    },
  "Create priority handoff": {
    uz: "Ustuvor uzatish yaratish",
    ru: "Создать приоритетную передачу",
  },
  "Every miss becomes signal": {
    uz: "Har bir o'tkazib yuborilgan holat signalga aylanadi",
    ru: "Каждый промах становится сигналом",
  },
  "For growing teams adding automation, customer memory, and more channels.": {
    uz: "Avtomatlashtirish, mijoz xotirasi va ko'proq kanallar qo'shayotgan o'sayotgan jamoalar uchun.",
    ru: "Для растущих команд, которые добавляют автоматизацию, память клиента и новые каналы.",
  },
  "For teams adding routing, voice, analytics, and memory.": {
    uz: "Marshrutlash, ovoz, analitika va xotira qo'shayotgan jamoalar uchun.",
    ru: "Для команд, добавляющих маршрутизацию, голос, аналитику и память.",
  },
  "For teams replacing a static chat widget with AI support.": {
    uz: "Statik chat vidjetini AI yordamiga almashtirayotgan jamoalar uchun.",
    ru: "Для команд, заменяющих статичный чат-виджет AI-поддержкой.",
  },
  "For teams replacing scattered chat widgets with one AI-ready support layer.":
    {
      uz: "Tarqoq chat vidjetlarini bitta AIga tayyor yordam qatlamiga almashtirayotgan jamoalar uchun.",
      ru: "Для команд, заменяющих разрозненные чат-виджеты единым слоем поддержки, готовым к AI.",
    },
  "For teams with deeper integrations or compliance needs.": {
    uz: "Chuqurroq integratsiyalar yoki compliance ehtiyojlari bor jamoalar uchun.",
    ru: "Для команд с более глубокими интеграциями или требованиями compliance.",
  },
  "For teams with deeper routing, compliance, or high-volume voice requirements.":
    {
      uz: "Chuqurroq marshrutlash, compliance yoki katta hajmdagi ovoz talablari bor jamoalar uchun.",
      ru: "Для команд с глубокой маршрутизацией, compliance или большими требованиями к голосовой поддержке.",
    },
  "From first message to better source material.": {
    uz: "Birinchi xabardan yaxshiroq manba materialigacha.",
    ru: "От первого сообщения к лучшим исходным материалам.",
  },
  "Human handoff rules": {
    uz: "Insonga uzatish qoidalari",
    ru: "Правила передачи человеку",
  },
  "Index docs, FAQs, websites, policies, and product details in minutes.": {
    uz: "Hujjatlar, FAQ, saytlar, siyosatlar va mahsulot tafsilotlarini daqiqalarda indekslang.",
    ru: "Индексируйте документы, FAQ, сайты, политики и детали продукта за минуты.",
  },
  "Intent, sentiment, account history, and confidence are scored.": {
    uz: "Niyat, kayfiyat, akkaunt tarixi va ishonch baholanadi.",
    ru: "Намерение, тональность, история аккаунта и уверенность получают оценку.",
  },
  "Judgment stays human": {
    uz: "Baho insonda qoladi",
    ru: "Суждение остается за человеком",
  },
  "Knowledge uploads": {
    uz: "Bilim yuklash",
    ru: "Загрузка знаний",
  },
  "live threads": {
    uz: "jonli mavzular",
    ru: "живые треды",
  },
  "Live call": {
    uz: "Jonli qo'ng'iroq",
    ru: "Живой звонок",
  },
  "Live chat": {
    uz: "Jonli chat",
    ru: "Живой чат",
  },
  "Live command": {
    uz: "Jonli boshqaruv",
    ru: "Команда онлайн",
  },
  "Login issue": {
    uz: "Kirish muammosi",
    ru: "Проблема входа",
  },
  "Managers see workload, AI quality, source gaps, and escalation health in the same field of view, so support improvement stops hiding inside individual threads.":
    {
      uz: "Menejerlar yuklama, AI sifati, manba bo'shliqlari va eskalatsiya holatini bir ko'rinishda ko'radi, shuning uchun qo'llab-quvvatlashni yaxshilash alohida mavzular ichida yashirinib qolmaydi.",
      ru: "Менеджеры видят нагрузку, качество AI, пробелы в источниках и состояние эскалаций в одном поле зрения, поэтому улучшение поддержки не прячется в отдельных тредах.",
    },
  "median first reply": {
    uz: "median birinchi javob",
    ru: "медиана первого ответа",
  },
  "Missing source": {
    uz: "Manba yetishmaydi",
    ru: "Нет источника",
  },
  "Need export invoice": {
    uz: "Hisob-fakturani eksport qilish kerak",
    ru: "Нужен экспорт счета",
  },
  "Needs human": {
    uz: "Inson kerak",
    ru: "Нужен человек",
  },
  "New gaps feed the knowledge base and routing rules.": {
    uz: "Yangi bo'shliqlar bilim bazasi va marshrutlash qoidalarini to'ldiradi.",
    ru: "Новые пробелы пополняют базу знаний и правила маршрутизации.",
  },
  "Notify team channel": {
    uz: "Jamoa kanaliga xabar berish",
    ru: "Уведомить командный канал",
  },
  "One customer timeline": {
    uz: "Bitta mijoz vaqt chizig'i",
    ru: "Одна хронология клиента",
  },
  "Open source gap": {
    uz: "Manba bo'shlig'ini ochish",
    ru: "Открыть пробел источника",
  },
  "Operating model": {
    uz: "Ishlash modeli",
    ru: "Операционная модель",
  },
  "Osonflow command layer": {
    uz: "Osonflow boshqaruv qatlami",
    ru: "Командный слой Osonflow",
  },
  "Osonflow is designed around the real support loop: capture the question, find trusted context, answer when confidence is high, and hand off with history when it is not.":
    {
      uz: "Osonflow haqiqiy yordam sikli atrofida yaratilgan: savolni ushlash, ishonchli kontekstni topish, ishonch yuqori bo'lsa javob berish va bo'lmasa tarix bilan birga insonga uzatish.",
      ru: "Osonflow создан вокруг реального цикла поддержки: принять вопрос, найти надежный контекст, ответить при высокой уверенности и передать с историей, если уверенности нет.",
    },
  "Owner: billing": {
    uz: "Egasi: billing",
    ru: "Владелец: биллинг",
  },
  "Owner: content": {
    uz: "Egasi: kontent",
    ru: "Владелец: контент",
  },
  "Owner: success": {
    uz: "Egasi: success",
    ru: "Владелец: success",
  },
  "Owner: support": {
    uz: "Egasi: yordam",
    ru: "Владелец: поддержка",
  },
  "Plan upgrade": {
    uz: "Tarifni yangilash",
    ru: "Апгрейд тарифа",
  },
  "Pricing that scales with support complexity.": {
    uz: "Qo'llab-quvvatlash murakkabligi bilan birga kengayadigan narxlar.",
    ru: "Цены, которые масштабируются вместе со сложностью поддержки.",
  },
  "Refund policy missing": {
    uz: "Refund siyosati yetishmaydi",
    ru: "Не хватает политики возврата",
  },
  "Resolve and learn": {
    uz: "Hal qiling va o'rganing",
    ru: "Решайте и обучайтесь",
  },
  "Resolve or route": {
    uz: "Hal qilish yoki yo'naltirish",
    ru: "Решить или направить",
  },
  "Review analytics, unanswered questions, sentiment, and saved support time.":
    {
      uz: "Analitika, javobsiz savollar, kayfiyat va tejalgan yordam vaqtini ko'rib chiqing.",
      ru: "Просматривайте аналитику, вопросы без ответа, тональность и сэкономленное время поддержки.",
    },
  "risk flags": {
    uz: "xavf belgilari",
    ru: "флаги риска",
  },
  "Route intents, draft AI answers, escalate sensitive work, and keep support workflows moving with Osonflow automation.":
    {
      uz: "Niyatlarni yo'naltiring, AI javoblarini tayyorlang, nozik ishlarni eskalatsiya qiling va Osonflow avtomatlashtirishi bilan yordam workflowlarini harakatda ushlang.",
      ru: "Маршрутизируйте намерения, готовьте AI-ответы, эскалируйте чувствительные задачи и поддерживайте workflow поддержки с автоматизацией Osonflow.",
    },
  "See the queue, the answer, and the fix in one place.": {
    uz: "Navbat, javob va tuzatishni bir joyda ko'ring.",
    ru: "Видьте очередь, ответ и исправление в одном месте.",
  },
  "Source-grounded replies": {
    uz: "Manbalarga tayangan javoblar",
    ru: "Ответы, основанные на источниках",
  },
  "Start realtime assistant": {
    uz: "Real vaqt yordamchisini boshlash",
    ru: "Запустить помощника реального времени",
  },
  "Start with the support surface you need today, then add automation, analytics, voice, and integrations as your queue grows.":
    {
      uz: "Bugun kerak bo'lgan qo'llab-quvvatlash yuzasidan boshlang, navbatingiz o'sgani sari avtomatlashtirish, analitika, ovoz va integratsiyalarni qo'shing.",
      ru: "Начните с поверхности поддержки, которая нужна сегодня, затем добавляйте автоматизацию, аналитику, голос и интеграции по мере роста очереди.",
    },
  "Teach the assistant": {
    uz: "Yordamchini o'rgating",
    ru: "Обучите помощника",
  },
  "The assistant drafts from your uploaded policies, pages, help articles, and product context.":
    {
      uz: "Yordamchi siz yuklagan siyosatlar, sahifalar, yordam maqolalari va mahsulot kontekstidan javob loyihasini tayyorlaydi.",
      ru: "Помощник готовит черновики на основе загруженных политик, страниц, статей помощи и контекста продукта.",
    },
  "The page is not a pile of channels. It is one routing system where every input gets understood, assigned, and improved.":
    {
      uz: "Sahifa kanallar uyumi emas. Bu har bir kirish tushuniladigan, biriktiriladigan va yaxshilanadigan bitta marshrutlash tizimi.",
      ru: "Страница не является кучей каналов. Это единая система маршрутизации, где каждый входящий сигнал понимается, назначается и улучшается.",
    },
  "Unanswered questions surface as source gaps, workflow ideas, and customer-risk patterns.":
    {
      uz: "Javobsiz savollar manba bo'shliqlari, workflow g'oyalari va mijoz xavfi naqshlari sifatida ko'rinadi.",
      ru: "Вопросы без ответа всплывают как пробелы в источниках, идеи workflow и паттерны клиентского риска.",
    },
  "Upgrade before renewal": {
    uz: "Yangilanishdan oldin tarifni oshirish",
    ru: "Апгрейд до продления",
  },
  "Urgent, sensitive, or low-confidence moments move to people with a clean brief.":
    {
      uz: "Shoshilinch, nozik yoki ishonchi past holatlar aniq brief bilan odamlarga o'tadi.",
      ru: "Срочные, чувствительные или низкоуверенные моменты переходят людям с чистым brief.",
    },
  "VIP account": {
    uz: "VIP akkaunt",
    ru: "VIP-аккаунт",
  },
  "Voice escalation": {
    uz: "Ovozli eskalatsiya",
    ru: "Голосовая эскалация",
  },
  "Voice-ready support": {
    uz: "Ovozga tayyor yordam",
    ru: "Поддержка, готовая к голосу",
  },
  "Website widget, voice, and messaging apps enter one queue.": {
    uz: "Sayt vidjeti, ovoz va messenjerlar bitta navbatga tushadi.",
    ru: "Виджет сайта, голос и мессенджеры попадают в одну очередь.",
  },
  "Connect your widget, AI voice, knowledge base, and human queue into one operating layer that answers quickly and routes the moments that need judgment.":
    {
      uz: "Vidjet, AI ovoz, bilim bazasi va inson navbatini tez javob beradigan hamda baho talab qiladigan vaziyatlarni yo'naltiradigan bitta operatsion qatlamga ulang.",
      ru: "Соедините виджет, AI-голос, базу знаний и очередь людей в один операционный слой, который быстро отвечает и маршрутизирует моменты, требующие суждения.",
    },
  Docs: {
    uz: "Hujjatlar",
    ru: "Документы",
  },
  faster: {
    uz: "tezroq",
    ru: "быстрее",
  },
  Gaps: {
    uz: "Bo'shliqlar",
    ru: "Пробелы",
  },
  gaps: {
    uz: "bo'shliqlar",
    ru: "пробелы",
  },
  Human: {
    uz: "Inson",
    ru: "Человек",
  },
  "Hi, can I change my plan and keep the same billing cycle?": {
    uz: "Salom, tarifimni o'zgartirib, shu billing davrini saqlab qola olamanmi?",
    ru: "Здравствуйте, могу ли я сменить тариф и сохранить тот же платежный цикл?",
  },
  Improve: {
    uz: "Yaxshilash",
    ru: "Улучшить",
  },
  "AI support desk for live customer work": {
    uz: "Jonli mijoz ishlari uchun AI yordam deski",
    ru: "AI-служба поддержки для живой работы с клиентами",
  },
  New: {
    uz: "Yangi",
    ru: "Новое",
  },
  "Osonflow AI support desk": {
    uz: "Osonflow AI yordam deski",
    ru: "AI-служба поддержки Osonflow",
  },
  "Payment failed": {
    uz: "To'lov amalga oshmadi",
    ru: "Платеж не прошел",
  },
  Plans: {
    uz: "Tariflar",
    ru: "Тарифы",
  },
  "Ready when your queue is": {
    uz: "Navbatingiz tayyor bo'lganda tayyor",
    ru: "Готово, когда готова ваша очередь",
  },
  "Resolution trend": {
    uz: "Hal qilish tendensiyasi",
    ru: "Тренд решений",
  },
  "AI, human, and source-gap outcomes": {
    uz: "AI, inson va manba bo'shlig'i natijalari",
    ru: "Итоги AI, людей и пробелов источников",
  },
  Action: {
    uz: "Amal",
    ru: "Действие",
  },
  Owner: {
    uz: "Egasi",
    ru: "Владелец",
  },
  Risk: {
    uz: "Xavf",
    ru: "Риск",
  },
  Routing: {
    uz: "Marshrutlash",
    ru: "Маршрутизация",
  },
  Sent: {
    uz: "Yuborildi",
    ru: "Отправлено",
  },
  "See the product": {
    uz: "Mahsulotni ko'rish",
    ru: "Смотреть продукт",
  },
  "The support stack your customers already touch, pulled into one view.": {
    uz: "Mijozlaringiz allaqachon ishlatayotgan yordam steki bitta ko'rinishga yig'ilgan.",
    ru: "Стек поддержки, с которым клиенты уже взаимодействуют, собран в один вид.",
  },
  "Yes. The cycle stays the same and the difference is prorated automatically.":
    {
      uz: "Ha. Davr o'zgarmaydi va farq avtomatik ravishda proporsional hisoblanadi.",
      ru: "Да. Цикл остается прежним, а разница автоматически пересчитывается пропорционально.",
    },
  "Send upgrade link, mention prorated billing, and monitor the account if payment fails.":
    {
      uz: "Yangilash havolasini yuboring, proporsional billingni ayting va to'lov amalga oshmasa akkauntni kuzating.",
      ru: "Отправьте ссылку на апгрейд, упомяните пропорциональный расчет и отслеживайте аккаунт при сбое платежа.",
    },
  Understand: {
    uz: "Tushunish",
    ru: "Понять",
  },
  "View plans": {
    uz: "Tariflarni ko'rish",
    ru: "Смотреть тарифы",
  },
  Now: {
    uz: "Hozir",
    ru: "Сейчас",
  },
  "← Click to open chat": {
    uz: "← Chatni ochish uchun bosing",
    ru: "← Нажмите, чтобы открыть чат",
  },
  "↑↓ navigate": {
    uz: "↑↓ harakatlanish",
    ru: "↑↓ навигация",
  },
  "18 online": {
    uz: "18 onlayn",
    ru: "18 онлайн",
  },
  "24/7 dedicated support": {
    uz: "24/7 alohida yordam",
    ru: "Выделенная поддержка 24/7",
  },
  "Accepted formats:": {
    uz: "Qabul qilinadigan formatlar:",
    ru: "Поддерживаемые форматы:",
  },
  "Access Token": {
    uz: "Kirish tokeni",
    ru: "Токен доступа",
  },
  "Active destinations": {
    uz: "Faol manzillar",
    ru: "Активные назначения",
  },
  "Add customer-owned provider keys for this organization. When a key is saved, premium AI features use it instead of the workspace default credential.":
    {
      uz: "Bu tashkilot uchun mijozga tegishli provayder kalitlarini qo'shing. Kalit saqlanganda premium AI imkoniyatlari workspace standart credentiali o'rniga undan foydalanadi.",
      ru: "Добавьте ключи провайдера, принадлежащие клиенту, для этой организации. После сохранения ключа премиум AI-функции используют его вместо учетных данных workspace по умолчанию.",
    },
  "Add First Source": {
    uz: "Birinchi manbani qo'shish",
    ru: "Добавить первый источник",
  },
  "Add Knowledge Source": {
    uz: "Bilim manbasini qo'shish",
    ru: "Добавить источник знаний",
  },
  "Add Source": {
    uz: "Manba qo'shish",
    ru: "Добавить источник",
  },
  "Add your BotFather token and route Telegram chats into the Osonflow inbox.":
    {
      uz: "BotFather tokeningizni qo'shing va Telegram chatlarini Osonflow inboxiga yo'naltiring.",
      ru: "Добавьте токен BotFather и направляйте Telegram-чаты в inbox Osonflow.",
    },
  "AI answer cache": {
    uz: "AI javoblari keshi",
    ru: "Кеш AI-ответов",
  },
  "AI Assistants": {
    uz: "AI yordamchilari",
    ru: "AI-помощники",
  },
  "AI performance analytics": {
    uz: "AI ishlashi analitikasi",
    ru: "Аналитика работы AI",
  },
  "AI resolution rate": {
    uz: "AI hal qilish darajasi",
    ru: "Доля решений AI",
  },
  "AI Voicechat": {
    uz: "AI ovozli chat",
    ru: "AI-голосовой чат",
  },
  "analyzed conversations": {
    uz: "tahlil qilingan suhbatlar",
    ru: "проанализированных диалогов",
  },
  "API keys": {
    uz: "API kalitlari",
    ru: "API-ключи",
  },

  "Ask a question your widget should answer. The result is grounded in indexed sources and scored by support strength.":
    {
      uz: "Vidjetingiz javob berishi kerak bo'lgan savolni yozing. Natija indekslangan manbalarga tayangan holda beriladi va yordam kuchi bo'yicha baholanadi.",
      ru: "Задайте вопрос, на который должен отвечать виджет. Результат будет основан на индексированных источниках и оценен по силе поддержки.",
    },
  "Assign to me": {
    uz: "Menga biriktirish",
    ru: "Назначить мне",
  },
  "Assigned to you": {
    uz: "Sizga biriktirilgan",
    ru: "Назначено вам",
  },
  "Auto-save on": {
    uz: "Avto-saqlash yoqilgan",
    ru: "Автосохранение включено",
  },
  "Avg. human response": {
    uz: "O'rtacha inson javobi",
    ru: "Средний ответ человека",
  },
  "Cancel edit": {
    uz: "Tahrirni bekor qilish",
    ru: "Отменить редактирование",
  },
  Category: {
    uz: "Kategoriya",
    ru: "Категория",
  },
  "Category (optional)": {
    uz: "Kategoriya (ixtiyoriy)",
    ru: "Категория (необязательно)",
  },
  "Channel status": {
    uz: "Kanal holati",
    ru: "Статус канала",
  },
  "Chat History Download": {
    uz: "Chat tarixini yuklab olish",
    ru: "Скачивание истории чата",
  },
  "Chat ID": {
    uz: "Chat ID",
    ru: "ID чата",
  },
  "Chat Response Model": {
    uz: "Chat javob modeli",
    ru: "Модель ответа в чате",
  },
  "Choose a voicechat from the left to review the full AI transcript.": {
    uz: "To'liq AI transkriptini ko'rish uchun chapdan ovozli chatni tanlang.",
    ru: "Выберите голосовой чат слева, чтобы просмотреть полный AI-транскрипт.",
  },
  "Choose from the current documented Gemini Live model options.": {
    uz: "Hozirgi hujjatlashtirilgan Gemini Live model variantlaridan tanlang.",
    ru: "Выберите из текущих документированных вариантов моделей Gemini Live.",
  },
  "Choose from the documented OpenAI Realtime model aliases and snapshots.": {
    uz: "Hujjatlangan OpenAI Realtime model aliaslari va snapshotlaridan tanlang.",
    ru: "Выберите из документированных алиасов и snapshot моделей OpenAI Realtime.",
  },
  "Choose the plan that's right for you": {
    uz: "Sizga mos tarifni tanlang",
    ru: "Выберите подходящий тариф",
  },
  "Choose the plan that&apos;s right for you": {
    uz: "Sizga mos tarifni tanlang",
    ru: "Выберите подходящий тариф",
  },
  "Choose which help cards appear on Home, then manage the full topic and article library below.":
    {
      uz: "Home ekranida qaysi yordam kartalari ko'rinishini tanlang, keyin pastda to'liq mavzu va maqola kutubxonasini boshqaring.",
      ru: "Выберите, какие карточки помощи показывать на Home, затем управляйте полной библиотекой тем и статей ниже.",
    },
  "Clear cache": {
    uz: "Keshni tozalash",
    ru: "Очистить кеш",
  },
  "Clear delivery history?": {
    uz: "Yetkazish tarixini tozalaysizmi?",
    ru: "Очистить историю доставок?",
  },
  "Clear history": {
    uz: "Tarixni tozalash",
    ru: "Очистить историю",
  },
  "Connect a bot to receive Telegram chats in Osonflow.": {
    uz: "Telegram chatlarini Osonflowda qabul qilish uchun bot ulang.",
    ru: "Подключите бота, чтобы получать Telegram-чаты в Osonflow.",
  },
  "Connect a platform or custom endpoint to receive live events.": {
    uz: "Jonli hodisalarni olish uchun platforma yoki maxsus endpoint ulang.",
    ru: "Подключите платформу или кастомный endpoint для получения live-событий.",
  },
  "Connect Telegram": {
    uz: "Telegramni ulash",
    ru: "Подключить Telegram",
  },
  "Connect Telegram Bot": {
    uz: "Telegram botni ulash",
    ru: "Подключить Telegram-бота",
  },

  "Connect your": {
    uz: "Ulang:",
    ru: "Подключите",
  },
  Connected: {
    uz: "Ulangan",
    ru: "Подключено",
  },
  "Connecting...": {
    uz: "Ulanmoqda...",
    ru: "Подключение...",
  },
  "Conversation not found.": {
    uz: "Suhbat topilmadi.",
    ru: "Диалог не найден.",
  },
  "Copied!": {
    uz: "Nusxalandi!",
    ru: "Скопировано!",
  },
  "Copy Link": {
    uz: "Havolani nusxalash",
    ru: "Копировать ссылку",
  },
  "Copy snippet": {
    uz: "Snippetni nusxalash",
    ru: "Копировать сниппет",
  },
  "Create Webhook Destination": {
    uz: "Webhook manzilini yaratish",
    ru: "Создать назначение webhook",
  },
  "Create your first webhook on the left.": {
    uz: "Birinchi webhookni chap tomonda yarating.",
    ru: "Создайте первый webhook слева.",
  },
  "Creating...": {
    uz: "Yaratilmoqda...",
    ru: "Создание...",
  },
  "Custom source title": {
    uz: "Maxsus manba sarlavhasi",
    ru: "Кастомное название источника",
  },
  "Customer messages become support conversations.": {
    uz: "Mijoz xabarlari qo'llab-quvvatlash suhbatlariga aylanadi.",
    ru: "Сообщения клиентов становятся диалогами поддержки.",
  },
  "Delete knowledge source?": {
    uz: "Bilim manbasi o'chirilsinmi?",
    ru: "Удалить источник знаний?",
  },
  "Deleting…": {
    uz: "O'chirilmoqda...",
    ru: "Удаление...",
  },
  "Deliveries appear here after your first webhook fires.": {
    uz: "Birinchi webhook ishga tushgandan keyin yetkazishlar shu yerda ko'rinadi.",
    ru: "Доставки появятся здесь после первого срабатывания webhook.",
  },
  "Delivery history": {
    uz: "Yetkazish tarixi",
    ru: "История доставок",
  },
  "delivery log": {
    uz: "yetkazish jurnali",
    ru: "журнал доставки",
  },
  "Destination Type": {
    uz: "Manzil turi",
    ru: "Тип назначения",
  },
  "Destination URL is required": {
    uz: "Manzil URLi kerak",
    ru: "URL назначения обязателен",
  },
  Disconnect: {
    uz: "Uzish",
    ru: "Отключить",
  },
  "Disconnect Telegram": {
    uz: "Telegramni uzish",
    ru: "Отключить Telegram",
  },

  Done: {
    uz: "Tayyor",
    ru: "Готово",
  },
  Draft: {
    uz: "Qoralama",
    ru: "Черновик",
  },
  "Draft saved": {
    uz: "Qoralama saqlandi",
    ru: "Черновик сохранен",
  },
  Edit: {
    uz: "Tahrirlash",
    ru: "Редактировать",
  },
  "Embed preview link copied": {
    uz: "Preview havolasi nusxalandi",
    ru: "Ссылка предпросмотра скопирована",
  },
  "Embed source and launcher placement.": {
    uz: "Embed manbasi va launcher joylashuvi.",
    ru: "Источник embed и расположение launcher.",
  },
  "Enable Gemini Live": {
    uz: "Gemini Liveni yoqish",
    ru: "Включить Gemini Live",
  },
  "Enable OpenAI voice": {
    uz: "OpenAI ovozini yoqish",
    ru: "Включить голос OpenAI",
  },

  "Enter an API key first": {
    uz: "Avval API kalit kiriting",
    ru: "Сначала введите API-ключ",
  },
  "Enter insert": {
    uz: "Enter kiritadi",
    ru: "Enter вставляет",
  },
  "Escalation rate": {
    uz: "Eskalatsiya darajasi",
    ru: "Доля эскалаций",
  },
  "Event destination": {
    uz: "Hodisa manzili",
    ru: "Назначение события",
  },
  "Event log": {
    uz: "Hodisa jurnali",
    ru: "Журнал событий",
  },
  Events: {
    uz: "Hodisalar",
    ru: "События",
  },
  "Failed to clear delivery history": {
    uz: "Yetkazish tarixini tozalab bo'lmadi",
    ru: "Не удалось очистить историю доставок",
  },
  "Failed to connect Telegram bot": {
    uz: "Telegram botni ulab bo'lmadi",
    ru: "Не удалось подключить Telegram-бота",
  },
  "Failed to create webhook destination": {
    uz: "Webhook manzilini yaratib bo'lmadi",
    ru: "Не удалось создать назначение webhook",
  },
  "Failed to delete saved reply": {
    uz: "Saqlangan javobni o'chirib bo'lmadi",
    ru: "Не удалось удалить сохраненный ответ",
  },
  "Failed to delete. Please try again.": {
    uz: "O'chirib bo'lmadi. Qayta urinib ko'ring.",
    ru: "Не удалось удалить. Попробуйте еще раз.",
  },
  "Failed to disconnect Telegram bot": {
    uz: "Telegram botni uzib bo'lmadi",
    ru: "Не удалось отключить Telegram-бота",
  },
  "Failed to fetch assistants": {
    uz: "Yordamchilarni olib bo'lmadi",
    ru: "Не удалось получить помощников",
  },
  "Failed to fetch phone numbers": {
    uz: "Telefon raqamlarini olib bo'lmadi",
    ru: "Не удалось получить номера телефонов",
  },
  "Failed to remove webhook destination": {
    uz: "Webhook manzilini olib tashlab bo'lmadi",
    ru: "Не удалось удалить назначение webhook",
  },
  "Failed to rotate signing secret": {
    uz: "Imzolash sirini almashtirib bo'lmadi",
    ru: "Не удалось обновить секрет подписи",
  },
  "Failed to save reply template": {
    uz: "Javob shablonini saqlab bo'lmadi",
    ru: "Не удалось сохранить шаблон ответа",
  },
  "Failed to update assignment": {
    uz: "Biriktirishni yangilab bo'lmadi",
    ru: "Не удалось обновить назначение",
  },
  "Failed to update webhook destination": {
    uz: "Webhook manzilini yangilab bo'lmadi",
    ru: "Не удалось обновить назначение webhook",
  },
  "File Upload": {
    uz: "Fayl yuklash",
    ru: "Загрузка файла",
  },
  "File uploaded and indexed successfully.": {
    uz: "Fayl yuklandi va muvaffaqiyatli indekslandi.",
    ru: "Файл загружен и успешно индексирован.",
  },
  Filename: {
    uz: "Fayl nomi",
    ru: "Имя файла",
  },
  "First Message": {
    uz: "Birinchi xabar",
    ru: "Первое сообщение",
  },
  "Gemini API key": {
    uz: "Gemini API kaliti",
    ru: "API-ключ Gemini",
  },
  "Gemini Live Voice": {
    uz: "Gemini Live ovozi",
    ru: "Голос Gemini Live",
  },
  "Generated snippet": {
    uz: "Yaratilgan snippet",
    ru: "Сгенерированный сниппет",
  },
  "Get dedicated business lines": {
    uz: "Alohida biznes liniyalarni oling",
    ru: "Получите выделенные бизнес-линии",
  },
  "Getting started": {
    uz: "Boshlash",
    ru: "Начало работы",
  },
  "Greeting Message": {
    uz: "Salomlashuv xabari",
    ru: "Приветственное сообщение",
  },
  "Header Gradient": {
    uz: "Header gradienti",
    ru: "Градиент заголовка",
  },
  "Help Center": {
    uz: "Yordam markazi",
    ru: "Справочный центр",
  },
  "Help Center is removed": {
    uz: "Yordam markazi olib tashlangan",
    ru: "Справочный центр удален",
  },
  "Help Topics and Articles": {
    uz: "Yordam mavzulari va maqolalar",
    ru: "Темы и статьи справки",
  },
  "Hi {{name}}, here is your reset link...": {
    uz: "Salom {{name}}, mana tiklash havolangiz...",
    ru: "Здравствуйте, {{name}}, вот ваша ссылка для сброса...",
  },
  "Hide the Help button, search entry, and help cards without deleting topics or articles.":
    {
      uz: "Mavzular yoki maqolalarni o'chirmasdan Help tugmasi, qidiruv va yordam kartalarini yashiring.",
      ru: "Скройте кнопку Help, поиск и карточки помощи, не удаляя темы или статьи.",
    },
  "Human time saved": {
    uz: "Tejalgan inson vaqti",
    ru: "Сэкономленное время людей",
  },
  "Includes your organization ID and launcher position.": {
    uz: "Tashkilot IDingiz va launcher joylashuvini o'z ichiga oladi.",
    ru: "Включает ID организации и позицию launcher.",
  },
  Indexed: {
    uz: "Indekslangan",
    ru: "Индексировано",
  },
  "Insights will appear after new chat or voice conversations.": {
    uz: "Yangi chat yoki ovozli suhbatlardan keyin insightlar ko'rinadi.",
    ru: "Инсайты появятся после новых чат- или голосовых диалогов.",
  },
  "Install target": {
    uz: "O'rnatish nishoni",
    ru: "Цель установки",
  },
  "Install the widget, generate embed code, and manage event destinations.": {
    uz: "Vidjetni o'rnating, embed kod yarating va hodisa manzillarini boshqaring.",
    ru: "Установите виджет, сгенерируйте embed-код и управляйте назначениями событий.",
  },
  "is stored securely per organization and is not included in widget drafts or published settings versions.":
    {
      uz: "tashkilot bo'yicha xavfsiz saqlanadi va vidjet qoralamalari yoki chop etilgan sozlamalar versiyalariga kiritilmaydi.",
      ru: "безопасно хранится на уровне организации и не включается в черновики виджета или опубликованные версии настроек.",
    },
  "Keep it": {
    uz: "Qoldirish",
    ru: "Оставить",
  },

  "Last activity": {
    uz: "Oxirgi faollik",
    ru: "Последняя активность",
  },
  "Last published": {
    uz: "Oxirgi chop etilgan",
    ru: "Последняя публикация",
  },
  "Last seen": {
    uz: "Oxirgi ko'rilgan",
    ru: "Последний визит",
  },
  "Last used": {
    uz: "Oxirgi ishlatilgan",
    ru: "Последнее использование",
  },
  "Launcher Color": {
    uz: "Launcher rangi",
    ru: "Цвет launcher",
  },
  "Launcher Label": {
    uz: "Launcher yorlig'i",
    ru: "Текст launcher",
  },
  "Launcher Position": {
    uz: "Launcher joylashuvi",
    ru: "Позиция launcher",
  },
  "Launcher standalone": {
    uz: "Launcher alohida",
    ru: "Launcher отдельно",
  },
  Library: {
    uz: "Kutubxona",
    ru: "Библиотека",
  },
  "Live model": {
    uz: "Live model",
    ru: "Live-модель",
  },
  "Load more": {
    uz: "Ko'proq yuklash",
    ru: "Загрузить еще",
  },
  "Loading assistants...": {
    uz: "Yordamchilar yuklanmoqda...",
    ru: "Помощники загружаются...",
  },
  "Loading organization members...": {
    uz: "Tashkilot a'zolari yuklanmoqda...",
    ru: "Участники организации загружаются...",
  },
  "Loading phone numbers...": {
    uz: "Telefon raqamlari yuklanmoqda...",
    ru: "Номера телефонов загружаются...",
  },
  "Loading preview…": {
    uz: "Preview yuklanmoqda...",
    ru: "Предпросмотр загружается...",
  },
  "Loading your widget settings...": {
    uz: "Vidjet sozlamalaringiz yuklanmoqda...",
    ru: "Настройки виджета загружаются...",
  },
  "Manage and toggle your connected endpoints.": {
    uz: "Ulangan endpointlarni boshqaring va yoqib-o'chiring.",
    ru: "Управляйте подключенными endpoint и переключайте их.",
  },
  "Manage documents and websites powering your AI assistant.": {
    uz: "AI yordamchingizni quvvatlaydigan hujjatlar va saytlarni boshqaring.",
    ru: "Управляйте документами и сайтами, питающими AI-помощника.",
  },
  "Manage the chat widget, launcher, voice settings, and publish workflow from a cleaner control surface.":
    {
      uz: "Chat vidjeti, launcher, ovoz sozlamalari va publish workflowini tozaroq boshqaruv yuzasidan boshqaring.",
      ru: "Управляйте чат-виджетом, launcher, голосовыми настройками и workflow публикации из более чистого интерфейса.",
    },
  "Manage your phone numbers and ai assistants": {
    uz: "Telefon raqamlaringiz va AI yordamchilaringizni boshqaring",
    ru: "Управляйте номерами телефонов и AI-помощниками",
  },
  "Mark as escalated": {
    uz: "Eskalatsiya qilingan deb belgilash",
    ru: "Отметить как эскалированное",
  },
  "Mark as resolved": {
    uz: "Hal qilingan deb belgilash",
    ru: "Отметить как решенное",
  },
  "Mark as unresolved": {
    uz: "Hal qilinmagan deb belgilash",
    ru: "Отметить как нерешенное",
  },
  "Memories will build automatically from new chat and voice conversations.": {
    uz: "Xotiralar yangi chat va ovozli suhbatlardan avtomatik shakllanadi.",
    ru: "Память будет автоматически формироваться из новых чат- и голосовых диалогов.",
  },
  "Memory-rich customer support": {
    uz: "Xotiraga boy mijoz yordami",
    ru: "Поддержка клиентов с богатой памятью",
  },
  "Message is required": {
    uz: "Xabar kerak",
    ru: "Сообщение обязательно",
  },
  "Mobile preview": {
    uz: "Mobil preview",
    ru: "Мобильный предпросмотр",
  },
  "Most common unanswered questions": {
    uz: "Eng ko'p javobsiz qolgan savollar",
    ru: "Самые частые вопросы без ответа",
  },
  Name: {
    uz: "Nomi",
    ru: "Имя",
  },
  "New destination": {
    uz: "Yangi manzil",
    ru: "Новое назначение",
  },
  "No AI voicechats yet": {
    uz: "Hali AI ovozli chatlar yo'q",
    ru: "AI-голосовых чатов пока нет",
  },
  "No assistants configured": {
    uz: "Yordamchilar sozlanmagan",
    ru: "Помощники не настроены",
  },
  "No conversation open": {
    uz: "Ochiq suhbat yo'q",
    ru: "Нет открытого диалога",
  },
  "No customer memory yet": {
    uz: "Hali mijoz xotirasi yo'q",
    ru: "Памяти клиента пока нет",
  },
  "No deliveries recorded": {
    uz: "Yetkazishlar qayd etilmagan",
    ru: "Доставки не записаны",
  },
  "No destinations yet": {
    uz: "Hali manzillar yo'q",
    ru: "Назначений пока нет",
  },
  "No help topics or articles": {
    uz: "Yordam mavzulari yoki maqolalar yo'q",
    ru: "Нет тем или статей справки",
  },
  "No intents classified yet.": {
    uz: "Hali niyatlar tasniflanmagan.",
    ru: "Намерения пока не классифицированы.",
  },
  "No knowledge sources yet": {
    uz: "Hali bilim manbalari yo'q",
    ru: "Источников знаний пока нет",
  },
  "No matches. Open Templates to create one.": {
    uz: "Mos javob yo'q. Yaratish uchun Templatesni oching.",
    ru: "Совпадений нет. Откройте Templates, чтобы создать.",
  },
  "No matching source chunks were found.": {
    uz: "Mos manba bo'laklari topilmadi.",
    ru: "Подходящие фрагменты источников не найдены.",
  },
  "No more items": {
    uz: "Boshqa element yo'q",
    ru: "Больше элементов нет",
  },
  "No organization members found.": {
    uz: "Tashkilot a'zolari topilmadi.",
    ru: "Участники организации не найдены.",
  },
  "No phone numbers configured": {
    uz: "Telefon raqamlari sozlanmagan",
    ru: "Номера телефонов не настроены",
  },
  "No preview available for this document.": {
    uz: "Bu hujjat uchun preview mavjud emas.",
    ru: "Предпросмотр для этого документа недоступен.",
  },
  "No results found": {
    uz: "Natijalar topilmadi",
    ru: "Результаты не найдены",
  },
  "No saved replies yet.": {
    uz: "Hali saqlangan javoblar yo'q.",
    ru: "Сохраненных ответов пока нет.",
  },
  "No Telegram bot connected": {
    uz: "Telegram bot ulanmagan",
    ru: "Telegram-бот не подключен",
  },
  "No transcript messages yet": {
    uz: "Hali transkript xabarlari yo'q",
    ru: "Сообщений транскрипта пока нет",
  },
  "No transcript yet": {
    uz: "Hali transkript yo'q",
    ru: "Транскрипта пока нет",
  },
  "No unanswered knowledge gaps detected yet.": {
    uz: "Hali javobsiz bilim bo'shliqlari aniqlanmadi.",
    ru: "Пробелов знаний без ответа пока не обнаружено.",
  },
  None: {
    uz: "Yo'q",
    ru: "Нет",
  },
  "Notable facts": {
    uz: "Muhim faktlar",
    ru: "Важные факты",
  },
  "One bot per organization for now.": {
    uz: "Hozircha har bir tashkilot uchun bitta bot.",
    ru: "Пока один бот на организацию.",
  },
  "Open & Close Animation": {
    uz: "Ochish va yopish animatsiyasi",
    ru: "Анимация открытия и закрытия",
  },
  "OpenAI API key": {
    uz: "OpenAI API kaliti",
    ru: "API-ключ OpenAI",
  },
  "OpenAI realtime and Gemini live transcripts will appear here.": {
    uz: "OpenAI realtime va Gemini live transkriptlari shu yerda ko'rinadi.",
    ru: "Транскрипты OpenAI realtime и Gemini live появятся здесь.",
  },
  "OpenAI Realtime Voice": {
    uz: "OpenAI Realtime ovozi",
    ru: "Голос OpenAI Realtime",
  },
  "Organization AI provider keys": {
    uz: "Tashkilot AI provayder kalitlari",
    ru: "Ключи AI-провайдеров организации",
  },
  "Organization ID not found": {
    uz: "Tashkilot ID topilmadi",
    ru: "ID организации не найден",
  },
  OS: {
    uz: "OS",
    ru: "ОС",
  },
  "Outbound calls": {
    uz: "Chiquvchi qo'ng'iroqlar",
    ru: "Исходящие звонки",
  },
  "Override default filename": {
    uz: "Standart fayl nomini almashtirish",
    ru: "Переопределить имя файла по умолчанию",
  },
  "Page URL": {
    uz: "Sahifa URLi",
    ru: "URL страницы",
  },
  Paused: {
    uz: "Pauzada",
    ru: "Приостановлено",
  },
  "Phone Number": {
    uz: "Telefon raqami",
    ru: "Номер телефона",
  },
  "Phone Number ID": {
    uz: "Telefon raqami IDsi",
    ru: "ID номера телефона",
  },
  "Phone number to display in the widget": {
    uz: "Vidjetda ko'rsatiladigan telefon raqami",
    ru: "Номер телефона для показа в виджете",
  },
  "Phone numbers": {
    uz: "Telefon raqamlari",
    ru: "Номера телефонов",
  },
  "Phone Numbers": {
    uz: "Telefon raqamlari",
    ru: "Номера телефонов",
  },
  "Pick a Clerk organization to share this canvas.": {
    uz: "Bu canvasni ulashish uchun Clerk tashkilotini tanlang.",
    ru: "Выберите организацию Clerk, чтобы поделиться этим холстом.",
  },
  "Pick the topics or direct articles shown on the widget Home screen.": {
    uz: "Vidjet Home ekranida ko'rsatiladigan mavzular yoki to'g'ridan-to'g'ri maqolalarni tanlang.",
    ru: "Выберите темы или прямые статьи, отображаемые на Home-экране виджета.",
  },
  "Pick your environment, then tune the generated embed snippet.": {
    uz: "Muhitingizni tanlang, keyin yaratilgan embed snippetni sozlang.",
    ru: "Выберите окружение, затем настройте сгенерированный embed-сниппет.",
  },
  Popular: {
    uz: "Ommabop",
    ru: "Популярное",
  },
  "Primary Color": {
    uz: "Asosiy rang",
    ru: "Основной цвет",
  },
  "Priority Support": {
    uz: "Ustuvor yordam",
    ru: "Приоритетная поддержка",
  },
  "Private API key is required": {
    uz: "Maxfiy API kalit kerak",
    ru: "Приватный API-ключ обязателен",
  },
  "Public API key is required": {
    uz: "Ommaviy API kalit kerak",
    ru: "Публичный API-ключ обязателен",
  },
  "Public page URL. We fetch and index its readable content automatically.": {
    uz: "Ommaviy sahifa URLi — o'qiladigan kontentni avtomatik olib indekslaymiz.",
    ru: "URL публичной страницы — мы автоматически получим и индексируем читаемый контент.",
  },
  "Publish an update to enable rollback.": {
    uz: "Rollbackni yoqish uchun yangilanishni chop eting.",
    ru: "Опубликуйте обновление, чтобы включить rollback.",
  },
  Published: {
    uz: "Chop etilgan",
    ru: "Опубликовано",
  },
  Question: {
    uz: "Savol",
    ru: "Вопрос",
  },
  "Quick reply chips to guide the first interaction": {
    uz: "Birinchi muloqotni yo'naltirish uchun tezkor javob chiplari",
    ru: "Чипы быстрых ответов для первого взаимодействия",
  },
  "Quick search": {
    uz: "Tez qidiruv",
    ru: "Быстрый поиск",
  },
  "Read only": {
    uz: "Faqat o'qish",
    ru: "Только чтение",
  },
  "Realtime model": {
    uz: "Realtime model",
    ru: "Realtime-модель",
  },
  "Recent history": {
    uz: "So'nggi tarix",
    ru: "Недавняя история",
  },
  "Recent intelligence": {
    uz: "So'nggi intelligence",
    ru: "Недавняя аналитика",
  },
  "Recent webhook dispatch attempts and their outcomes.": {
    uz: "So'nggi webhook yuborish urinishlari va natijalari.",
    ru: "Недавние попытки отправки webhook и их результаты.",
  },
  "Recipient Phone": {
    uz: "Qabul qiluvchi telefoni",
    ru: "Телефон получателя",
  },
  "Refresh library": {
    uz: "Kutubxonani yangilash",
    ru: "Обновить библиотеку",
  },
  "Remove all": {
    uz: "Hammasini olib tashlash",
    ru: "Удалить все",
  },
  "Remove topic": {
    uz: "Mavzuni olib tashlash",
    ru: "Удалить тему",
  },
  "Remove webhook destination?": {
    uz: "Webhook manzili olib tashlansinmi?",
    ru: "Удалить назначение webhook?",
  },
  "Reset filters": {
    uz: "Filtrlarni qayta o'rnatish",
    ru: "Сбросить фильтры",
  },
  "Reset to defaults": {
    uz: "Standartlarga qaytarish",
    ru: "Сбросить к значениям по умолчанию",
  },
  Resolution: {
    uz: "Yechim",
    ru: "Решение",
  },
  "Reused answers are cleared automatically when knowledge sources change.": {
    uz: "Bilim manbalari o'zgarganda qayta ishlatilgan javoblar avtomatik tozalanadi.",
    ru: "Повторно использованные ответы автоматически очищаются при изменении источников знаний.",
  },
  Rollback: {
    uz: "Rollback",
    ru: "Откат",
  },
  "Rotate Secret": {
    uz: "Sirni almashtirish",
    ru: "Обновить секрет",
  },
  "Saved replies": {
    uz: "Saqlangan javoblar",
    ru: "Сохраненные ответы",
  },
  "Saved Replies": {
    uz: "Saqlangan javoblar",
    ru: "Сохраненные ответы",
  },
  "Saved reply created": {
    uz: "Saqlangan javob yaratildi",
    ru: "Сохраненный ответ создан",
  },
  "Saved reply deleted": {
    uz: "Saqlangan javob o'chirildi",
    ru: "Сохраненный ответ удален",
  },
  "Saved reply updated": {
    uz: "Saqlangan javob yangilandi",
    ru: "Сохраненный ответ обновлен",
  },
  "Script URL": {
    uz: "Script URLi",
    ru: "URL скрипта",
  },
  "Search by name, type or category…": {
    uz: "Nomi, turi yoki kategoriya bo'yicha qidiring...",
    ru: "Ищите по имени, типу или категории...",
  },
  "Select a chat model": {
    uz: "Chat modelini tanlang",
    ru: "Выберите модель чата",
  },
  "Select a live model": {
    uz: "Live modelni tanlang",
    ru: "Выберите live-модель",
  },
  "Select a realtime model": {
    uz: "Realtime modelni tanlang",
    ru: "Выберите realtime-модель",
  },
  "Select a saved reply before sending": {
    uz: "Yuborishdan oldin saqlangan javobni tanlang",
    ru: "Выберите сохраненный ответ перед отправкой",
  },
  "Select a thread from the left panel to view messages and reply.": {
    uz: "Xabarlarni ko'rish va javob berish uchun chap paneldan mavzu tanlang.",
    ru: "Выберите диалог на левой панели, чтобы просмотреть сообщения и ответить.",
  },
  "Select a transcript": {
    uz: "Transkript tanlang",
    ru: "Выберите транскрипт",
  },
  "Select a version to rollback to": {
    uz: "Rollback qilinadigan versiyani tanlang",
    ru: "Выберите версию для отката",
  },
  "Select a voice": {
    uz: "Ovoz tanlang",
    ru: "Выберите голос",
  },
  "Select at least one event type": {
    uz: "Kamida bitta hodisa turini tanlang",
    ru: "Выберите хотя бы один тип события",
  },
  "Select position": {
    uz: "Joylashuvni tanlang",
    ru: "Выберите позицию",
  },
  "Select version": {
    uz: "Versiyani tanlang",
    ru: "Выберите версию",
  },
  "Selected version is invalid": {
    uz: "Tanlangan versiya noto'g'ri",
    ru: "Выбранная версия недействительна",
  },
  "Semantic entries": {
    uz: "Semantik yozuvlar",
    ru: "Семантические записи",
  },
  "Send Email": {
    uz: "Email yuborish",
    ru: "Отправить email",
  },
  "Set up voice calls for your chat widget": {
    uz: "Chat vidjetingiz uchun ovozli qo'ng'iroqlarni sozlang",
    ru: "Настройте голосовые звонки для чат-виджета",
  },
  "Setup & integrations": {
    uz: "Sozlash va integratsiyalar",
    ru: "Настройка и интеграции",
  },
  "Show Help Center in widget": {
    uz: "Vidjetda yordam markazini ko'rsatish",
    ru: "Показывать справочный центр в виджете",
  },
  "Show Powered By Footer": {
    uz: "Powered By footerini ko'rsatish",
    ru: "Показывать footer Powered By",
  },
  Shown: {
    uz: "Ko'rsatilgan",
    ru: "Показано",
  },
  "Signing Secret — save this now": {
    uz: "Imzolash siri — hozir saqlab qo'ying",
    ru: "Секрет подписи — сохраните сейчас",
  },
  Size: {
    uz: "Hajm",
    ru: "Размер",
  },
  "Source matches": {
    uz: "Manba mosliklari",
    ru: "Совпадения источников",
  },
  Started: {
    uz: "Boshlangan",
    ru: "Начато",
  },
  "System Prompt": {
    uz: "Tizim prompti",
    ru: "Системный промпт",
  },
  "Take over": {
    uz: "Nazoratni olish",
    ru: "Взять на себя",
  },
  "Team Collaboration": {
    uz: "Jamoaviy hamkorlik",
    ru: "Командная работа",
  },
  "Telegram Bot": {
    uz: "Telegram bot",
    ru: "Telegram-бот",
  },
  "Telegram bot channel": {
    uz: "Telegram bot kanali",
    ru: "Канал Telegram-бота",
  },
  "Telegram bot disconnected": {
    uz: "Telegram bot uzildi",
    ru: "Telegram-бот отключен",
  },
  "Telegram bot token is required": {
    uz: "Telegram bot tokeni kerak",
    ru: "Токен Telegram-бота обязателен",
  },
  "Telegram Config": {
    uz: "Telegram konfiguratsiyasi",
    ru: "Конфигурация Telegram",
  },
  "Telegram ID": {
    uz: "Telegram ID",
    ru: "Telegram ID",
  },
  "Telegram requires bot token and chat ID": {
    uz: "Telegram uchun bot tokeni va chat ID kerak",
    ru: "Для Telegram нужны токен бота и ID чата",
  },
  Templates: {
    uz: "Shablonlar",
    ru: "Шаблоны",
  },
  Test: {
    uz: "Sinash",
    ru: "Тест",
  },
  "Test knowledge accuracy": {
    uz: "Bilim aniqligini sinash",
    ru: "Проверить точность знаний",
  },
  "This feature requires a Pro subscription": {
    uz: "Bu imkoniyat Pro obunasini talab qiladi",
    ru: "Эта функция требует подписку Pro",
  },
  "This session was created before transcript lines were stored.": {
    uz: "Bu sessiya transkript qatorlari saqlanishidan oldin yaratilgan.",
    ru: "Эта сессия была создана до сохранения строк транскрипта.",
  },
  "This will permanently delete all": {
    uz: "Bu hammasini butunlay o'chiradi:",
    ru: "Это навсегда удалит все",
  },
  "This will permanently delete the": {
    uz: "Bu quyidagini butunlay o'chiradi:",
    ru: "Это навсегда удалит",
  },
  "This will permanently remove the source from your knowledge base and it will no longer be used by your AI assistant. This action cannot be undone.":
    {
      uz: "Bu manbani bilim bazangizdan butunlay olib tashlaydi va AI yordamchingiz undan boshqa foydalanmaydi. Bu amalni ortga qaytarib bo'lmaydi.",
      ru: "Это навсегда удалит источник из базы знаний, и AI-помощник больше не будет его использовать. Это действие нельзя отменить.",
    },
  "Title and message are required": {
    uz: "Sarlavha va xabar kerak",
    ru: "Заголовок и сообщение обязательны",
  },
  "Top intents": {
    uz: "Asosiy niyatlar",
    ru: "Главные намерения",
  },
  "Total sources": {
    uz: "Jami manbalar",
    ru: "Всего источников",
  },
  Transcript: {
    uz: "Transkript",
    ru: "Транскрипт",
  },
  "Trigger Events": {
    uz: "Trigger hodisalari",
    ru: "Триггерные события",
  },
  "Try a different name or category.": {
    uz: "Boshqa nom yoki kategoriyani sinab ko'ring.",
    ru: "Попробуйте другое имя или категорию.",
  },
  "Try a wider search or reset the filters.": {
    uz: "Kengroq qidiring yoki filtrlarni qayta o'rnating.",
    ru: "Попробуйте более широкий поиск или сбросьте фильтры.",
  },
  "Try searching by name, email, or message": {
    uz: "Nom, email yoki xabar bo'yicha qidiring",
    ru: "Попробуйте искать по имени, email или сообщению",
  },
  Type: {
    uz: "Turi",
    ru: "Тип",
  },
  "Type a message...": {
    uz: "Xabar yozing...",
    ru: "Введите сообщение...",
  },
  "Unable to clear AI answer cache": {
    uz: "AI javoblar keshini tozalab bo'lmadi",
    ru: "Не удалось очистить кеш AI-ответов",
  },
  "Unable to load document preview": {
    uz: "Hujjat previewini yuklab bo'lmadi",
    ru: "Не удалось загрузить предпросмотр документа",
  },
  "Unable to publish draft": {
    uz: "Qoralamani chop etib bo'lmadi",
    ru: "Не удалось опубликовать черновик",
  },
  "Unable to remove API key": {
    uz: "API kalitni olib tashlab bo'lmadi",
    ru: "Не удалось удалить API-ключ",
  },
  "Unable to rollback version": {
    uz: "Versiyani rollback qilib bo'lmadi",
    ru: "Не удалось откатить версию",
  },
  "Unable to save API key": {
    uz: "API kalitni saqlab bo'lmadi",
    ru: "Не удалось сохранить API-ключ",
  },
  "Unable to save draft": {
    uz: "Qoralamani saqlab bo'lmadi",
    ru: "Не удалось сохранить черновик",
  },
  "Unable to test the knowledge base": {
    uz: "Bilim bazasini sinab bo'lmadi",
    ru: "Не удалось проверить базу знаний",
  },
  Unpublished: {
    uz: "Chop etilmagan",
    ru: "Не опубликовано",
  },
  Unread: {
    uz: "O'qilmagan",
    ru: "Непрочитано",
  },
  unread: {
    uz: "o'qilmagan",
    ru: "непрочитано",
  },
  "Up to date": {
    uz: "Dolzarb",
    ru: "Актуально",
  },
  "Upgrade to Pro": {
    uz: "Proga o'tish",
    ru: "Перейти на Pro",
  },
  "Upload background": {
    uz: "Fon yuklash",
    ru: "Загрузить фон",
  },
  "Upload from device": {
    uz: "Qurilmadan yuklash",
    ru: "Загрузить с устройства",
  },
  "Uploaded image": {
    uz: "Yuklangan rasm",
    ru: "Загруженное изображение",
  },
  "Use these to improve your knowledge base.": {
    uz: "Bilim bazangizni yaxshilash uchun bulardan foydalaning.",
    ru: "Используйте это для улучшения базы знаний.",
  },
  Used: {
    uz: "Ishlatilgan",
    ru: "Использовано",
  },
  Username: {
    uz: "Foydalanuvchi nomi",
    ru: "Имя пользователя",
  },

  Vendor: {
    uz: "Vendor",
    ru: "Поставщик",
  },
  "Version history": {
    uz: "Versiya tarixi",
    ru: "История версий",
  },
  "View content": {
    uz: "Kontentni ko'rish",
    ru: "Просмотреть контент",
  },
  "Visual system": {
    uz: "Vizual tizim",
    ru: "Визуальная система",
  },
  "Voice Assistant": {
    uz: "Ovozli yordamchi",
    ru: "Голосовой помощник",
  },
  "Voice is required": {
    uz: "Ovoz kerak",
    ru: "Голос обязателен",
  },
  "Voice vs chat resolution": {
    uz: "Ovoz va chat yechimlari",
    ru: "Решения голосом и чатом",
  },
  "Web pages": {
    uz: "Veb sahifalar",
    ru: "Веб-страницы",
  },
  "Web voice calls": {
    uz: "Veb ovozli qo'ng'iroqlar",
    ru: "Голосовые веб-звонки",
  },
  "Webhook destination created": {
    uz: "Webhook manzili yaratildi",
    ru: "Назначение webhook создано",
  },
  "Webhook destination removed": {
    uz: "Webhook manzili olib tashlandi",
    ru: "Назначение webhook удалено",
  },
  "Website scraped and added to knowledge base.": {
    uz: "Sayt o'qildi va bilim bazasiga qo'shildi.",
    ru: "Сайт просканирован и добавлен в базу знаний.",
  },
  "Website URL": {
    uz: "Sayt URLi",
    ru: "URL сайта",
  },
  "What customers are asking for most often.": {
    uz: "Mijozlar eng ko'p nima so'rayotganini ko'rsatadi.",
    ru: "Что клиенты спрашивают чаще всего.",
  },
  "WhatsApp Config": {
    uz: "WhatsApp konfiguratsiyasi",
    ru: "Конфигурация WhatsApp",
  },
  "WhatsApp requires access token, phone number ID, and recipient": {
    uz: "WhatsApp uchun access token, telefon raqami IDsi va qabul qiluvchi kerak",
    ru: "Для WhatsApp нужны токен доступа, ID номера телефона и получатель",
  },
  "Widget configuration": {
    uz: "Vidjet konfiguratsiyasi",
    ru: "Конфигурация виджета",
  },
  "Widget settings": {
    uz: "Vidjet sozlamalari",
    ru: "Настройки виджета",
  },
  "Widget setup": {
    uz: "Vidjet sozlash",
    ru: "Настройка виджета",
  },
  "Your API keys are securely stored in your account.": {
    uz: "API kalitlaringiz akkauntingizda xavfsiz saqlanadi.",
    ru: "Ваши API-ключи безопасно хранятся в аккаунте.",
  },
  "A topic can have at most 50 articles": {
    uz: "Mavzuda ko'pi bilan 50 ta maqola bo'lishi mumkin",
    ru: "В теме может быть максимум 50 статей",
  },
  "Account help": {
    uz: "Akkount yordami",
    ru: "Помощь с аккаунтом",
  },
  "Add a button in the inspector.": {
    uz: "Inspectorda tugma qo'shing.",
    ru: "Добавьте кнопку в инспекторе.",
  },
  "Add a topic to enable Help in the widget again.": {
    uz: "Vidjetda Helpni qayta yoqish uchun mavzu qo'shing.",
    ru: "Добавьте тему, чтобы снова включить Help в виджете.",
  },
  "Add article": {
    uz: "Maqola qo'shish",
    ru: "Добавить статью",
  },
  "Add as many article rows as this topic needs.": {
    uz: "Bu mavzuga kerakli miqdorda maqola qatorlarini qo'shing.",
    ru: "Добавьте столько строк статей, сколько нужно этой теме.",
  },
  "Add at least one article": {
    uz: "Kamida bitta maqola qo'shing",
    ru: "Добавьте хотя бы одну статью",
  },
  "Add buttons in the inspector.": {
    uz: "Inspectorda tugmalar qo'shing.",
    ru: "Добавьте кнопки в инспекторе.",
  },
  "Add Comment": {
    uz: "Izoh qo'shish",
    ru: "Добавить комментарий",
  },
  "Add Home card": {
    uz: "Home kartasini qo'shish",
    ru: "Добавить карточку Home",
  },
  "Add nodes to run.": {
    uz: "Ishga tushirish uchun node qo'shing.",
    ru: "Добавьте узлы для запуска.",
  },
  "Add topic": {
    uz: "Mavzu qo'shish",
    ru: "Добавить тему",
  },
  "Add, remove, and format the full help center content.": {
    uz: "Yordam markazi kontentini to'liq qo'shing, olib tashlang va formatlang.",
    ru: "Добавляйте, удаляйте и форматируйте весь контент справочного центра.",
  },
  "Advanced analytics": {
    uz: "Kengaytirilgan analitika",
    ru: "Расширенная аналитика",
  },
  "AI confidence: 94%": {
    uz: "AI ishonchi: 94%",
    ru: "Уверенность AI: 94%",
  },
  "Apply label": {
    uz: "Yorliqni qo'llash",
    ru: "Применить метку",
  },
  "Article body": {
    uz: "Maqola matni",
    ru: "Текст статьи",
  },
  "Article body is required": {
    uz: "Maqola matni kerak",
    ru: "Текст статьи обязателен",
  },
  "Article Preview": {
    uz: "Maqola previewi",
    ru: "Превью статьи",
  },
  "Article preview is required": {
    uz: "Maqola previewi kerak",
    ru: "Превью статьи обязательно",
  },
  "Article Title": {
    uz: "Maqola sarlavhasi",
    ru: "Заголовок статьи",
  },
  "Article title is required": {
    uz: "Maqola sarlavhasi kerak",
    ru: "Заголовок статьи обязателен",
  },
  "Articles in this topic": {
    uz: "Bu mavzudagi maqolalar",
    ru: "Статьи в этой теме",
  },
  "Assistant Bubble": {
    uz: "Yordamchi pufagi",
    ru: "Пузырь помощника",
  },
  "Assistant message bubbles": {
    uz: "Yordamchi xabar pufaklari",
    ru: "Пузыри сообщений помощника",
  },
  "Assistant Name": {
    uz: "Yordamchi nomi",
    ru: "Имя помощника",
  },
  "Assistant name is required": {
    uz: "Yordamchi nomi kerak",
    ru: "Имя помощника обязательно",
  },
  "Assistant name must be at most 40 characters": {
    uz: "Yordamchi nomi ko'pi bilan 40 belgidan iborat bo'lishi kerak",
    ru: "Имя помощника должно быть не длиннее 40 символов",
  },
  "Automated customer outreach": {
    uz: "Avtomatlashtirilgan mijoz outreachi",
    ru: "Автоматизированная работа с клиентами",
  },
  "Awaiting button input.": {
    uz: "Tugma javobi kutilmoqda.",
    ru: "Ожидается ввод кнопкой.",
  },
  "Back to card": {
    uz: "Kartaga qaytish",
    ru: "Назад к карточке",
  },
  "Background Image": {
    uz: "Fon rasmi",
    ru: "Фоновое изображение",
  },
  "Background image uploaded": {
    uz: "Fon rasmi yuklandi",
    ru: "Фоновое изображение загружено",
  },
  "Balanced quality, speed, and cost": {
    uz: "Sifat, tezlik va narx muvozanati",
    ru: "Баланс качества, скорости и стоимости",
  },
  "Basic analytics": {
    uz: "Asosiy analitika",
    ru: "Базовая аналитика",
  },
  "Best quality for complex support answers": {
    uz: "Murakkab yordam javoblari uchun eng yaxshi sifat",
    ru: "Лучшее качество для сложных ответов поддержки",
  },
  "Billing and plans": {
    uz: "Billing va tariflar",
    ru: "Биллинг и тарифы",
  },
  "Block color": {
    uz: "Blok rangi",
    ru: "Цвет блока",
  },
  "Block color options": {
    uz: "Blok rangi variantlari",
    ru: "Варианты цвета блока",
  },
  "Block options": {
    uz: "Blok variantlari",
    ru: "Параметры блока",
  },
  "Block options menu": {
    uz: "Blok variantlari menyusi",
    ru: "Меню параметров блока",
  },
  Blue: {
    uz: "Ko'k",
    ru: "Синий",
  },
  blue: {
    uz: "ko'k",
    ru: "синий",
  },
  "Bot saved. Add a webhook base URL to receive messages.": {
    uz: "Bot saqlandi. Xabarlarni olish uchun webhook base URL qo'shing.",
    ru: "Бот сохранен. Добавьте базовый URL webhook, чтобы получать сообщения.",
  },
  "Bot Token": {
    uz: "Bot tokeni",
    ru: "Токен бота",
  },
  "Branch with clickable choices.": {
    uz: "Bosiladigan variantlar bilan tarmoqlanish.",
    ru: "Ветвление с кликабельными вариантами.",
  },
  "Brand Kit": {
    uz: "Brend to'plami",
    ru: "Бренд-кит",
  },
  Builder: {
    uz: "Builder",
    ru: "Конструктор",
  },
  "Bulleted list": {
    uz: "Markerli ro'yxat",
    ru: "Маркированный список",
  },
  "Buttons and highlights": {
    uz: "Tugmalar va ajratishlar",
    ru: "Кнопки и акценты",
  },
  "Cache hits": {
    uz: "Kesh hitlari",
    ru: "Попадания кеша",
  },
  "Cached answers": {
    uz: "Keshlangan javoblar",
    ru: "Кешированные ответы",
  },
  "Call forward": {
    uz: "Qo'ng'iroqni yo'naltirish",
    ru: "Переадресация звонка",
  },
  "Canvas actions": {
    uz: "Canvas amallari",
    ru: "Действия холста",
  },
  "Canvas navigation mode": {
    uz: "Canvas navigatsiya rejimi",
    ru: "Режим навигации холста",
  },
  Capture: {
    uz: "Ushlash",
    ru: "Захват",
  },
  "Card description tools": {
    uz: "Karta tavsifi vositalari",
    ru: "Инструменты описания карточки",
  },
  "Card image link": {
    uz: "Karta rasmi havolasi",
    ru: "Ссылка изображения карточки",
  },
  Carousel: {
    uz: "Karusel",
    ru: "Карусель",
  },
  Choice: {
    uz: "Tanlov",
    ru: "Выбор",
  },
  "Click and drag to pan the canvas. Zoom by scrolling the mouse wheel.": {
    uz: "Canvasni siljitish uchun bosib torting. Sichqoncha g'ildiragi bilan kattalashtiring.",
    ru: "Нажмите и перетащите, чтобы перемещать холст. Масштабируйте колесом мыши.",
  },
  "Close collaborators": {
    uz: "Hamkorlarni yopish",
    ru: "Закрыть участников",
  },
  "Close drawer": {
    uz: "Drawerni yopish",
    ru: "Закрыть панель",
  },
  Component: {
    uz: "Komponent",
    ru: "Компонент",
  },
  "Configure behavior, brand, launcher, and voice in one place.": {
    uz: "Xatti-harakat, brend, launcher va ovozni bir joyda sozlang.",
    ru: "Настраивайте поведение, бренд, launcher и голос в одном месте.",
  },
  "Configure the organization Gemini key from Integrations, then tune the live voice experience here.":
    {
      uz: "Integrationsdan tashkilot Gemini kalitini sozlang, keyin live ovoz tajribasini shu yerda moslang.",
      ru: "Настройте ключ Gemini организации в Integrations, затем настройте live-голос здесь.",
    },
  "Configure the organization OpenAI key from Integrations, then tune the voice experience here.":
    {
      uz: "Integrationsdan tashkilot OpenAI kalitini sozlang, keyin ovoz tajribasini shu yerda moslang.",
      ru: "Настройте ключ OpenAI организации в Integrations, затем настройте голосовой опыт здесь.",
    },
  "Connection actions": {
    uz: "Ulanish amallari",
    ru: "Действия соединения",
  },
  "Controls how the AI assistant behaves for customer conversations.": {
    uz: "AI yordamchining mijoz suhbatlaridagi xatti-harakatini boshqaradi.",
    ru: "Управляет поведением AI-помощника в клиентских диалогах.",
  },
  "Controls the assistant's spoken voice.": {
    uz: "Yordamchining gapiradigan ovozini boshqaradi.",
    ru: "Управляет голосом помощника.",
  },
  "Controls the assistant&apos;s spoken voice.": {
    uz: "Yordamchining gapiradigan ovozini boshqaradi.",
    ru: "Управляет голосом помощника.",
  },
  "Coordinate multiple AI workers mid-flow.": {
    uz: "Flow ichida bir nechta AI workerlarni muvofiqlashtiring.",
    ru: "Координируйте нескольких AI-воркеров внутри flow.",
  },
  "Create component": {
    uz: "Komponent yaratish",
    ru: "Создать компонент",
  },
  Crew: {
    uz: "Jamoa",
    ru: "Команда",
  },
  "Current default, fast and affordable": {
    uz: "Hozirgi standart, tez va tejamkor",
    ru: "Текущий стандарт, быстрый и доступный",
  },
  "Custom action": {
    uz: "Maxsus amal",
    ru: "Кастомное действие",
  },
  "Custom conversation flows": {
    uz: "Maxsus suhbat flowlari",
    ru: "Кастомные сценарии диалогов",
  },
  "Customer message bubbles": {
    uz: "Mijoz xabar pufaklari",
    ru: "Пузыри сообщений клиента",
  },
  "Dedicated onboarding": {
    uz: "Alohida onboarding",
    ru: "Выделенный онбординг",
  },
  "Default Suggestions": {
    uz: "Standart takliflar",
    ru: "Предложения по умолчанию",
  },
  Description: {
    uz: "Tavsif",
    ru: "Описание",
  },
  "Desktop preview": {
    uz: "Desktop preview",
    ru: "Предпросмотр desktop",
  },
  "Drag & drop image/GIF here. Or,": {
    uz: "Rasm/GIFni shu yerga tashlang. Yoki,",
    ru: "Перетащите изображение/GIF сюда. Или,",
  },
  Editor: {
    uz: "Editor",
    ru: "Редактор",
  },
  "Emit a custom action trace.": {
    uz: "Maxsus amal traceini chiqaring.",
    ru: "Создайте trace кастомного действия.",
  },
  "Enable or disable the powered-by text shown in the widget footer": {
    uz: "Vidjet footerida ko'rsatiladigan powered-by matnini yoqing yoki o'chiring",
    ru: "Включите или отключите текст powered-by в footer виджета",
  },
  "End the conversation.": {
    uz: "Suhbatni yakunlaydi.",
    ru: "Завершает разговор.",
  },
  "Enter button label, { to add variable": {
    uz: "Tugma yorlig'ini kiriting, o'zgaruvchi qo'shish uchun {",
    ru: "Введите текст кнопки, { для добавления переменной",
  },
  "Enter card description, { to add variable": {
    uz: "Karta tavsifini kiriting, o'zgaruvchi qo'shish uchun {",
    ru: "Введите описание карточки, { для добавления переменной",
  },
  "Enter card title, { to add variable": {
    uz: "Karta sarlavhasini kiriting, o'zgaruvchi qo'shish uchun {",
    ru: "Введите заголовок карточки, { для добавления переменной",
  },
  "Enter file URL or {variable}": {
    uz: "Fayl URLi yoki {variable} kiriting",
    ru: "Введите URL файла или {variable}",
  },
  "Enter image URL or {variable}": {
    uz: "Rasm URLi yoki {variable} kiriting",
    ru: "Введите URL изображения или {variable}",
  },
  "Enter message": {
    uz: "Xabar kiriting",
    ru: "Введите сообщение",
  },
  "Everything in Launch": {
    uz: "Launchdagi hamma narsa",
    ru: "Все из Launch",
  },
  "Execute a reusable function tool.": {
    uz: "Qayta ishlatiladigan function toolni ishga tushiring.",
    ru: "Выполните переиспользуемый function tool.",
  },
  Fade: {
    uz: "Fade",
    ru: "Затухание",
  },
  fade: {
    uz: "fade",
    ru: "затухание",
  },
  "Fast general-purpose support chat": {
    uz: "Tez umumiy maqsadli support chati",
    ru: "Быстрый универсальный чат поддержки",
  },
  "Fastest and lowest cost": {
    uz: "Eng tez va eng arzon",
    ru: "Самый быстрый и дешевый",
  },
  "Fastest GPT-4.1 option": {
    uz: "Eng tez GPT-4.1 varianti",
    ru: "Самый быстрый вариант GPT-4.1",
  },
  "Floating launcher button background": {
    uz: "Suzuvchi launcher tugmasi foni",
    ru: "Фон плавающей кнопки launcher",
  },
  "Footer displays as: Powered by": {
    uz: "Footer quyidagicha ko'rinadi: Powered by",
    ru: "Footer отображается как: Powered by",
  },
  "Formatting is applied directly in the editor, the same way customers will see it in the widget article.":
    {
      uz: "Formatlash bevosita editorda qo'llanadi, mijozlar vidjet maqolasida xuddi shunday ko'radi.",
      ru: "Форматирование применяется прямо в редакторе так, как клиенты увидят его в статье виджета.",
    },
  Function: {
    uz: "Funksiya",
    ru: "Функция",
  },
  "Generate one response with AI.": {
    uz: "AI bilan bitta javob yarating.",
    ru: "Сгенерируйте один ответ с AI.",
  },
  "Gradient end": {
    uz: "Gradient oxiri",
    ru: "Конец градиента",
  },
  "Gradient start": {
    uz: "Gradient boshlanishi",
    ru: "Начало градиента",
  },
  Green: {
    uz: "Yashil",
    ru: "Зеленый",
  },
  green: {
    uz: "yashil",
    ru: "зеленый",
  },
  "Greeting message is required": {
    uz: "Salomlashuv xabari kerak",
    ru: "Приветственное сообщение обязательно",
  },
  "Hand off to an agentic playbook with exit paths.": {
    uz: "Chiqish yo'llari bor agentic playbookka uzating.",
    ru: "Передайте в agentic playbook с путями выхода.",
  },
  Heading: {
    uz: "Sarlavha",
    ru: "Заголовок",
  },
  "Help center can have at most 30 topics": {
    uz: "Yordam markazida ko'pi bilan 30 ta mavzu bo'lishi mumkin",
    ru: "В справочном центре может быть максимум 30 тем",
  },
  "Home can show at most 12 cards": {
    uz: "Home ko'pi bilan 12 ta karta ko'rsatishi mumkin",
    ru: "Home может показывать максимум 12 карточек",
  },
  "How it works?": {
    uz: "Bu qanday ishlaydi?",
    ru: "Как это работает?",
  },
  "I cannot log in": {
    uz: "Kira olmayapman",
    ru: "Я не могу войти",
  },
  "Image link": {
    uz: "Rasm havolasi",
    ru: "Ссылка изображения",
  },
  "Image source": {
    uz: "Rasm manbasi",
    ru: "Источник изображения",
  },
  "Insert link": {
    uz: "Havola kiritish",
    ru: "Вставить ссылку",
  },
  "Label line": {
    uz: "Yorliq chizig'i",
    ru: "Линия метки",
  },
  "Launcher image uploaded": {
    uz: "Launcher rasmi yuklandi",
    ru: "Изображение launcher загружено",
  },
  "Launcher label is required": {
    uz: "Launcher yorlig'i kerak",
    ru: "Текст launcher обязателен",
  },
  "Launcher label must be at most 40 characters": {
    uz: "Launcher yorlig'i ko'pi bilan 40 belgidan iborat bo'lishi kerak",
    ru: "Текст launcher должен быть не длиннее 40 символов",
  },
  "Line color": {
    uz: "Chiziq rangi",
    ru: "Цвет линии",
  },
  "Line color options": {
    uz: "Chiziq rangi variantlari",
    ru: "Варианты цвета линии",
  },
  "Line label": {
    uz: "Chiziq yorlig'i",
    ru: "Метка линии",
  },
  "Location & Language": {
    uz: "Joylashuv va til",
    ru: "Местоположение и язык",
  },
  "Logo image uploaded": {
    uz: "Logo rasmi yuklandi",
    ru: "Логотип загружен",
  },
  "Make an HTTP request.": {
    uz: "HTTP so'rov yuboradi.",
    ru: "Отправляет HTTP-запрос.",
  },
  "Model is required": {
    uz: "Model kerak",
    ru: "Модель обязательна",
  },
  "Motion used when the embedded widget opens and closes": {
    uz: "Embed vidjet ochilib-yopilganda ishlatiladigan animatsiya",
    ru: "Анимация при открытии и закрытии embed-виджета",
  },
  Mouse: {
    uz: "Sichqoncha",
    ru: "Мышь",
  },
  "New block name": {
    uz: "Yangi blok nomi",
    ru: "Имя нового блока",
  },
  "No customer memory to export": {
    uz: "Eksport qilinadigan mijoz xotirasi yo'q",
    ru: "Нет памяти клиента для экспорта",
  },
  "No delivery history to clear": {
    uz: "Tozalanadigan yetkazish tarixi yo'q",
    ru: "Нет истории доставок для очистки",
  },
  "No saved reply matches this shortcut": {
    uz: "Bu shortcutga mos saqlangan javob yo'q",
    ru: "Нет сохраненного ответа для этого shortcut",
  },
  "Node id:": {
    uz: "Node ID:",
    ru: "ID узла:",
  },
  "Numbered list": {
    uz: "Raqamli ro'yxat",
    ru: "Нумерованный список",
  },
  Orange: {
    uz: "To'q sariq",
    ru: "Оранжевый",
  },
  orange: {
    uz: "to'q sariq",
    ru: "оранжевый",
  },
  "Organization collaborators": {
    uz: "Tashkilot hamkorlari",
    ru: "Участники организации",
  },
  "Pan the canvas by sliding two fingers on the trackpad. Zoom by pinching.": {
    uz: "Trackpadda ikki barmoq bilan siljitib canvasni harakatlantiring. Pinch bilan kattalashtiring.",
    ru: "Перемещайте холст двумя пальцами по trackpad. Масштабируйте щипком.",
  },
  "Password reset": {
    uz: "Parolni tiklash",
    ru: "Сброс пароля",
  },
  Paste: {
    uz: "Joylash",
    ru: "Вставить",
  },
  Playbook: {
    uz: "Playbook",
    ru: "Playbook",
  },
  "Please provide a valid HEX color (e.g. #1e3a8a)": {
    uz: "Yaroqli HEX rang kiriting (masalan, #1e3a8a)",
    ru: "Введите корректный HEX-цвет (например, #1e3a8a)",
  },
  Pop: {
    uz: "Pop",
    ru: "Pop",
  },
  pop: {
    uz: "pop",
    ru: "pop",
  },
  "Powered by text is required": {
    uz: "Powered by matni kerak",
    ru: "Текст Powered by обязателен",
  },
  "Powered by text must be at most 40 characters": {
    uz: "Powered by matni ko'pi bilan 40 belgidan iborat bo'lishi kerak",
    ru: "Текст Powered by должен быть не длиннее 40 символов",
  },
  "Previous intelligent reasoning model": {
    uz: "Oldingi aqlli reasoning modeli",
    ru: "Предыдущая интеллектуальная reasoning-модель",
  },
  "Primary color, header gradient, and message bubbles": {
    uz: "Asosiy rang, header gradienti va xabar pufaklari",
    ru: "Основной цвет, градиент заголовка и пузыри сообщений",
  },
  "Priority support": {
    uz: "Ustuvor yordam",
    ru: "Приоритетная поддержка",
  },
  Purple: {
    uz: "Binafsha",
    ru: "Фиолетовый",
  },
  purple: {
    uz: "binafsha",
    ru: "фиолетовый",
  },
  "Query the knowledge base.": {
    uz: "Bilim bazasidan so'rov qiling.",
    ru: "Запросите базу знаний.",
  },
  Quote: {
    uz: "Iqtibos",
    ru: "Цитата",
  },
  Release: {
    uz: "Reliz",
    ru: "Релиз",
  },
  "Return control to the top-level agent.": {
    uz: "Nazoratni yuqori darajadagi agentga qaytaring.",
    ru: "Верните управление агенту верхнего уровня.",
  },
  "Reuse a component inside the flow.": {
    uz: "Flow ichida komponentni qayta ishlating.",
    ru: "Переиспользуйте компонент внутри flow.",
  },
  Rose: {
    uz: "Pushti",
    ru: "Розовый",
  },
  rose: {
    uz: "pushti",
    ru: "розовый",
  },
  "Route by matched user choice.": {
    uz: "Mos kelgan foydalanuvchi tanlovi bo'yicha yo'naltiring.",
    ru: "Маршрутизируйте по совпавшему выбору пользователя.",
  },
  "Route by variable conditions.": {
    uz: "O'zgaruvchi shartlari bo'yicha yo'naltiring.",
    ru: "Маршрутизируйте по условиям переменных.",
  },
  "Run a JavaScript snippet.": {
    uz: "JavaScript kodini bajaradi.",
    ru: "Запускает код JavaScript.",
  },
  "Run an AI operator inside deterministic logic.": {
    uz: "Deterministik mantiq ichida AI operatorni ishga tushiring.",
    ru: "Запустите AI-оператор внутри детерминированной логики.",
  },
  "Run an integration or MCP tool.": {
    uz: "Integratsiya yoki MCP toolni ishga tushiring.",
    ru: "Запустите интеграцию или MCP tool.",
  },
  "Save the user reply to a variable.": {
    uz: "Foydalanuvchi javobini o'zgaruvchiga saqlang.",
    ru: "Сохраните ответ пользователя в переменную.",
  },
  "Saved custom model": {
    uz: "Saqlangan maxsus model",
    ru: "Сохраненная кастомная модель",
  },
  "Saving creates the shared org workspace.": {
    uz: "Saqlash umumiy tashkilot workspaceini yaratadi.",
    ru: "Сохранение создает общий workspace организации.",
  },
  "See spacing, depth, and motion as the widget evolves": {
    uz: "Vidjet o'zgarganda oraliq, chuqurlik va animatsiyani ko'ring",
    ru: "Смотрите отступы, глубину и движение по мере изменения виджета",
  },
  "Send a scripted message.": {
    uz: "Skriptlangan xabar yuboring.",
    ru: "Отправьте scripted-сообщение.",
  },
  "Send an image in chat.": {
    uz: "Chatda rasm yuboring.",
    ru: "Отправьте изображение в чате.",
  },
  "Set or update variables.": {
    uz: "O'zgaruvchilarni sozlang yoki yangilang.",
    ru: "Установите или обновите переменные.",
  },
  "Short preview shown on the Home card": {
    uz: "Home kartasida ko'rsatiladigan qisqa preview",
    ru: "Короткое превью на карточке Home",
  },
  "Short summary shown in the topic article list": {
    uz: "Mavzu maqolalari ro'yxatida ko'rsatiladigan qisqa xulosa",
    ru: "Короткое резюме в списке статей темы",
  },
  "Show an image, text, and buttons.": {
    uz: "Rasm, matn va tugmalarni ko'rsatadi.",
    ru: "Показывает картинку, текст и кнопки.",
  },
  "Show multiple scrollable cards.": {
    uz: "Bir nechta scroll qilinadigan kartalarni ko'rsating.",
    ru: "Покажите несколько прокручиваемых карточек.",
  },
  "Show organization collaborators": {
    uz: "Tashkilot hamkorlarini ko'rsatish",
    ru: "Показать участников организации",
  },
  "Show the download button in widget conversations so users can save their transcript.":
    {
      uz: "Foydalanuvchilar transkriptini saqlashi uchun vidjet suhbatlarida yuklab olish tugmasini ko'rsating.",
      ru: "Показывайте кнопку скачивания в диалогах виджета, чтобы пользователи могли сохранить транскрипт.",
    },
  "Shown once only. Use it to verify webhook payload signatures.": {
    uz: "Faqat bir marta ko'rsatiladi. Webhook payload imzolarini tekshirish uchun ishlating.",
    ru: "Показывается только один раз. Используйте для проверки подписей payload webhook.",
  },
  "Shows a Gemini speech-to-speech option in the widget.": {
    uz: "Vidjetda Gemini speech-to-speech variantini ko'rsatadi.",
    ru: "Показывает в виджете вариант Gemini speech-to-speech.",
  },
  "Shows a WebRTC voice option in the widget.": {
    uz: "Vidjetda WebRTC ovoz variantini ko'rsatadi.",
    ru: "Показывает в виджете голосовой вариант WebRTC.",
  },
  "Signing secret rotated": {
    uz: "Imzolash siri almashtirildi",
    ru: "Секрет подписи обновлен",
  },
  "SLA planning": {
    uz: "SLA rejalash",
    ru: "Планирование SLA",
  },
  Slide: {
    uz: "Slide",
    ru: "Слайд",
  },
  "slide-up": {
    uz: "slide-up",
    ru: "slide-up",
  },
  Sparkles: {
    uz: "Yaltirash",
    ru: "Искры",
  },
  sparkles: {
    uz: "sparkles",
    ru: "искры",
  },
  Strikethrough: {
    uz: "Ustidan chizish",
    ru: "Зачеркнутый",
  },
  "Strong non-reasoning chat model": {
    uz: "Kuchli non-reasoning chat modeli",
    ru: "Сильная чат-модель без reasoning",
  },
  "Strong reasoning and general support": {
    uz: "Kuchli reasoning va umumiy yordam",
    ru: "Сильный reasoning и общая поддержка",
  },
  "Suggestion 1": {
    uz: "Taklif 1",
    ru: "Предложение 1",
  },
  "Suggestion 2": {
    uz: "Taklif 2",
    ru: "Предложение 2",
  },
  "Suggestion 3": {
    uz: "Taklif 3",
    ru: "Предложение 3",
  },
  "System prompt is required": {
    uz: "Tizim prompti kerak",
    ru: "Системный промпт обязателен",
  },
  "System prompt must be at most 12000 characters": {
    uz: "Tizim prompti ko'pi bilan 12000 belgidan iborat bo'lishi kerak",
    ru: "Системный промпт должен быть не длиннее 12000 символов",
  },
  "Tell me more about this.": {
    uz: "Bu haqida ko'proq ayting.",
    ru: "Расскажите подробнее.",
  },
  "Text shown next to the launcher icon": {
    uz: "Launcher ikonkasining yonida ko'rsatiladigan matn",
    ru: "Текст рядом с иконкой launcher",
  },
  "The first message customers see when they open the chat": {
    uz: "Mijozlar chatni ochganda ko'radigan birinchi xabar",
    ru: "Первое сообщение, которое клиенты видят при открытии чата",
  },
  "The Gemini key": {
    uz: "Gemini kaliti",
    ru: "Ключ Gemini",
  },
  "The OpenAI key": {
    uz: "OpenAI kaliti",
    ru: "Ключ OpenAI",
  },

  "The widget Help button stays disabled until you add a topic with at least one article.":
    {
      uz: "Kamida bitta maqolali mavzu qo'shmaguningizcha vidjet Help tugmasi o'chiq qoladi.",
      ru: "Кнопка Help в виджете останется отключенной, пока вы не добавите тему хотя бы с одной статьей.",
    },
  Thumbnail: {
    uz: "Thumbnail",
    ru: "Миниатюра",
  },
  Tool: {
    uz: "Tool",
    ru: "Инструмент",
  },
  "Topic preview is required": {
    uz: "Mavzu previewi kerak",
    ru: "Превью темы обязательно",
  },
  "Topic title is required": {
    uz: "Mavzu sarlavhasi kerak",
    ru: "Название темы обязательно",
  },
  Trackpad: {
    uz: "Trackpad",
    ru: "Трекпад",
  },
  "Transfer a phone call.": {
    uz: "Telefon qo'ng'irog'ini o'tkazing.",
    ru: "Переведите телефонный звонок.",
  },
  Underline: {
    uz: "Tagiga chizish",
    ru: "Подчеркнутый",
  },
  "Update the customer-facing widget without changing embed code.": {
    uz: "Embed kodni o'zgartirmasdan mijozga ko'rinadigan vidjetni yangilang.",
    ru: "Обновляйте клиентский виджет без изменения embed-кода.",
  },
  "Upload a document or provide a URL. Your AI assistant will index it automatically.":
    {
      uz: "Hujjat yuklang yoki URL bering — AI yordamchingiz uni avtomatik indekslaydi.",
      ru: "Загрузите документ или укажите URL — AI-помощник автоматически его индексирует.",
    },
  "Upload an image from your device, up to 5MB.": {
    uz: "Qurilmangizdan 5MBgacha rasm yuklang.",
    ru: "Загрузите изображение с устройства, до 5 МБ.",
  },
  "Upload an image from your device, up to 5MB. Label text is hidden when an image is set.":
    {
      uz: "Qurilmangizdan 5MBgacha rasm yuklang. Rasm o'rnatilganda label matni yashiriladi.",
      ru: "Загрузите изображение с устройства, до 5 МБ. Текст label скрывается, когда изображение задано.",
    },
  "Upload documents or add website URLs to power your AI assistant with accurate, up-to-date context.":
    {
      uz: "AI yordamchingizni aniq va dolzarb kontekst bilan quvvatlash uchun hujjatlar yuklang yoki sayt URLlarini qo'shing.",
      ru: "Загружайте документы или добавляйте URL сайтов, чтобы AI-помощник получал точный актуальный контекст.",
    },
  "Use a wide image up to 5MB with enough contrast for white text.": {
    uz: "Oq matn uchun yetarli kontrastga ega 5MBgacha keng rasm ishlating.",
    ru: "Используйте широкое изображение до 5 МБ с достаточным контрастом для белого текста.",
  },
  "Use in composer with / shortcut. Placeholders supported:": {
    uz: "Composerda / shortcut bilan ishlating. Placeholderlar qo'llab-quvvatlanadi:",
    ru: "Используйте в composer через shortcut /. Поддерживаются placeholders:",
  },
  "Used for Gemini Live voice sessions when that voice channel is enabled.": {
    uz: "Gemini Live ovoz kanali yoqilganda shu ovoz sessiyalari uchun ishlatiladi.",
    ru: "Используется для голосовых сессий Gemini Live, когда этот канал включен.",
  },
  "Used for regular AI chat, knowledge-base answer summaries, operator AI polish, and OpenAI Realtime voice.":
    {
      uz: "Oddiy AI chat, bilim bazasi javob xulosalari, operator AI polish va OpenAI Realtime ovozi uchun ishlatiladi.",
      ru: "Используется для обычного AI-чата, резюме ответов базы знаний, AI-полировки операторов и голоса OpenAI Realtime.",
    },
  "Used for regular widget chat replies with your saved OpenAI API key. Live voice models stay in the Voice tab.":
    {
      uz: "Saqlangan OpenAI API kalitingiz bilan oddiy vidjet chat javoblari uchun ishlatiladi. Live ovoz modellari Voice tabida qoladi.",
      ru: "Используется для обычных ответов чата виджета с сохраненным API-ключом OpenAI. Live-голосовые модели остаются во вкладке Voice.",
    },
  "User Bubble": {
    uz: "Foydalanuvchi pufagi",
    ru: "Пузырь пользователя",
  },
  "Voice chat directly in your app": {
    uz: "Ilovangizda to'g'ridan-to'g'ri ovozli chat",
    ru: "Голосовой чат прямо в приложении",
  },
  "Voice names follow Gemini's prebuilt voice list.": {
    uz: "Ovoz nomlari Gemini tayyor ovozlar ro'yxatiga amal qiladi.",
    ru: "Имена голосов соответствуют списку готовых голосов Gemini.",
  },
  "Voice names follow Gemini&apos;s prebuilt voice list.": {
    uz: "Ovoz nomlari Gemini tayyor ovozlar ro'yxatiga amal qiladi.",
    ru: "Имена голосов соответствуют списку готовых голосов Gemini.",
  },
  "What should I do first?": {
    uz: "Avval nima qilishim kerak?",
    ru: "Что мне сделать сначала?",
  },
  "Work together with your team": {
    uz: "Jamoangiz bilan birga ishlang",
    ru: "Работайте вместе с командой",
  },
  "Add the script, choose channels, and match the launcher to your brand.": {
    uz: "Skriptni qo'shing, kanallarni tanlang va launcherni brendingizga moslang.",
    ru: "Добавьте скрипт, выберите каналы и настройте launcher под бренд.",
  },
  "and all its delivery history. This action cannot be undone.": {
    uz: "va uning barcha yetkazish tarixi. Bu amalni ortga qaytarib bo'lmaydi.",
    ru: "и всю историю доставок. Это действие нельзя отменить.",
  },
  "Ask something like: What is our refund policy?": {
    uz: "Masalan so'rang: Qaytarish siyosatimiz qanday?",
    ru: "Спросите, например: Какова наша политика возврата?",
  },
  "Automation | Osonflow": {
    uz: "Avtomatlashtirish | Osonflow",
    ru: "Автоматизация | Osonflow",
  },
  "Chat ID:": {
    uz: "Chat ID:",
    ru: "ID чата:",
  },
  "Compare Osonflow plans for AI website support, automation, voice support, analytics, and custom integrations.":
    {
      uz: "AI sayt yordami, avtomatlashtirish, ovozli yordam, analitika va maxsus integratsiyalar uchun Osonflow tariflarini solishtiring.",
      ru: "Сравните тарифы Osonflow для AI-поддержки сайта, автоматизации, голосовой поддержки, аналитики и кастомных интеграций.",
    },
  "Connect Osonflow to chat channels, AI model providers, voice support, and customer support workflows.":
    {
      uz: "Osonflowni chat kanallari, AI model provayderlari, ovozli yordam va mijoz yordami workflowlariga ulang.",
      ru: "Подключите Osonflow к чат-каналам, провайдерам AI-моделей, голосовой поддержке и workflow поддержки клиентов.",
    },
  "e.g. Documentation, Support, Product": {
    uz: "masalan, Hujjatlar, Support, Mahsulot",
    ru: "например: Документация, Поддержка, Продукт",
  },
  "e.g. How do I get started?": {
    uz: "masalan, Qanday boshlayman?",
    ru: "например: Как начать?",
  },
  "e.g. I need help with my account": {
    uz: "masalan, Akkountim bo'yicha yordam kerak",
    ru: "например: Мне нужна помощь с аккаунтом",
  },
  "e.g. Production alerts": {
    uz: "masalan, Production ogohlantirishlari",
    ru: "например: Production-уведомления",
  },
  "e.g. What are your pricing plans?": {
    uz: "masalan, Tariflaringiz qanday?",
    ru: "например: Какие у вас тарифы?",
  },
  "Explore the Osonflow AI support widget, shared inbox, analytics, customer memory, and human handoff workflow.":
    {
      uz: "Osonflow AI yordam vidjeti, umumiy inbox, analitika, mijoz xotirasi va insonga uzatish workflowini ko'ring.",
      ru: "Изучите AI-виджет поддержки Osonflow, общий inbox, аналитику, память клиента и workflow передачи человеку.",
    },
  "Image shown behind the widget welcome and FAQ cards": {
    uz: "Vidjet salomlashuvi va FAQ kartalari ortida ko'rsatiladigan rasm",
    ru: "Изображение за приветствием виджета и FAQ-карточками",
  },
  "Integrations | Osonflow": {
    uz: "Integratsiyalar | Osonflow",
    ru: "Интеграции | Osonflow",
  },
  "KB search": {
    uz: "Bilim bazasi qidiruvi",
    ru: "Поиск по базе знаний",
  },
  "Last:": {
    uz: "Oxirgi:",
    ru: "Последнее:",
  },
  "Osonflow | AI Customer Support": {
    uz: "Osonflow | AI mijoz yordami",
    ru: "Osonflow | AI-поддержка клиентов",
  },
  "Osonflow logo": {
    uz: "Osonflow logosi",
    ru: "Логотип Osonflow",
  },
  "Pricing | Osonflow": {
    uz: "Narxlar | Osonflow",
    ru: "Цены | Osonflow",
  },
  "Product | Osonflow": {
    uz: "Mahsulot | Osonflow",
    ru: "Продукт | Osonflow",
  },
  "Recipient:": {
    uz: "Qabul qiluvchi:",
    ru: "Получатель:",
  },
  "sig:": {
    uz: "imzo:",
    ru: "подпись:",
  },
  "Support Assistant": {
    uz: "Yordamchi",
    ru: "Помощник поддержки",
  },
  "Download CSV": {
    uz: "CSV yuklab olish",
    ru: "Скачать CSV",
  },
  "Exporting...": {
    uz: "Eksport qilinmoqda...",
    ru: "Экспорт...",
  },
  Last: {
    uz: "Oxirgi",
    ru: "Последние",
  },
  days: {
    uz: "kun",
    ru: "дней",
  },
  "resolved by AI or voice AI": {
    uz: "AI yoki ovozli AI tomonidan hal qilindi",
    ru: "решено AI или голосовым AI",
  },
  "conversations needed a human": {
    uz: "suhbatga inson kerak bo'ldi",
    ru: "диалогов потребовали человека",
  },
  "Measured from first customer message to first operator reply": {
    uz: "Mijozning birinchi xabaridan operatorning birinchi javobigacha o'lchangan",
    ru: "Измеряется от первого сообщения клиента до первого ответа оператора",
  },
  "Estimated support minutes handled by AI": {
    uz: "AI bajargan taxminiy support daqiqalari",
    ru: "Оценочные минуты поддержки, обработанные AI",
  },
  escalated: {
    uz: "eskalatsiya qilindi",
    ru: "эскалировано",
  },
  // Sign in, create account and recovery.
  Terms: {
    uz: "Shartlar",
    ru: "Условия",
  },
  Legal: {
    uz: "Huquqiy ma'lumot",
    ru: "Правовая информация",
  },
  "Your assistant": {
    uz: "Yordamchingiz",
    ru: "Ваш ассистент",
  },
  Back: {
    uz: "Orqaga",
    ru: "Назад",
  },
  "Back to sign in": {
    uz: "Kirishga qaytish",
    ru: "Вернуться ко входу",
  },
  "or use your email": {
    uz: "yoki email orqali",
    ru: "или по email",
  },
  "Continue with Google": {
    uz: "Google orqali davom etish",
    ru: "Продолжить с Google",
  },
  "Hide password": {
    uz: "Parolni yashirish",
    ru: "Скрыть пароль",
  },
  "Show password": {
    uz: "Parolni ko'rsatish",
    ru: "Показать пароль",
  },
  "Use at least 8 characters": {
    uz: "Kamida 8 ta belgi kiriting",
    ru: "Используйте не менее 8 символов",
  },
  "Add a number to make it stronger": {
    uz: "Kuchliroq bo'lishi uchun raqam qo'shing",
    ru: "Добавьте цифру, чтобы пароль был надёжнее",
  },
  "Good password": {
    uz: "Yaxshi parol",
    ru: "Хороший пароль",
  },
  "Strong password": {
    uz: "Kuchli parol",
    ru: "Надёжный пароль",
  },
  "Resend code": {
    uz: "Kodni qayta yuborish",
    ru: "Отправить код ещё раз",
  },
  Account: {
    uz: "Hisob",
    ru: "Аккаунт",
  },
  "Create account": {
    uz: "Hisob yaratish",
    ru: "Создать аккаунт",
  },
  Loading: {
    uz: "Yuklanmoqda",
    ru: "Загрузка",
  },
  "Confirm it's you": {
    uz: "Bu siz ekanligingizni tasdiqlang",
    ru: "Подтвердите, что это вы",
  },
  "Verification code": {
    uz: "Tasdiqlash kodi",
    ru: "Код подтверждения",
  },
  "Checking…": {
    uz: "Tekshirilmoqda…",
    ru: "Проверяем…",
  },
  "Verify and sign in": {
    uz: "Tasdiqlash va kirish",
    ru: "Подтвердить и войти",
  },
  "Reset your password": {
    uz: "Parolni tiklash",
    ru: "Сброс пароля",
  },
  Email: {
    uz: "Email",
    ru: "Email",
  },
  "Sending…": {
    uz: "Yuborilmoqda…",
    ru: "Отправляем…",
  },
  "Send reset code": {
    uz: "Tiklash kodini yuborish",
    ru: "Отправить код",
  },
  "Check your email": {
    uz: "Emailingizni tekshiring",
    ru: "Проверьте почту",
  },
  Change: {
    uz: "O'zgartirish",
    ru: "Изменить",
  },
  "Reset code": {
    uz: "Tiklash kodi",
    ru: "Код сброса",
  },
  Continue: {
    uz: "Davom etish",
    ru: "Продолжить",
  },
  "Choose a new password": {
    uz: "Yangi parol tanlang",
    ru: "Придумайте новый пароль",
  },
  "New password": {
    uz: "Yangi parol",
    ru: "Новый пароль",
  },
  "At least 8 characters": {
    uz: "Kamida 8 ta belgi",
    ru: "Не менее 8 символов",
  },
  "Saving…": {
    uz: "Saqlanmoqda…",
    ru: "Сохраняем…",
  },
  "Save and sign in": {
    uz: "Saqlash va kirish",
    ru: "Сохранить и войти",
  },
  "Welcome back": {
    uz: "Xush kelibsiz",
    ru: "С возвращением",
  },
  Password: {
    uz: "Parol",
    ru: "Пароль",
  },
  "Forgot password?": {
    uz: "Parolni unutdingizmi?",
    ru: "Забыли пароль?",
  },
  "Your password": {
    uz: "Parolingiz",
    ru: "Ваш пароль",
  },
  "Signing in…": {
    uz: "Kirilmoqda…",
    ru: "Входим…",
  },
  "You already have an account": {
    uz: "Sizda allaqachon hisob bor",
    ru: "У вас уже есть аккаунт",
  },
  "Go to sign in": {
    uz: "Kirishga o'tish",
    ru: "Перейти ко входу",
  },
  "Create my account": {
    uz: "Hisobimni yaratish",
    ru: "Создать мой аккаунт",
  },
  "Create your account": {
    uz: "Hisobingizni yarating",
    ru: "Создайте аккаунт",
  },
  "First name": {
    uz: "Ism",
    ru: "Имя",
  },
  "Last name": {
    uz: "Familiya",
    ru: "Фамилия",
  },
  "Work email": {
    uz: "Ish emailingiz",
    ru: "Рабочий email",
  },
  "Creating your account…": {
    uz: "Hisobingiz yaratilmoqda…",
    ru: "Создаём аккаунт…",
  },
  "By creating an account, you agree to our terms and privacy policy.": {
    uz: "Hisob yaratish orqali foydalanish shartlari va maxfiylik siyosatiga rozilik bildirasiz.",
    ru: "Создавая аккаунт, вы соглашаетесь с условиями использования и политикой конфиденциальности.",
  },
  "Signing you in…": {
    uz: "Tizimga kirilmoqda…",
    ru: "Выполняем вход…",
  },
  // Developer API page
  "Developer API": {
    uz: "Dasturchilar uchun API",
    ru: "API для разработчиков",
  },
  "Connect your own software to": {
    uz: "O'z dasturlaringizni ulang:",
    ru: "Подключите свои программы к",
  },
  "Create key": {
    uz: "Kalit yaratish",
    ru: "Создать ключ",
  },
  "Create your first key": {
    uz: "Birinchi kalitni yarating",
    ru: "Создайте первый ключ",
  },
  "Read the documentation": {
    uz: "Hujjatlarni o'qish",
    ru: "Читать документацию",
  },
  "Base URL": {
    uz: "Asosiy URL",
    ru: "Базовый URL",
  },
  "API access": {
    uz: "API ruxsati",
    ru: "Доступ к API",
  },
  "On. Keys below can be used.": {
    uz: "Yoqilgan. Quyidagi kalitlardan foydalanish mumkin.",
    ru: "Включён. Ключи ниже можно использовать.",
  },
  "Calls today": {
    uz: "Bugungi so'rovlar",
    ru: "Запросов сегодня",
  },
  "AI calls today": {
    uz: "Bugungi AI so'rovlari",
    ru: "AI-запросов сегодня",
  },
  "Failed today": {
    uz: "Bugun muvaffaqiyatsiz",
    ru: "Ошибок сегодня",
  },
  "Active keys": {
    uz: "Faol kalitlar",
    ru: "Активные ключи",
  },
  "Your keys": {
    uz: "Kalitlaringiz",
    ru: "Ваши ключи",
  },
  Usage: {
    uz: "Foydalanish",
    ru: "Использование",
  },
  Limits: {
    uz: "Cheklovlar",
    ru: "Лимиты",
  },
  "Recent calls": {
    uz: "So'nggi so'rovlar",
    ru: "Последние запросы",
  },
  "No keys yet": {
    uz: "Hozircha kalitlar yo'q",
    ru: "Ключей пока нет",
  },
  "Save limits": {
    uz: "Cheklovlarni saqlash",
    ru: "Сохранить лимиты",
  },
  Discard: {
    uz: "Bekor qilish",
    ru: "Отменить",
  },
  "Limits take effect on the next call.": {
    uz: "Cheklovlar keyingi so'rovdan kuchga kiradi.",
    ru: "Лимиты начинают действовать со следующего запроса.",
  },
  "Keep the call log for": {
    uz: "So'rovlar jurnalini saqlash muddati",
    ru: "Хранить журнал запросов",
  },
  "All calls": {
    uz: "Barcha so'rovlar",
    ru: "Все запросы",
  },
  "Failed only": {
    uz: "Faqat muvaffaqiyatsizlar",
    ru: "Только ошибки",
  },
  "Create an API key": {
    uz: "API kalitini yaratish",
    ru: "Создать API-ключ",
  },
  "Edit key": {
    uz: "Kalitni tahrirlash",
    ru: "Изменить ключ",
  },
  "Stops working": {
    uz: "Amal qilish muddati",
    ru: "Перестаёт работать",
  },
  "What can it do?": {
    uz: "U nima qila oladi?",
    ru: "Что он может делать?",
  },
  "Limits and restrictions for this key": {
    uz: "Ushbu kalit uchun cheklovlar",
    ru: "Лимиты и ограничения для этого ключа",
  },
  "Tighter limits": {
    uz: "Qattiqroq cheklovlar",
    ru: "Более строгие лимиты",
  },
  "Websites allowed to use it from a browser": {
    uz: "Brauzerdan foydalanishga ruxsat berilgan saytlar",
    ru: "Сайты, которым разрешено использовать его из браузера",
  },
  "Only from these IP addresses": {
    uz: "Faqat shu IP manzillardan",
    ru: "Только с этих IP-адресов",
  },
  "Save changes": {
    uz: "O'zgarishlarni saqlash",
    ru: "Сохранить изменения",
  },
  "Copy your new key": {
    uz: "Yangi kalitni nusxalang",
    ru: "Скопируйте новый ключ",
  },
  "Copy key": {
    uz: "Kalitni nusxalash",
    ru: "Скопировать ключ",
  },
  "I've stored it": {
    uz: "Saqlab qo'ydim",
    ru: "Я сохранил его",
  },
  "Roll key": {
    uz: "Kalitni yangilash",
    ru: "Перевыпустить ключ",
  },
  Revoke: {
    uz: "Bekor qilish",
    ru: "Отозвать",
  },
  "Remove from list": {
    uz: "Ro'yxatdan olib tashlash",
    ru: "Убрать из списка",
  },
  "Roll this key?": {
    uz: "Bu kalit yangilansinmi?",
    ru: "Перевыпустить этот ключ?",
  },
  "Revoke this key?": {
    uz: "Bu kalit bekor qilinsinmi?",
    ru: "Отозвать этот ключ?",
  },
  Never: {
    uz: "Hech qachon",
    ru: "Никогда",
  },
  "After 30 days": {
    uz: "30 kundan keyin",
    ru: "Через 30 дней",
  },
  "After 90 days": {
    uz: "90 kundan keyin",
    ru: "Через 90 дней",
  },
  "After a year": {
    uz: "Bir yildan keyin",
    ru: "Через год",
  },
  "Full access": {
    uz: "To'liq ruxsat",
    ru: "Полный доступ",
  },
  "Chat only": {
    uz: "Faqat chat",
    ru: "Только чат",
  },
  "Requests per minute": {
    uz: "Daqiqasiga so'rovlar",
    ru: "Запросов в минуту",
  },
  "Requests per day": {
    uz: "Kuniga so'rovlar",
    ru: "Запросов в день",
  },
  "Changes per minute": {
    uz: "Daqiqasiga o'zgarishlar",
    ru: "Изменений в минуту",
  },
  "AI calls per minute": {
    uz: "Daqiqasiga AI so'rovlari",
    ru: "AI-запросов в минуту",
  },
  "AI calls per day": {
    uz: "Kuniga AI so'rovlari",
    ru: "AI-запросов в день",
  },
  "Knowledge imports per hour": {
    uz: "Soatiga bilim importlari",
    ru: "Импортов знаний в час",
  },
  "Largest page": {
    uz: "Eng katta sahifa",
    ru: "Максимальная страница",
  },
  "Longest message": {
    uz: "Eng uzun xabar",
    ru: "Максимальная длина сообщения",
  },
  "Largest request": {
    uz: "Eng katta so'rov",
    ru: "Максимальный размер запроса",
  },
  "Chat with the assistant": {
    uz: "Assistent bilan suhbat",
    ru: "Чат с ассистентом",
  },
  "Read conversations": {
    uz: "Suhbatlarni o'qish",
    ru: "Чтение диалогов",
  },
  "Manage conversations": {
    uz: "Suhbatlarni boshqarish",
    ru: "Управление диалогами",
  },
  "Read contacts": {
    uz: "Kontaktlarni o'qish",
    ru: "Чтение контактов",
  },
  "Manage contacts": {
    uz: "Kontaktlarni boshqarish",
    ru: "Управление контактами",
  },
  "Read the knowledge base": {
    uz: "Bilim bazasini o'qish",
    ru: "Чтение базы знаний",
  },
  "Manage the knowledge base": {
    uz: "Bilim bazasini boshqarish",
    ru: "Управление базой знаний",
  },
  "Read assistants": {
    uz: "Assistentlarni o'qish",
    ru: "Чтение ассистентов",
  },
  "Manage assistants": {
    uz: "Assistentlarni boshqarish",
    ru: "Управление ассистентами",
  },
  "Read tools": {
    uz: "Vositalarni o'qish",
    ru: "Чтение инструментов",
  },
  "Manage tools": {
    uz: "Vositalarni boshqarish",
    ru: "Управление инструментами",
  },
  "Read saved replies": {
    uz: "Saqlangan javoblarni o'qish",
    ru: "Чтение сохранённых ответов",
  },
  "Manage saved replies": {
    uz: "Saqlangan javoblarni boshqarish",
    ru: "Управление сохранёнными ответами",
  },
  "Read workflows": {
    uz: "Workflowlarni o'qish",
    ru: "Чтение workflow",
  },
  "Manage workflows": {
    uz: "Workflowlarni boshqarish",
    ru: "Управление workflow",
  },
  "Read webhooks": {
    uz: "Webhooklarni o'qish",
    ru: "Чтение вебхуков",
  },
  "Manage webhooks": {
    uz: "Webhooklarni boshqarish",
    ru: "Управление вебхуками",
  },
  "Read analytics": {
    uz: "Analitikani o'qish",
    ru: "Чтение аналитики",
  },
  "Read voice calls": {
    uz: "Ovozli qo'ng'iroqlarni o'qish",
    ru: "Чтение голосовых звонков",
  },
  "Follow-ups": {
    uz: "Eslatmalar",
    ru: "Напоминания",
  },
  "Telegram alerts": {
    uz: "Telegram bildirishnomalari",
    ru: "Уведомления в Telegram",
  },
  "Answer these questions": {
    uz: "Bu savollarga javob bering",
    ru: "Ответить на эти вопросы",
  },
  "Learned answers": {
    uz: "O'rganilgan javoblar",
    ru: "Выученные ответы",
  },
  "Answered by your team": {
    uz: "Jamoangiz javob bergan",
    ru: "Ответила ваша команда",
  },
  "Couldn't answer": {
    uz: "Javob bera olmadi",
    ru: "Не смог ответить",
  },
  Learned: {
    uz: "O'rganildi",
    ru: "Выучено",
  },
  "Nothing to review. When someone on your team answers a customer, answers worth keeping appear here.":
    {
      uz: "Ko'rib chiqadigan narsa yo'q. Jamoangizdan kimdir mijozga javob berganda, saqlashga arziydigan javoblar shu yerda paydo bo'ladi.",
      ru: "Пока нечего проверять. Когда кто-то из команды отвечает клиенту, полезные ответы появятся здесь.",
    },
  "Your assistant has answered every question so far. Questions it can't answer will appear here.":
    {
      uz: "Yordamchingiz hozircha barcha savollarga javob berdi. U javob bera olmagan savollar shu yerda paydo bo'ladi.",
      ru: "Пока ассистент ответил на все вопросы. Вопросы, на которые он не сможет ответить, появятся здесь.",
    },
  "Nothing learned yet. Approved answers are listed here, and you can edit or remove them at any time.":
    {
      uz: "Hali hech narsa o'rganilmagan. Tasdiqlangan javoblar shu yerda turadi — ularni istalgan vaqtda tahrirlash yoki o'chirish mumkin.",
      ru: "Пока ничего не выучено. Одобренные ответы появятся здесь — их можно изменить или удалить в любой момент.",
    },
  "From a chat your team answered": {
    uz: "Jamoangiz javob bergan suhbatdan",
    ru: "Из чата, где ответила ваша команда",
  },
  "Customers asked this and the assistant didn't know": {
    uz: "Mijozlar buni so'radi, yordamchi esa bilmadi",
    ru: "Клиенты спрашивали это, а ассистент не знал",
  },
  "Open the conversation": {
    uz: "Suhbatni ochish",
    ru: "Открыть диалог",
  },
  Answer: {
    uz: "Javob",
    ru: "Ответ",
  },
  "Write the answer your assistant should give": {
    uz: "Yordamchingiz beradigan javobni yozing",
    ru: "Напишите ответ, который должен давать ассистент",
  },
  Remove: {
    uz: "O'chirish",
    ru: "Удалить",
  },
  "Your assistant knows this now": {
    uz: "Yordamchingiz endi buni biladi",
    ru: "Теперь ассистент это знает",
  },
  "Couldn't save the answer": {
    uz: "Javobni saqlab bo'lmadi",
    ru: "Не удалось сохранить ответ",
  },
  "Couldn't dismiss it": {
    uz: "Yopib bo'lmadi",
    ru: "Не удалось скрыть",
  },
  "Removed from your knowledge base": {
    uz: "Bilim bazasidan o'chirildi",
    ru: "Удалено из базы знаний",
  },
  "Couldn't remove it": {
    uz: "O'chirib bo'lmadi",
    ru: "Не удалось удалить",
  },
  "Your assistant learns what your team already knows.": {
    uz: "Yordamchingiz jamoangiz biladigan narsalarni o'rganadi.",
    ru: "Ассистент учится тому, что уже знает ваша команда.",
  },
  "When someone on your team answers a customer, or a customer asks something your assistant can't answer, it lands here. Check the answer and approve it — from then on, your assistant answers it on its own.":
    {
      uz: "Jamoangizdan kimdir mijozga javob bersa yoki mijoz yordamchingiz javob bera olmaydigan savol bersa, u shu yerga tushadi. Javobni tekshirib tasdiqlang — shundan keyin yordamchingiz bunga o'zi javob beradi.",
      ru: "Когда кто-то из команды отвечает клиенту или клиент задаёт вопрос, на который ассистент не может ответить, это попадает сюда. Проверьте ответ и одобрите его — дальше ассистент будет отвечать сам.",
    },
  "Answer these from Telegram": {
    uz: "Bularga Telegram'dan javob bering",
    ru: "Отвечайте на них из Telegram",
  },
  "— every Monday you get the week's open questions and can reply with the answer.":
    {
      uz: "— har dushanba haftaning ochiq savollari keladi va ularga javob yozib yuborishingiz mumkin.",
      ru: "— каждый понедельник приходят открытые вопросы за неделю, и на них можно ответить прямо в чате.",
    },
  "Waiting for you": {
    uz: "Sizni kutmoqda",
    ru: "Ждут вас",
  },
  "Answers to check and questions to answer": {
    uz: "Tekshiriladigan javoblar va javob beriladigan savollar",
    ru: "Ответы на проверку и вопросы без ответа",
  },
  "Found in chats your team handled": {
    uz: "Jamoangiz yuritgan suhbatlardan topilgan",
    ru: "Найдено в чатах, которые вела команда",
  },
  "Answers your assistant now gives on its own": {
    uz: "Yordamchingiz endi o'zi beradigan javoblar",
    ru: "Ответы, которые ассистент теперь даёт сам",
  },
  "Filter answers": {
    uz: "Javoblarni saralash",
    ru: "Фильтр ответов",
  },
  "30 minutes": {
    uz: "30 daqiqa",
    ru: "30 минут",
  },
  "1 hour": {
    uz: "1 soat",
    ru: "1 час",
  },
  "2 hours": {
    uz: "2 soat",
    ru: "2 часа",
  },
  "3 hours": {
    uz: "3 soat",
    ru: "3 часа",
  },
  "6 hours": {
    uz: "6 soat",
    ru: "6 часов",
  },
  "12 hours": {
    uz: "12 soat",
    ru: "12 часов",
  },
  "23 hours": {
    uz: "23 soat",
    ru: "23 часа",
  },
  "Everyone who wrote to your bot": {
    uz: "Botingizga yozgan hamma",
    ru: "Все, кто писал вашему боту",
  },
  "People who wrote in the last 30 days": {
    uz: "So'nggi 30 kunda yozganlar",
    ru: "Писавшие за последние 30 дней",
  },
  "People who wrote in the last 90 days": {
    uz: "So'nggi 90 kunda yozganlar",
    ru: "Писавшие за последние 90 дней",
  },
  "Follow up when a customer goes quiet": {
    uz: "Mijoz jim qolsa, eslatma yuborish",
    ru: "Напоминать, когда клиент замолчал",
  },
  "If a customer stops replying after your assistant answered them, it sends one short message to check in. Never more than one per conversation, and never to someone waiting on your team.":
    {
      uz: "Agar mijoz yordamchingiz javobidan keyin yozishdan to'xtasa, u holidan xabar olish uchun bitta qisqa xabar yuboradi. Har bir suhbatda bittadan ortiq emas va jamoangizdan javob kutayotgan mijozga hech qachon yuborilmaydi.",
      ru: "Если клиент перестал отвечать после ответа ассистента, тот отправит одно короткое сообщение, чтобы уточнить, всё ли в порядке. Не больше одного на диалог и никогда — тому, кто ждёт ответа от команды.",
    },
  "Wait before following up": {
    uz: "Eslatmadan oldin kutish",
    ru: "Сколько ждать перед напоминанием",
  },
  "What to send": {
    uz: "Nima yuboriladi",
    ru: "Что отправлять",
  },
  "Let the assistant write it": {
    uz: "Yordamchi o'zi yozsin",
    ru: "Пусть напишет ассистент",
  },
  "One short message in the customer's own language, written from the conversation. It never invents prices or offers.":
    {
      uz: "Suhbat asosida mijozning o'z tilida yozilgan bitta qisqa xabar. U hech qachon narx yoki taklif o'ylab topmaydi.",
      ru: "Одно короткое сообщение на языке клиента, написанное по ходу диалога. Цены и акции он никогда не придумывает.",
    },
  "Use my message": {
    uz: "Mening xabarim",
    ru: "Моё сообщение",
  },
  "The same message every time. Write it in the language your customers use.": {
    uz: "Har safar bir xil xabar. Uni mijozlaringiz tilida yozing.",
    ru: "Каждый раз одно и то же сообщение. Напишите его на языке ваших клиентов.",
  },
  "Salom {name}! Savolingizga javob oldingizmi? Yana yordam kerak bo'lsa, yozing.":
    {
      uz: "Salom {name}! Savolingizga javob oldingizmi? Yana yordam kerak bo'lsa, yozing.",
      ru: "Здравствуйте, {name}! Вы получили ответ на свой вопрос? Если нужна помощь — пишите.",
    },
  "Write {name} to use the customer's first name.": {
    uz: "Mijoz ismini qo'yish uchun {name} deb yozing.",
    ru: "Напишите {name}, чтобы подставить имя клиента.",
  },
  "Write {name} to use each customer's first name.": {
    uz: "Har bir mijozning ismini qo'yish uchun {name} deb yozing.",
    ru: "Напишите {name}, чтобы подставить имя каждого клиента.",
  },
  Where: {
    uz: "Qayerda",
    ru: "Где",
  },
  "Instagram and WhatsApp only allow a message within 24 hours of the customer's last one, so follow-ups there always go out within a day. On the website, the customer sees it the next time they open the chat.":
    {
      uz: "Instagram va WhatsApp mijozning oxirgi xabaridan keyin faqat 24 soat ichida yozishga ruxsat beradi, shuning uchun u yerda eslatmalar doim bir kun ichida yuboriladi. Saytda mijoz uni chatni keyingi safar ochganda ko'radi.",
      ru: "Instagram и WhatsApp разрешают писать только в течение 24 часов после последнего сообщения клиента, поэтому там напоминания всегда уходят в течение суток. На сайте клиент увидит его, когда снова откроет чат.",
    },
  "Follow-up settings saved": {
    uz: "Eslatma sozlamalari saqlandi",
    ru: "Настройки напоминаний сохранены",
  },
  "Couldn't save the settings": {
    uz: "Sozlamalarni saqlab bo'lmadi",
    ru: "Не удалось сохранить настройки",
  },
  "Latest follow-ups": {
    uz: "So'nggi eslatmalar",
    ru: "Последние напоминания",
  },
  "No follow-ups sent yet. They appear here as they go out.": {
    uz: "Hali eslatma yuborilmagan. Ular yuborilishi bilan shu yerda paydo bo'ladi.",
    ru: "Напоминаний пока не было. Они появятся здесь, как только будут отправлены.",
  },
  Customer: {
    uz: "Mijoz",
    ru: "Клиент",
  },
  "Not delivered": {
    uz: "Yetkazilmadi",
    ru: "Не доставлено",
  },
  "not delivered": {
    uz: "yetkazilmadi",
    ru: "не доставлено",
  },
  "Salom {name}! Bu hafta barcha xizmatlarimizga 20% chegirma.": {
    uz: "Salom {name}! Bu hafta barcha xizmatlarimizga 20% chegirma.",
    ru: "Здравствуйте, {name}! На этой неделе скидка 20% на все услуги.",
  },
  "Send to": {
    uz: "Kimga yuborish",
    ru: "Кому отправить",
  },
  "Not connected": {
    uz: "Ulanmagan",
    ru: "Не подключено",
  },
  "Instagram and WhatsApp only allow a message to people who wrote to you in the last 24 hours, so only they are counted. If a customer replies, the conversation starts with your broadcast so your assistant knows what they are answering.":
    {
      uz: "Instagram va WhatsApp faqat so'nggi 24 soatda sizga yozganlarga xabar yuborishga ruxsat beradi, shuning uchun faqat ular hisoblanadi. Mijoz javob bersa, suhbat sizning xabaringiz bilan boshlanadi — yordamchingiz u nimaga javob berayotganini biladi.",
      ru: "Instagram и WhatsApp разрешают писать только тем, кто писал вам за последние 24 часа, поэтому считаются только они. Если клиент ответит, диалог начнётся с вашей рассылки — ассистент будет знать, на что он отвечает.",
    },
  "Send broadcast": {
    uz: "Xabarni yuborish",
    ru: "Отправить рассылку",
  },
  "Send this broadcast?": {
    uz: "Xabar yuborilsinmi?",
    ru: "Отправить рассылку?",
  },
  "It goes out right away and can't be taken back once delivered.": {
    uz: "U darhol yuboriladi va yetkazilgach, qaytarib bo'lmaydi.",
    ru: "Она уйдёт сразу, и после доставки её нельзя будет отозвать.",
  },
  "Recipients:": {
    uz: "Qabul qiluvchilar:",
    ru: "Получателей:",
  },
  "Send now": {
    uz: "Hozir yuborish",
    ru: "Отправить сейчас",
  },
  "Broadcast is on its way": {
    uz: "Xabar yuborilmoqda",
    ru: "Рассылка отправляется",
  },
  "Couldn't send the broadcast": {
    uz: "Xabarni yuborib bo'lmadi",
    ru: "Не удалось отправить рассылку",
  },
  "Couldn't stop the broadcast": {
    uz: "Xabarni to'xtatib bo'lmadi",
    ru: "Не удалось остановить рассылку",
  },
  Sending: {
    uz: "Yuborilmoqda",
    ru: "Отправляется",
  },
  Stopped: {
    uz: "To'xtatildi",
    ru: "Остановлено",
  },
  "Sent broadcasts": {
    uz: "Yuborilgan xabarlar",
    ru: "Отправленные рассылки",
  },
  Stop: {
    uz: "To'xtatish",
    ru: "Остановить",
  },
  "Follow-ups & broadcasts": {
    uz: "Eslatmalar va xabarnomalar",
    ru: "Напоминания и рассылки",
  },
  "Win back customers who went quiet.": {
    uz: "Jim qolgan mijozlarni qaytaring.",
    ru: "Возвращайте замолчавших клиентов.",
  },
  "Most customers who stop replying just got distracted. Your assistant can check in with them automatically — and when you have news, you can message everyone who wrote to you on Telegram, Instagram or WhatsApp at once.":
    {
      uz: "Yozishdan to'xtagan mijozlarning ko'pchiligi shunchaki chalg'igan bo'ladi. Yordamchingiz ulardan avtomatik ravishda hol so'rashi mumkin — yangiligingiz bo'lsa esa, Telegram, Instagram yoki WhatsApp'da sizga yozgan hammaga birdaniga xabar yuborasiz.",
      ru: "Большинство клиентов, которые перестали отвечать, просто отвлеклись. Ассистент может сам им напомнить о себе — а когда есть новости, вы можете сразу написать всем, кто писал вам в Telegram, Instagram или WhatsApp.",
    },
  "Follow-ups sent": {
    uz: "Yuborilgan eslatmalar",
    ru: "Отправлено напоминаний",
  },
  "In the last 30 days": {
    uz: "So'nggi 30 kunda",
    ru: "За последние 30 дней",
  },
  "Customers who replied": {
    uz: "Javob bergan mijozlar",
    ru: "Ответившие клиенты",
  },
  "Wrote back after a follow-up": {
    uz: "Eslatmadan keyin javob yozgan",
    ru: "Ответили после напоминания",
  },
  "Reply rate": {
    uz: "Javob ulushi",
    ru: "Доля ответов",
  },
  "Share of follow-ups that brought the customer back": {
    uz: "Mijozni qaytargan eslatmalar ulushi",
    ru: "Доля напоминаний, которые вернули клиента",
  },
  "Automatic follow-ups": {
    uz: "Avtomatik eslatmalar",
    ru: "Автоматические напоминания",
  },
  "One friendly check-in, sent by your assistant, when a customer stops replying.":
    {
      uz: "Mijoz yozishdan to'xtaganda yordamchingiz yuboradigan bitta samimiy eslatma.",
      ru: "Одно дружеское напоминание от ассистента, когда клиент перестаёт отвечать.",
    },
  Broadcasts: {
    uz: "Xabarnomalar",
    ru: "Рассылки",
  },
  "A new offer, holiday hours, a product back in stock: one message to everyone who wrote to you.":
    {
      uz: "Yangi taklif, bayram kunlari ish vaqti, qayta sotuvga chiqqan mahsulot — sizga yozgan hammaga bitta xabar.",
      ru: "Новое предложение, праздничный график, товар снова в наличии — одно сообщение всем, кто вам писал.",
    },
  "A customer asks for a person": {
    uz: "Mijoz xodim bilan gaplashmoqchi",
    ru: "Клиент просит сотрудника",
  },
  "When your assistant hands a conversation to your team.": {
    uz: "Yordamchingiz suhbatni jamoangizga o'tkazganda.",
    ru: "Когда ассистент передаёт диалог вашей команде.",
  },
  "A customer writes while waiting for you": {
    uz: "Sizni kutayotgan mijoz yozdi",
    ru: "Клиент пишет, пока ждёт вас",
  },
  "Their new messages, so you can answer straight away.": {
    uz: "Uning yangi xabarlari — darhol javob berishingiz uchun.",
    ru: "Его новые сообщения — чтобы вы могли сразу ответить.",
  },
  "A customer seems unhappy": {
    uz: "Mijoz norozi ko'rinadi",
    ru: "Клиент, похоже, недоволен",
  },
  "Once per conversation, so you can step in early.": {
    uz: "Har bir suhbatda bir marta — vaqtida aralashishingiz uchun.",
    ru: "Один раз за диалог — чтобы вы успели вмешаться.",
  },
  "Someone leaves their contact details": {
    uz: "Kimdir aloqa ma'lumotlarini qoldirdi",
    ru: "Кто-то оставил контакты",
  },
  "A new lead from your website chat.": {
    uz: "Sayt chatingizdan yangi mijoz.",
    ru: "Новый лид из чата на сайте.",
  },
  "Weekly summary": {
    uz: "Haftalik hisobot",
    ru: "Итоги недели",
  },
  "Every Monday at 9:00: your week in numbers, and the questions your assistant couldn't answer, ready to answer by reply.":
    {
      uz: "Har dushanba soat 9:00 da — haftangiz raqamlarda va yordamchingiz javob bera olmagan savollar, ularga javob yozishingiz mumkin.",
      ru: "Каждый понедельник в 9:00 — ваша неделя в цифрах и вопросы, на которые ассистент не смог ответить: на них можно ответить прямо в чате.",
    },
  Русский: {
    uz: "Ruscha",
    ru: "Русский",
  },
  "Reply to an alert to answer the customer. They get your message on Telegram, Instagram, WhatsApp or your website chat, wherever they wrote from.":
    {
      uz: "Mijozga javob berish uchun bildirishnomaga javob yozing. Xabaringiz unga Telegram, Instagram, WhatsApp yoki sayt chatida — u qayerdan yozgan bo'lsa, o'sha yerda yetib boradi.",
      ru: "Ответьте на уведомление, чтобы написать клиенту. Он получит сообщение в Telegram, Instagram, WhatsApp или в чате на сайте — там, откуда писал.",
    },
  "Tap “Mark resolved” when it's sorted.": {
    uz: "Masala hal bo'lgach, «Hal qilindi»ni bosing.",
    ru: "Когда вопрос решён, нажмите «Решено».",
  },
  "Reply to a question in the weekly summary with the answer, and your assistant learns it.":
    {
      uz: "Haftalik hisobotdagi savolga javob yozing — yordamchingiz uni o'rganadi.",
      ru: "Ответьте на вопрос из итогов недели — и ассистент его выучит.",
    },
  "Send /stop to the bot to pause alerts, and /resume to turn them back on.": {
    uz: "Bildirishnomalarni to'xtatish uchun botga /stop, qayta yoqish uchun /resume yuboring.",
    ru: "Отправьте боту /stop, чтобы приостановить уведомления, и /resume, чтобы включить их снова.",
  },
  "Tap “Connect Telegram” and Telegram opens our bot.": {
    uz: "«Telegram'ni ulash»ni bosing — Telegram botimizni ochadi.",
    ru: "Нажмите «Подключить Telegram» — откроется наш бот.",
  },
  "Press Start in Telegram.": {
    uz: "Telegram'da «Start»ni bosing.",
    ru: "Нажмите «Старт» в Telegram.",
  },
  "This page updates on its own once you're connected.": {
    uz: "Ulanganingizdan so'ng bu sahifa o'zi yangilanadi.",
    ru: "После подключения эта страница обновится сама.",
  },
  "Didn't open? Open the link": {
    uz: "Ochilmadimi? Havolani oching",
    ru: "Не открылось? Откройте ссылку",
  },
  "The link works for 15 minutes and only for you.": {
    uz: "Havola 15 daqiqa ishlaydi va faqat siz uchun.",
    ru: "Ссылка действует 15 минут и только для вас.",
  },
  "Couldn't create the link": {
    uz: "Havolani yaratib bo'lmadi",
    ru: "Не удалось создать ссылку",
  },
  "Test alert sent. Check Telegram": {
    uz: "Sinov bildirishnomasi yuborildi — Telegram'ni tekshiring",
    ru: "Тестовое уведомление отправлено — проверьте Telegram",
  },
  "Couldn't reach your Telegram. Try connecting again.": {
    uz: "Telegram'ingizga yetib bo'lmadi. Qaytadan ulanib ko'ring.",
    ru: "Не удалось достучаться до вашего Telegram. Попробуйте подключиться снова.",
  },
  "Couldn't send a test alert": {
    uz: "Sinov bildirishnomasini yuborib bo'lmadi",
    ru: "Не удалось отправить тестовое уведомление",
  },
  "Couldn't update alerts": {
    uz: "Bildirishnomalarni yangilab bo'lmadi",
    ru: "Не удалось обновить уведомления",
  },
  "Couldn't update the language": {
    uz: "Tilni o'zgartirib bo'lmadi",
    ru: "Не удалось сменить язык",
  },
  "Telegram disconnected": {
    uz: "Telegram uzildi",
    ru: "Telegram отключён",
  },
  "Couldn't disconnect": {
    uz: "Uzib bo'lmadi",
    ru: "Не удалось отключить",
  },
  "Send me alerts": {
    uz: "Menga bildirishnoma yuborish",
    ru: "Присылать мне уведомления",
  },
  "Pause them for a while without disconnecting.": {
    uz: "Uzmasdan vaqtincha to'xtatib turing.",
    ru: "Приостановите их на время, не отключаясь.",
  },
  "Alert language": {
    uz: "Bildirishnomalar tili",
    ru: "Язык уведомлений",
  },
  "Send a test alert": {
    uz: "Sinov bildirishnomasini yuborish",
    ru: "Отправить тестовое уведомление",
  },
  "Run your support from Telegram.": {
    uz: "Mijozlarga xizmatni Telegram'dan boshqaring.",
    ru: "Управляйте поддержкой из Telegram.",
  },
  "Know the moment a customer needs a person, seems unhappy or leaves their contact details, and answer them by replying to the alert. No need to keep the dashboard open.":
    {
      uz: "Mijozga xodim kerak bo'lsa, u norozi bo'lsa yoki aloqa ma'lumotlarini qoldirsa — darhol biling va bildirishnomaga javob yozib, unga javob bering. Panelni ochiq tutish shart emas.",
      ru: "Сразу узнавайте, когда клиенту нужен сотрудник, он недоволен или оставил контакты, — и отвечайте ему прямо на уведомление. Держать панель открытой не нужно.",
    },
  "Telegram alerts aren't switched on for this workspace yet.": {
    uz: "Bu ish maydoni uchun Telegram bildirishnomalari hali yoqilmagan.",
    ru: "Уведомления в Telegram для этого пространства ещё не включены.",
  },
  "For the administrator: create a bot with @BotFather and set its token as TEAM_TELEGRAM_BOT_TOKEN in the Convex environment.":
    {
      uz: "Administrator uchun: @BotFather orqali bot yarating va uning tokenini Convex muhitida TEAM_TELEGRAM_BOT_TOKEN sifatida o'rnating.",
      ru: "Для администратора: создайте бота через @BotFather и укажите его токен как TEAM_TELEGRAM_BOT_TOKEN в окружении Convex.",
    },
  "Your Telegram": {
    uz: "Telegram'ingiz",
    ru: "Ваш Telegram",
  },
  "Alerts go to your own Telegram. Everyone on your team connects their own.": {
    uz: "Bildirishnomalar o'z Telegram'ingizga keladi. Jamoadagi har kim o'zinikini ulaydi.",
    ru: "Уведомления приходят в ваш личный Telegram. Каждый в команде подключает свой.",
  },
  "What to send you": {
    uz: "Sizga nima yuborilsin",
    ru: "Что вам присылать",
  },
  "Choose what's worth a buzz in your pocket.": {
    uz: "Qaysi voqealar uchun telefoningiz jiringlashi kerakligini tanlang.",
    ru: "Выберите, ради чего стоит отвлекаться на телефон.",
  },
  "Everything you can do without opening the dashboard.": {
    uz: "Panelni ochmasdan qila oladigan hamma narsa.",
    ru: "Всё, что можно сделать, не открывая панель.",
  },
  "People on your team who get alerts in Telegram.": {
    uz: "Jamoangizdagi Telegram'da bildirishnoma oladigan odamlar.",
    ru: "Участники команды, которые получают уведомления в Telegram.",
  },
  Worse: {
    uz: "Yomonroq",
    ru: "Хуже",
  },
  Changed: {
    uz: "O'zgardi",
    ru: "Изменилось",
  },
  Better: {
    uz: "Yaxshiroq",
    ru: "Лучше",
  },
  Same: {
    uz: "Bir xil",
    ru: "Так же",
  },
  "Hands over to a person": {
    uz: "Xodimga o'tkazadi",
    ru: "Передаёт сотруднику",
  },
  "Closes the conversation": {
    uz: "Suhbatni yopadi",
    ru: "Закрывает диалог",
  },
  "Uses Google Sheets": {
    uz: "Google Sheets'dan foydalanadi",
    ru: "Использует Google Sheets",
  },
  "Uses Google Calendar": {
    uz: "Google Calendar'dan foydalanadi",
    ru: "Использует Google Calendar",
  },
  "Calls your API": {
    uz: "API'ingizga murojaat qiladi",
    ru: "Обращается к вашему API",
  },
  "Uses a custom tool": {
    uz: "Maxsus vositadan foydalanadi",
    ru: "Использует свой инструмент",
  },
  "Customers were told": {
    uz: "Mijozlarga aytilgan",
    ru: "Клиентам ответили",
  },
  "With your changes": {
    uz: "O'zgarishlaringiz bilan",
    ru: "С вашими изменениями",
  },
  "(no reply)": {
    uz: "(javob yo'q)",
    ru: "(нет ответа)",
  },
  "Test before publishing": {
    uz: "E'lon qilishdan oldin sinab ko'ring",
    ru: "Проверка перед публикацией",
  },
  "Real questions your customers asked, answered again with your draft. Nothing is sent to anyone, and bookings or other actions don't really run.":
    {
      uz: "Mijozlaringiz bergan haqiqiy savollarga qoralamangiz bilan qaytadan javob beriladi. Hech kimga hech narsa yuborilmaydi, bron va boshqa amallar aslida bajarilmaydi.",
      ru: "На реальные вопросы ваших клиентов отвечает ваш черновик. Никому ничего не отправляется, бронирования и другие действия на самом деле не выполняются.",
    },
  "See how your draft answers the questions customers really ask, before they see it.":
    {
      uz: "Qoralamangiz mijozlarning haqiqiy savollariga qanday javob berishini ular ko'rishidan oldin ko'ring.",
      ru: "Посмотрите, как черновик отвечает на настоящие вопросы клиентов, — раньше, чем это увидят они.",
    },
  "Run the check": {
    uz: "Tekshirishni boshlash",
    ru: "Запустить проверку",
  },
  "Comparing the answers…": {
    uz: "Javoblar solishtirilmoqda…",
    ru: "Сравниваем ответы…",
  },
  "Answering the questions…": {
    uz: "Savollarga javob berilmoqda…",
    ru: "Отвечаем на вопросы…",
  },
  "Collecting real questions…": {
    uz: "Haqiqiy savollar yig'ilmoqda…",
    ru: "Собираем реальные вопросы…",
  },
  "The check didn't finish. Try running it again.": {
    uz: "Tekshirish yakunlanmadi. Qaytadan urinib ko'ring.",
    ru: "Проверка не завершилась. Попробуйте запустить её снова.",
  },
  "There are no customer questions to test with yet. Once customers chat with your assistant, this check uses their real questions.":
    {
      uz: "Sinash uchun hali mijoz savollari yo'q. Mijozlar yordamchingiz bilan yozishgach, bu tekshiruv ularning haqiqiy savollaridan foydalanadi.",
      ru: "Пока нет вопросов клиентов для проверки. Когда клиенты начнут общаться с ассистентом, проверка будет использовать их реальные вопросы.",
    },
  "Your draft has changed since this check. Run it again to see the latest version.":
    {
      uz: "Bu tekshiruvdan keyin qoralamangiz o'zgardi. Oxirgi versiyani ko'rish uchun qaytadan ishga tushiring.",
      ru: "Черновик изменился после этой проверки. Запустите её снова, чтобы увидеть последнюю версию.",
    },
  "Check again": {
    uz: "Qayta tekshirish",
    ru: "Проверить снова",
  },
  "Publish anyway": {
    uz: "Baribir e'lon qilish",
    ru: "Всё равно опубликовать",
  },
  "Test first": {
    uz: "Avval sinash",
    ru: "Сначала проверить",
  },
  "Couldn't start the check": {
    uz: "Tekshirishni boshlab bo'lmadi",
    ru: "Не удалось запустить проверку",
  },
  "Choose one of the listed waiting times.": {
    uz: "Ro'yxatdagi kutish vaqtlaridan birini tanlang.",
    ru: "Выберите одно из предложенных времён ожидания.",
  },
  "The follow-up message is too long.": {
    uz: "Eslatma matni juda uzun.",
    ru: "Текст напоминания слишком длинный.",
  },
  "Write the follow-up message, or let the assistant write it.": {
    uz: "Eslatma matnini yozing yoki uni yordamchi yozsin.",
    ru: "Напишите текст напоминания или доверьте его ассистенту.",
  },
  "Write the message first.": {
    uz: "Avval xabarni yozing.",
    ru: "Сначала напишите сообщение.",
  },
  "The message is too long for Telegram.": {
    uz: "Xabar Telegram uchun juda uzun.",
    ru: "Сообщение слишком длинное для Telegram.",
  },
  "Choose at least one channel.": {
    uz: "Kamida bitta kanalni tanlang.",
    ru: "Выберите хотя бы один канал.",
  },
  "Broadcasts are part of the paid plan.": {
    uz: "Xabarnomalar pullik tarifga kiradi.",
    ru: "Рассылки доступны на платном тарифе.",
  },
  "You have sent several broadcasts in the last hour. Please wait a little.": {
    uz: "So'nggi bir soatda bir nechta xabar yubordingiz. Biroz kuting.",
    ru: "За последний час вы отправили несколько рассылок. Пожалуйста, немного подождите.",
  },
  "Testing changes is part of the paid plan.": {
    uz: "O'zgarishlarni sinash pullik tarifga kiradi.",
    ru: "Проверка изменений доступна на платном тарифе.",
  },
  "You have run several checks this hour. Please try again a little later.": {
    uz: "Bu soatda bir nechta tekshiruv o'tkazdingiz. Birozdan keyin qayta urinib ko'ring.",
    ru: "За этот час вы запускали несколько проверок. Попробуйте чуть позже.",
  },
  "Too many connection links. Please wait a little and try again.": {
    uz: "Ulanish havolalari juda ko'p. Biroz kutib, qayta urinib ko'ring.",
    ru: "Слишком много ссылок для подключения. Подождите немного и попробуйте снова.",
  },
  "Too many test alerts. Please wait a little and try again.": {
    uz: "Sinov bildirishnomalari juda ko'p. Biroz kutib, qayta urinib ko'ring.",
    ru: "Слишком много тестовых уведомлений. Подождите немного и попробуйте снова.",
  },
  "Connect Telegram first.": {
    uz: "Avval Telegram'ni ulang.",
    ru: "Сначала подключите Telegram.",
  },
  "Telegram alerts are not set up on this server yet.": {
    uz: "Bu serverda Telegram bildirishnomalari hali sozlanmagan.",
    ru: "Уведомления в Telegram на этом сервере ещё не настроены.",
  },
  "Both the question and the answer are needed.": {
    uz: "Savol ham, javob ham kerak.",
    ru: "Нужны и вопрос, и ответ.",
  },
  "You have taught a lot of answers at once. Please wait a moment.": {
    uz: "Birdaniga juda ko'p javob o'rgatdingiz. Biroz kuting.",
    ru: "Вы обучили слишком много ответов подряд. Подождите немного.",
  },
  "Remove a taught answer instead of dismissing it.": {
    uz: "O'rgatilgan javobni yopish o'rniga o'chiring.",
    ru: "Выученный ответ нужно удалить, а не скрыть.",
  },
  "conversation analysed": {
    uz: "ta suhbat tahlil qilindi",
    ru: "диалог проанализирован",
  },
  "conversations analysed": {
    uz: "ta suhbat tahlil qilindi",
    ru: "диалогов проанализировано",
  },
  "Analysed in this window": {
    uz: "Shu davrda tahlil qilingan",
    ru: "Проанализировано за период",
  },
  "Resolved by the assistant": {
    uz: "Yordamchi hal qildi",
    ru: "Решено ассистентом",
  },
  "Solved without your team": {
    uz: "Jamoangizsiz hal qilingan",
    ru: "Решено без вашей команды",
  },
  "Handed to a person": {
    uz: "Xodimga o'tkazilgan",
    ru: "Передано сотруднику",
  },
  "Share of conversations your team took over": {
    uz: "Jamoangiz o'z zimmasiga olgan suhbatlar ulushi",
    ru: "Доля диалогов, которые взяла команда",
  },
  "Answered fully": {
    uz: "To'liq javob berildi",
    ru: "Полный ответ",
  },
  "Customers who got a complete answer": {
    uz: "To'liq javob olgan mijozlar",
    ru: "Клиенты, получившие полный ответ",
  },
  "First human reply": {
    uz: "Xodimning birinchi javobi",
    ru: "Первый ответ сотрудника",
  },
  "From the customer's first message to your team's reply": {
    uz: "Mijozning birinchi xabaridan jamoangiz javobigacha",
    ru: "От первого сообщения клиента до ответа команды",
  },
  "Time saved": {
    uz: "Tejalgan vaqt",
    ru: "Сэкономлено времени",
  },
  "Support minutes the assistant handled for you": {
    uz: "Yordamchi siz uchun bajargan daqiqalar",
    ru: "Минуты поддержки, которые ассистент взял на себя",
  },
  Outcomes: {
    uz: "Natijalar",
    ru: "Итоги",
  },
  "How every conversation in this window ended.": {
    uz: "Shu davrdagi har bir suhbat qanday yakunlangani.",
    ru: "Чем закончился каждый диалог за этот период.",
  },
  "Once customers talk to your assistant, this shows how much it handled on its own and where your team stepped in.":
    {
      uz: "Mijozlar yordamchingiz bilan yozisha boshlagach, bu yerda u qanchasini o'zi hal qilgani va jamoangiz qayerda aralashgani ko'rinadi.",
      ru: "Когда клиенты начнут общаться с ассистентом, здесь будет видно, сколько он решил сам и где подключалась команда.",
    },
  "Questions the assistant couldn't answer. Each one you answer stops the next customer from waiting.":
    {
      uz: "Yordamchi javob bera olmagan savollar. Har biriga javob bersangiz, keyingi mijoz kutib qolmaydi.",
      ru: "Вопросы, на которые ассистент не ответил. Каждый ваш ответ избавит следующего клиента от ожидания.",
    },
  "Each square is 1% of conversations": {
    uz: "Har bir katak suhbatlarning 1% i",
    ru: "Каждый квадрат — 1% диалогов",
  },
  "Everyone who left their details in your chat or wrote to you on Telegram, WhatsApp or Instagram.":
    {
      uz: "Chatingizda ma'lumot qoldirgan yoki Telegram, WhatsApp yoki Instagram'da sizga yozgan hamma.",
      ru: "Все, кто оставил контакты в чате или написал вам в Telegram, WhatsApp или Instagram.",
    },
  "People who left their details": {
    uz: "Ma'lumot qoldirganlar",
    ru: "Оставили контакты",
  },
  "Handed to your team, customer spoke last": {
    uz: "Jamoangizga o'tkazilgan, oxirgi xabar mijozdan",
    ru: "Переданы команде, последним писал клиент",
  },
  "Arrived in the last 7 days": {
    uz: "So'nggi 7 kunda kelganlar",
    ru: "Пришли за последние 7 дней",
  },
  "Left details without a chat, worth a hello": {
    uz: "Suhbatsiz ma'lumot qoldirgan — salom yozishga arziydi",
    ru: "Оставили контакты без чата — стоит написать",
  },
  "Top channel": {
    uz: "Asosiy kanal",
    ru: "Главный канал",
  },
  "Where most leads came from": {
    uz: "Ko'pchilik lidlar qayerdan kelgan",
    ru: "Откуда пришло больше всего лидов",
  },
  People: {
    uz: "Odamlar",
    ru: "Люди",
  },
  "Filter, search and reach out in one click.": {
    uz: "Saralang, qidiring va bir bosishda bog'laning.",
    ru: "Фильтруйте, ищите и связывайтесь в один клик.",
  },
  Arrivals: {
    uz: "Kelganlar",
    ru: "Поступления",
  },
  "New leads per day. Hover a day to read it.": {
    uz: "Kunlik yangi lidlar. Kunni ko'rish uchun ustiga olib boring.",
    ru: "Новые лиды по дням. Наведите на день, чтобы посмотреть.",
  },
  "No one has left their details yet": {
    uz: "Hali hech kim ma'lumot qoldirmagan",
    ru: "Пока никто не оставил контакты",
  },
  "Who each customer is, what they asked and how it ended, so nobody has to repeat themselves.":
    {
      uz: "Har bir mijoz kim, nima so'ragan va qanday yakunlangan — hech kim takrorlashiga to'g'ri kelmaydi.",
      ru: "Кто каждый клиент, что спрашивал и чем всё закончилось — чтобы никому не пришлось повторяться.",
    },
  "Customers remembered": {
    uz: "Eslab qolingan mijozlar",
    ru: "Клиентов в памяти",
  },
  "People your assistant keeps notes on": {
    uz: "Yordamchingiz qayd yuritadigan odamlar",
    ru: "Люди, о которых ассистент ведёт заметки",
  },
  "The history those notes are built from": {
    uz: "Qaydlar asosidagi tarix",
    ru: "История, из которой собраны заметки",
  },
  "Came back this month": {
    uz: "Shu oy qaytib kelganlar",
    ru: "Вернулись в этом месяце",
  },
  "Returning customers in the last 30 days": {
    uz: "So'nggi 30 kunda qaytgan mijozlar",
    ru: "Вернувшиеся клиенты за 30 дней",
  },
  "Needed your team": {
    uz: "Jamoangiz kerak bo'lgan",
    ru: "Нужна была команда",
  },
  "Read their history before you reply": {
    uz: "Javob berishdan oldin tarixini o'qing",
    ru: "Прочитайте историю перед ответом",
  },
  "No one to remember yet": {
    uz: "Hali eslab qoladigan hech kim yo'q",
    ru: "Пока некого запоминать",
  },
  "Price lists, policies, FAQs and web pages your assistant answers from, in your own words, not guesses.":
    {
      uz: "Narxlar ro'yxati, qoidalar, savol-javoblar va veb-sahifalar — yordamchingiz taxmin bilan emas, sizning so'zlaringiz bilan javob beradi.",
      ru: "Прайс-листы, правила, ответы на вопросы и веб-страницы, по которым отвечает ассистент, — вашими словами, а не догадками.",
    },
  "Documents and pages added": {
    uz: "Qo'shilgan hujjat va sahifalar",
    ru: "Добавлено документов и страниц",
  },
  "Your assistant answers from these": {
    uz: "Yordamchingiz shulardan javob beradi",
    ru: "Ассистент отвечает по ним",
  },
  "Needs attention": {
    uz: "E'tibor kerak",
    ru: "Требует внимания",
  },
  "Still being read, or failed": {
    uz: "Hali o'qilmoqda yoki xato bilan tugagan",
    ru: "Ещё читаются или с ошибкой",
  },
  "Reused instead of written again": {
    uz: "Qayta yozish o'rniga qayta ishlatiladi",
    ru: "Используются повторно вместо новых",
  },
  "Times reused": {
    uz: "Qayta ishlatilgan",
    ru: "Использовано повторно",
  },
  "Answers served from the saved set": {
    uz: "Saqlangan javoblardan berilgan",
    ru: "Ответы из сохранённых",
  },
  "Ask your knowledge base": {
    uz: "Bilim bazangizdan so'rang",
    ru: "Спросите базу знаний",
  },
  Clear: {
    uz: "Tozalash",
    ru: "Очистить",
  },
  Saved: {
    uz: "Saqlangan",
    ru: "Сохранено",
  },
  Reused: {
    uz: "Qayta ishlatilgan",
    ru: "Использовано",
  },
  "Match different wording": {
    uz: "Boshqacha so'zlarga mos keladi",
    ru: "Узнают другие формулировки",
  },
  "Last reused": {
    uz: "Oxirgi marta ishlatilgan",
    ru: "Последнее использование",
  },
  "Teach your assistant what your business knows": {
    uz: "Yordamchingizga biznesingiz biladigan narsalarni o'rgating",
    ru: "Научите ассистента тому, что знает ваш бизнес",
  },
  "Answer from Telegram": {
    uz: "Telegram'dan javob berish",
    ru: "Отвечать из Telegram",
  },
  "Answers your team gave in chats, and questions your assistant couldn't answer. Approve one and your assistant answers it on its own from then on.":
    {
      uz: "Jamoangiz chatlarda bergan javoblar va yordamchingiz javob bera olmagan savollar. Birini tasdiqlang — shundan keyin yordamchingiz unga o'zi javob beradi.",
      ru: "Ответы команды из чатов и вопросы, на которые ассистент не ответил. Одобрите — и дальше ассистент будет отвечать сам.",
    },
  "Customers asked, the assistant didn't know": {
    uz: "Mijozlar so'radi, yordamchi bilmadi",
    ru: "Клиенты спросили, ассистент не знал",
  },
  Answers: {
    uz: "Javoblar",
    ru: "Ответы",
  },
  "Check in automatically with customers who went quiet, and message everyone who wrote to you at once.":
    {
      uz: "Jim qolgan mijozlardan avtomatik hol so'rang va sizga yozgan hammaga birdaniga xabar yuboring.",
      ru: "Автоматически напоминайте замолчавшим клиентам и пишите сразу всем, кто вам писал.",
    },
  "Follow-ups on": {
    uz: "Eslatmalar yoqilgan",
    ru: "Напоминания включены",
  },
  "Follow-ups off": {
    uz: "Eslatmalar o'chirilgan",
    ru: "Напоминания выключены",
  },
  "Broadcasts sent": {
    uz: "Yuborilgan xabarnomalar",
    ru: "Отправлено рассылок",
  },
  "Most recent 20": {
    uz: "Oxirgi 20 tasi",
    ru: "Последние 20",
  },
  "What your assistant sent, and who came back.": {
    uz: "Yordamchingiz nima yubordi va kim qaytdi.",
    ru: "Что отправил ассистент и кто вернулся.",
  },
  "New broadcast": {
    uz: "Yangi xabarnoma",
    ru: "Новая рассылка",
  },
  "Delivery progress for your latest broadcasts.": {
    uz: "So'nggi xabarnomalaringiz yetkazilishi.",
    ru: "Ход доставки последних рассылок.",
  },
  "No broadcasts yet. Sent ones appear here with their delivery count.": {
    uz: "Hali xabarnoma yo'q. Yuborilganlari yetkazilganlar soni bilan shu yerda ko'rinadi.",
    ru: "Рассылок пока нет. Отправленные появятся здесь с числом доставок.",
  },
  "Know the moment a customer needs a person, seems unhappy or leaves their contact details, and answer by replying to the alert.":
    {
      uz: "Mijozga xodim kerak bo'lsa, u norozi bo'lsa yoki aloqa ma'lumotlarini qoldirsa — darhol biling va bildirishnomaga javob yozib, unga javob bering.",
      ru: "Сразу узнавайте, когда клиенту нужен сотрудник, он недоволен или оставил контакты, — и отвечайте прямо на уведомление.",
    },
  "No one on your team is connected yet.": {
    uz: "Jamoangizdan hali hech kim ulanmagan.",
    ru: "Из команды пока никто не подключён.",
  },
  "Take a copy of this organization (widget, knowledge base, saved replies, workflows, keys and webhooks) and bring it into another. Customer conversations stay where they are.":
    {
      uz: "Bu tashkilotning nusxasini oling — vidjet, bilim bazasi, saqlangan javoblar, workflowlar, kalitlar va webhooklar — va boshqasiga olib o'ting. Mijozlar bilan suhbatlar joyida qoladi.",
      ru: "Сделайте копию этой организации — виджет, база знаний, шаблоны ответов, workflow, ключи и вебхуки — и перенесите её в другую. Диалоги с клиентами остаются на месте.",
    },
  "Put your assistant on your website and the messaging apps your customers already use.":
    {
      uz: "Yordamchingizni saytingizga va mijozlaringiz foydalanadigan messenjerlarga qo'ying.",
      ru: "Разместите ассистента на сайте и в мессенджерах, которыми пользуются ваши клиенты.",
    },
  "needs attention": {
    uz: "e'tibor talab qiladi",
    ru: "требует внимания",
  },
  "need attention": {
    uz: "e'tibor talab qiladi",
    ru: "требуют внимания",
  },
  "messaging apps connected": {
    uz: "messenjer ulangan",
    ru: "мессенджеров подключено",
  },
  "What your assistant can look up and do in the apps you already use, while the customer is still chatting.":
    {
      uz: "Yordamchingiz siz foydalanadigan ilovalarda nimani topa oladi va bajara oladi — mijoz hali yozishayotgan paytda.",
      ru: "Что ассистент может найти и сделать в ваших приложениях — пока клиент ещё в чате.",
    },
  "Connect the apps you already use and your assistant can check an order, book a meeting or add a lead, while the customer is still chatting.":
    {
      uz: "Foydalanadigan ilovalaringizni ulang — yordamchingiz buyurtmani tekshiradi, uchrashuvga yozadi yoki lid qo'shadi, mijoz hali yozishayotgan paytda.",
      ru: "Подключите приложения, которыми пользуетесь, — и ассистент проверит заказ, запишет на встречу или добавит лида, пока клиент ещё в чате.",
    },
  "All connected apps switched off": {
    uz: "Barcha ulangan ilovalar o'chirilgan",
    ru: "Все подключённые приложения выключены",
  },
  "Keys let your developers start chats, read conversations and keep the knowledge base up to date from your website, app or CRM.":
    {
      uz: "Kalitlar dasturchilaringizga saytingiz, ilovangiz yoki CRM'dan chat boshlash, suhbatlarni o'qish va bilim bazasini yangilab turish imkonini beradi.",
      ru: "Ключи позволяют вашим разработчикам начинать чаты, читать диалоги и обновлять базу знаний с сайта, из приложения или CRM.",
    },
  "API on": {
    uz: "API yoqilgan",
    ru: "API включён",
  },
  "API off": {
    uz: "API o'chirilgan",
    ru: "API выключен",
  },
  Access: {
    uz: "Kirish",
    ru: "Доступ",
  },
  "Where your developers send requests, and the switch for every key at once.":
    {
      uz: "Dasturchilaringiz so'rov yuboradigan manzil va barcha kalitlar uchun yagona tugma.",
      ru: "Куда разработчики отправляют запросы, и общий выключатель для всех ключей.",
    },
  "Team members connected": {
    uz: "Ulangan jamoa a'zolari",
    ru: "Подключено участников",
  },
  "Each person connects their own Telegram": {
    uz: "Har kim o'z Telegram'ini ulaydi",
    ru: "Каждый подключает свой Telegram",
  },
  "Alerts you get": {
    uz: "Siz oladigan bildirishnomalar",
    ru: "Ваши уведомления",
  },
  "Out of 5 kinds of alert": {
    uz: "5 turdagi bildirishnomadan",
    ru: "Из 5 видов уведомлений",
  },
  "Every Monday at 9:00": {
    uz: "Har dushanba soat 9:00 da",
    ru: "Каждый понедельник в 9:00",
  },
  On: {
    uz: "Yoqilgan",
    ru: "Вкл.",
  },
  Off: {
    uz: "O'chirilgan",
    ru: "Выкл.",
  },
  "Switch on Telegram alerts": {
    uz: "Telegram bildirishnomalarini yoqing",
    ru: "Включите уведомления в Telegram",
  },
  "One setting on the server, done once for everyone.": {
    uz: "Serverda bitta sozlama — hamma uchun bir marta.",
    ru: "Одна настройка на сервере — один раз для всех.",
  },
  "Create a bot with @BotFather in Telegram and copy its token.": {
    uz: "Telegram'da @BotFather orqali bot yarating va uning tokenini nusxalang.",
    ru: "Создайте бота через @BotFather в Telegram и скопируйте его токен.",
  },
  "Set it as TEAM_TELEGRAM_BOT_TOKEN in the Convex environment.": {
    uz: "Uni Convex muhitida TEAM_TELEGRAM_BOT_TOKEN sifatida o'rnating.",
    ru: "Укажите его как TEAM_TELEGRAM_BOT_TOKEN в окружении Convex.",
  },
  "Come back here and tap “Connect Telegram”. Each team member does this once.":
    {
      uz: "Shu yerga qaytib, «Telegram'ni ulash»ni bosing — har bir jamoa a'zosi buni bir marta qiladi.",
      ru: "Вернитесь сюда и нажмите «Подключить Telegram» — каждый участник делает это один раз.",
    },
  Preview: {
    uz: "Ko'rinishi",
    ru: "Предпросмотр",
  },
  "What an alert looks like. Reply to it and the customer gets your answer.": {
    uz: "Bildirishnoma qanday ko'rinadi — unga javob yozsangiz, mijoz javobingizni oladi.",
    ru: "Так выглядит уведомление — ответьте на него, и клиент получит ваш ответ.",
  },
  "wants to talk to a person · Instagram": {
    uz: "xodim bilan gaplashmoqchi · Instagram",
    ru: "просит сотрудника · Instagram",
  },
  "“Do you deliver to Samarkand? I need it by Friday.”": {
    uz: "“Samarqandga yetkazib berasizmi? Juma kunigacha kerak.”",
    ru: "«Доставляете в Самарканд? Нужно к пятнице.»",
  },
  "↩️ Reply to this message to answer.": {
    uz: "↩️ Javob berish uchun shu xabarga javob yozing.",
    ru: "↩️ Ответьте на это сообщение, чтобы написать клиенту.",
  },
  "Open in Osonflow": {
    uz: "Osonflow'da ochish",
    ru: "Открыть в Osonflow",
  },
  "✓ Mark resolved": {
    uz: "✓ Hal qilindi",
    ru: "✓ Решено",
  },
  "Yes, delivery to Samarkand takes 2 days.": {
    uz: "Ha — Samarqandga yetkazish 2 kun oladi.",
    ru: "Да — доставка в Самарканд занимает 2 дня.",
  },
  "✓ Sent to Dilnoza.": {
    uz: "✓ Dilnozaga yuborildi.",
    ru: "✓ Отправлено: Дилноза.",
  },
  "A visitor leaves their name and email in your chat widget.": {
    uz: "Tashrif buyuruvchi chat vidjetida ismi va emailini qoldiradi.",
    ru: "Посетитель оставляет имя и email в чате на сайте.",
  },
  "Someone writes to your Telegram bot.": {
    uz: "Kimdir Telegram botingizga yozadi.",
    ru: "Кто-то пишет вашему Telegram-боту.",
  },
  "A customer messages your business number.": {
    uz: "Mijoz biznes raqamingizga yozadi.",
    ru: "Клиент пишет на ваш бизнес-номер.",
  },
  "Someone sends your account a direct message.": {
    uz: "Kimdir akkauntingizga shaxsiy xabar yuboradi.",
    ru: "Кто-то отправляет вашему аккаунту личное сообщение.",
  },
  "Connect messaging apps": {
    uz: "Messenjerlarni ulash",
    ru: "Подключить мессенджеры",
  },
  "Set up your widget": {
    uz: "Vidjetni sozlang",
    ru: "Настроить виджет",
  },
  "Your team answers a customer": {
    uz: "Jamoangiz mijozga javob beradi",
    ru: "Команда отвечает клиенту",
  },
  "In the inbox or straight from Telegram, the way you already do.": {
    uz: "Kiruvchi xabarlarda yoki to'g'ridan-to'g'ri Telegram'dan — odatdagidek.",
    ru: "В почте или прямо из Telegram — как вы и привыкли.",
  },
  "The answer lands here": {
    uz: "Javob shu yerga tushadi",
    ru: "Ответ попадает сюда",
  },
  "Prices, policies and how-tos worth keeping are picked out for you, and so are questions the assistant couldn't answer.":
    {
      uz: "Saqlashga arziydigan narxlar, qoidalar va yo'riqnomalar siz uchun ajratib olinadi — yordamchi javob bera olmagan savollar ham.",
      ru: "Цены, правила и инструкции, которые стоит сохранить, отбираются для вас — как и вопросы, на которые ассистент не ответил.",
    },
  "Approve it once": {
    uz: "Bir marta tasdiqlang",
    ru: "Одобрите один раз",
  },
  "It goes into your knowledge base, and your assistant answers it on its own from then on.":
    {
      uz: "U bilim bazangizga tushadi va yordamchingiz shundan keyin unga o'zi javob beradi.",
      ru: "Ответ попадает в базу знаний, и дальше ассистент отвечает сам.",
    },
  "Connect Telegram, Instagram or WhatsApp": {
    uz: "Telegram, Instagram yoki WhatsApp'ni ulang",
    ru: "Подключите Telegram, Instagram или WhatsApp",
  },
  "to send broadcasts.": {
    uz: "— xabarnoma yuborish uchun.",
    ru: "— чтобы отправлять рассылки.",
  },
  "Handed to your team": {
    uz: "Jamoangizga o'tkazilgan",
    ru: "Передано команде",
  },
  "Still open": {
    uz: "Hali ochiq",
    ru: "Ещё открыт",
  },
  "Talk to customers": {
    uz: "Mijozlar bilan muloqot",
    ru: "Общение с клиентами",
  },
  "Voice calls": {
    uz: "Ovozli qo'ng'iroqlar",
    ru: "Голосовые звонки",
  },
  Knowledge: {
    uz: "Bilimlar",
    ru: "Знания",
  },
  "Put it on your website": {
    uz: "Saytingizga joylang",
    ru: "Разместите на сайте",
  },
  Widget: {
    uz: "Vidjet",
    ru: "Виджет",
  },
  "See results": {
    uz: "Natijalar",
    ru: "Результаты",
  },
  Settings: {
    uz: "Sozlamalar",
    ru: "Настройки",
  },
  "Plans & billing": {
    uz: "Tariflar va to'lov",
    ru: "Тарифы и оплата",
  },
  "Good morning": {
    uz: "Xayrli tong",
    ru: "Доброе утро",
  },
  "Good afternoon": {
    uz: "Xayrli kun",
    ru: "Добрый день",
  },
  "Good evening": {
    uz: "Xayrli kech",
    ru: "Добрый вечер",
  },
  "Edit widget": {
    uz: "Vidjetni tahrirlash",
    ru: "Изменить виджет",
  },
  "Open inbox": {
    uz: "Suhbatlarni ochish",
    ru: "Открыть входящие",
  },
  "Key saved": {
    uz: "Kalit saqlandi",
    ru: "Ключ сохранён",
  },
  "No key yet": {
    uz: "Kalit hali yo'q",
    ru: "Ключа пока нет",
  },
  "Nothing added yet": {
    uz: "Hali hech narsa qo'shilmagan",
    ru: "Пока ничего не добавлено",
  },
  "10+ sources added": {
    uz: "10 tadan ortiq manba qo'shildi",
    ru: "Добавлено больше 10 источников",
  },
  "Still on the defaults": {
    uz: "Hali standart ko'rinishda",
    ru: "Пока стандартный вид",
  },
  "A visitor has opened it": {
    uz: "Mehmon vidjetni ochdi",
    ru: "Посетитель уже открыл виджет",
  },
  "No visitors yet": {
    uz: "Hali mehmonlar yo'q",
    ru: "Посетителей пока нет",
  },
  "Waiting for the first one": {
    uz: "Birinchi suhbat kutilmoqda",
    ru: "Ждём первый диалог",
  },
  Payments: {
    uz: "To'lovlar",
    ru: "Платежи",
  },
  "No card": {
    uz: "Karta yo'q",
    ru: "Карта не привязана",
  },
  "Finish setting up": {
    uz: "Sozlashni yakunlang",
    ru: "Завершите настройку",
  },
  "A few short steps before your assistant can answer customers.": {
    uz: "Yordamchingiz mijozlarga javob berishi uchun bir necha qisqa qadam qoldi.",
    ru: "Несколько коротких шагов — и ассистент начнёт отвечать клиентам.",
  },
  "Steps done": {
    uz: "Bajarilgan qadamlar",
    ru: "Шагов выполнено",
  },
  "Last 7 days": {
    uz: "Oxirgi 7 kun",
    ru: "Последние 7 дней",
  },
  chat: {
    uz: "chat",
    ru: "чат",
  },
  voice: {
    uz: "ovozli",
    ru: "голос",
  },
  "Answered by AI": {
    uz: "AI javob berdi",
    ru: "Ответил AI",
  },
  "Resolved without a teammate": {
    uz: "Xodimsiz hal qilindi",
    ru: "Решено без сотрудника",
  },
  "Right now": {
    uz: "Hozir",
    ru: "Сейчас",
  },
  "Handed over by the assistant": {
    uz: "Yordamchi topshirgan",
    ru: "Передано ассистентом",
  },
  "New leads": {
    uz: "Yangi lidlar",
    ru: "Новые лиды",
  },
  "in total": {
    uz: "jami",
    ru: "всего",
  },
  "All conversations": {
    uz: "Barcha suhbatlar",
    ru: "Все разговоры",
  },
  "Conversations your assistant handed to a person.": {
    uz: "Yordamchingiz xodimga topshirgan suhbatlar.",
    ru: "Разговоры, которые ассистент передал человеку.",
  },
  "Nothing is waiting for you": {
    uz: "Sizni kutayotgan narsa yo'q",
    ru: "Вас ничего не ждёт",
  },
  "When your assistant hands a conversation over, it shows up here.": {
    uz: "Yordamchi suhbatni topshirganda, u shu yerda paydo bo'ladi.",
    ru: "Когда ассистент передаст разговор, он появится здесь.",
  },
  "Teach answers": {
    uz: "Javoblarni o'rgatish",
    ru: "Обучить ответам",
  },
  "Questions it couldn't answer": {
    uz: "Javob bera olmagan savollar",
    ru: "Вопросы без ответа",
  },
  "Your assistant had an answer for every question this week.": {
    uz: "Bu hafta yordamchingiz har bir savolga javob topdi.",
    ru: "На этой неделе ассистент ответил на все вопросы.",
  },
  "What customers ask about": {
    uz: "Mijozlar nima haqida so'raydi",
    ru: "О чём спрашивают клиенты",
  },
  "Topics appear here once customers start writing in.": {
    uz: "Mijozlar yoza boshlagach, mavzular shu yerda chiqadi.",
    ru: "Темы появятся, когда клиенты начнут писать.",
  },
  "Opens on": {
    uz: "Ochilganda",
    ru: "Открывается на",
  },
  "What a visitor sees the moment the widget opens. Past chats and help articles stay one tap away either way.":
    {
      uz: "Vidjet ochilganda tashrif buyuruvchi birinchi nimani ko'radi. Oldingi suhbatlar va yordam maqolalari har doim bir bosishda.",
      ru: "Что посетитель видит сразу при открытии виджета. Прошлые чаты и статьи помощи в любом случае в одном касании.",
    },
  "The conversation": {
    uz: "Suhbat",
    ru: "Разговор",
  },
  "Visitors type straight away": {
    uz: "Tashrif buyuruvchi darhol yozadi",
    ru: "Посетитель сразу пишет",
  },
  "The home screen": {
    uz: "Bosh ekran",
    ru: "Главный экран",
  },
  "Greeting and help articles first": {
    uz: "Avval salomlashuv va yordam maqolalari",
    ru: "Сначала приветствие и статьи помощи",
  },
  "Talk to a person button": {
    uz: "«Xodim bilan gaplashish» tugmasi",
    ru: "Кнопка «Поговорить с человеком»",
  },
  "Offered under the assistant's replies so a visitor can ask for a teammate.":
    {
      uz: "Yordamchi javoblari ostida chiqadi, tashrif buyuruvchi xodimni chaqira oladi.",
      ru: "Показывается под ответами ассистента, чтобы посетитель мог позвать сотрудника.",
    },
  "Your day at a glance: what is waiting for you, and how the assistant did this week.":
    {
      uz: "Kuningiz bir qarashda: sizni nima kutmoqda va yordamchi bu hafta qanday ishladi.",
      ru: "Ваш день одним взглядом: что вас ждёт и как ассистент сработал за неделю.",
    },
  "Messages sent later to people who asked for something, so nobody is forgotten.":
    {
      uz: "Biror narsa so'raganlarga keyinroq yuboriladigan xabarlar — hech kim unutilmaydi.",
      ru: "Сообщения, отправляемые позже тем, кто что-то просил, — никто не забыт.",
    },
  "Who has been in touch, and what the assistant remembers about them.": {
    uz: "Kim bog'langan va yordamchi ular haqida nimani eslaydi.",
    ru: "Кто обращался и что ассистент о них помнит.",
  },
  "What it knows and what it is allowed to do.": {
    uz: "U nimani biladi va nima qilishiga ruxsat bor.",
    ru: "Что он знает и что ему разрешено делать.",
  },
  "Questions it could not answer, with suggested replies for you to approve or correct.":
    {
      uz: "Javob bera olmagan savollar va siz tasdiqlashingiz yoki tuzatishingiz uchun taklif qilingan javoblar.",
      ru: "Вопросы без ответа с предложенными ответами — подтвердите или исправьте.",
    },
  "A message to your team's Telegram when a customer needs a person.": {
    uz: "Mijozga xodim kerak bo'lganda jamoangiz Telegramiga xabar.",
    ru: "Сообщение в Telegram вашей команды, когда клиенту нужен человек.",
  },
  "Check it weekly.": {
    uz: "Har hafta tekshiring.",
    ru: "Проверяйте еженедельно.",
  },
  "How often the assistant finished the job on its own, and the questions it could not answer.":
    {
      uz: "Yordamchi ishni qanchalik tez-tez o'zi yakunlagani va javob bera olmagan savollar.",
      ru: "Как часто ассистент справлялся сам и на какие вопросы не ответил.",
    },
  "Your plan, usage and invoices. Found under Settings.": {
    uz: "Tarifingiz, foydalanish va hisob-fakturalar. Sozlamalar bo'limida.",
    ru: "Ваш тариф, использование и счета. В разделе «Настройки».",
  },
  Free: {
    uz: "Bepul",
    ru: "Бесплатно",
  },
  Pro: {
    uz: "Pro",
    ru: "Pro",
  },
  Current: {
    uz: "Joriy",
    ru: "Текущий",
  },
  "Support inbox and website chat widget": {
    uz: "Suhbatlar oynasi va sayt chat vidjeti",
    ru: "Входящие и чат-виджет для сайта",
  },
  "Knowledge base files and website training": {
    uz: "Bilimlar bazasi fayllari va saytdan o'rganish",
    ru: "Файлы базы знаний и обучение по сайту",
  },
  "AI voice support": {
    uz: "AI ovozli yordam",
    ru: "Голосовая поддержка AI",
  },
  "Premium integrations": {
    uz: "Premium integratsiyalar",
    ru: "Премиум-интеграции",
  },
  "Customer memory and analytics": {
    uz: "Mijozlar xotirasi va analitika",
    ru: "Память о клиентах и аналитика",
  },
  "Team-ready organization billing": {
    uz: "Jamoa uchun tashkilot to'lovi",
    ru: "Оплата для организации и команды",
  },
  "The core support inbox and widget.": {
    uz: "Asosiy suhbatlar oynasi va vidjet.",
    ru: "Базовые входящие и виджет.",
  },
  "Billed through Polar. Cancel anytime.": {
    uz: "Polar orqali to'lanadi. Istalgan vaqtda bekor qiling.",
    ru: "Оплата через Polar. Отмена в любой момент.",
  },
  "Polar handles checkout, tax, receipts and invoices.": {
    uz: "To'lov, soliq, cheklar va hisob-fakturalarni Polar boshqaradi.",
    ru: "Оплату, налоги, чеки и счета ведёт Polar.",
  },
  "Manage billing": {
    uz: "To'lovni boshqarish",
    ru: "Управлять оплатой",
  },
  "Invoices and payment": {
    uz: "Hisob-fakturalar va to'lov",
    ru: "Счета и оплата",
  },
  Plan: {
    uz: "Tarif",
    ru: "Тариф",
  },
  "Renews on": {
    uz: "Yangilanadi",
    ru: "Продлится",
  },
  "Access ends": {
    uz: "Kirish tugaydi",
    ru: "Доступ до",
  },
  Price: {
    uz: "Narx",
    ru: "Цена",
  },
  "Free forever": {
    uz: "Doimiy bepul",
    ru: "Бесплатно навсегда",
  },
  "You have every premium feature. Invoices and payment methods live in the Polar portal.":
    {
      uz: "Barcha premium imkoniyatlar sizda. Hisob-fakturalar va to'lov usullari Polar portalida.",
      ru: "У вас все премиум-функции. Счета и способы оплаты — в портале Polar.",
    },
  "Start free and move to Pro when you need voice, knowledge base training and analytics.":
    {
      uz: "Bepul boshlang va ovoz, bilimlar bazasi va analitika kerak bo'lganda Pro'ga o'ting.",
      ru: "Начните бесплатно и переходите на Pro, когда понадобятся голос, база знаний и аналитика.",
    },
  "Your last payment did not go through. Update your card in Polar to keep Pro features running.":
    {
      uz: "Oxirgi to'lov o'tmadi. Pro imkoniyatlari ishlashda davom etishi uchun Polar'da kartangizni yangilang.",
      ru: "Последний платёж не прошёл. Обновите карту в Polar, чтобы Pro продолжал работать.",
    },
  "/ month": {
    uz: "/ oy",
    ru: "/ мес.",
  },
  "Conversations you plan step by step: greet the visitor, offer buttons, collect details, hand over to your team. The published one answers every new chat in your widget.":
    {
      uz: "Qadamma-qadam rejalashtiriladigan suhbatlar: salomlashish, tugmalar, ma'lumot yig'ish, jamoaga topshirish. Nashr qilingani vidjetdagi har bir yangi chatga javob beradi.",
      ru: "Разговоры, которые вы планируете по шагам: приветствие, кнопки, сбор данных, передача команде. Опубликованный отвечает на каждый новый чат в виджете.",
    },
  "Answer common questions with a flow you design": {
    uz: "Ko'p beriladigan savollarga o'zingiz tuzgan oqim bilan javob bering",
    ru: "Отвечайте на частые вопросы по сценарию, который вы задали",
  },
  "Describe what should happen and the AI drafts the steps, or start from a blank canvas.":
    {
      uz: "Nima bo'lishi kerakligini yozing — AI qadamlarni tuzadi, yoki bo'sh kanvasdan boshlang.",
      ru: "Опишите, что должно происходить, и AI набросает шаги — или начните с чистого листа.",
    },
  "Blank canvas": {
    uz: "Bo'sh kanvas",
    ru: "Чистый лист",
  },
  "Describe it, AI drafts it": {
    uz: "Tasvirlang, AI tuzadi",
    ru: "Опишите — AI набросает",
  },
  "Draft with AI": {
    uz: "AI bilan tuzish",
    ru: "Набросать с AI",
  },
  "is answering new conversations.": {
    uz: "yangi suhbatlarga javob bermoqda.",
    ru: "отвечает на новые разговоры.",
  },
  "None of your workflows is answering yet. Your assistant handles every chat on its own until you publish one.":
    {
      uz: "Hozircha hech bir workflow javob bermayapti. Birini nashr qilmaguningizcha yordamchi har bir chatni o'zi boshqaradi.",
      ru: "Пока ни один workflow не отвечает. Пока вы не опубликуете один, ассистент ведёт все чаты сам.",
    },
  "Search workflows": {
    uz: "Workflowlarni qidirish",
    ru: "Поиск workflow",
  },
  "Last edited": {
    uz: "Oxirgi tahrir",
    ru: "Изменён",
  },
  "How the chat on your website looks, talks and behaves. Changes stay in a draft until you publish, and every published version can be rolled back.":
    {
      uz: "Saytingizdagi chat qanday ko'rinishi, gapirishi va ishlashi. O'zgarishlar nashr qilinmaguncha qoralamada qoladi, har bir nashr qilingan versiyani qaytarish mumkin.",
      ru: "Как чат на вашем сайте выглядит, говорит и работает. Изменения остаются в черновике до публикации, любую опубликованную версию можно откатить.",
    },
  "First screen": {
    uz: "Birinchi ekran",
    ru: "Первый экран",
  },
  "In a chat": {
    uz: "Suhbat ichida",
    ru: "В разговоре",
  },
  "Voice widget preview": {
    uz: "Ovozli vidjet ko'rinishi",
    ru: "Превью голосового виджета",
  },
  "When a visitor talks to your assistant, the transcript appears here.": {
    uz: "Tashrif buyuruvchi yordamchi bilan gaplashganda, matni shu yerda paydo bo'ladi.",
    ru: "Когда посетитель поговорит с ассистентом, расшифровка появится здесь.",
  },
  "Pick a call from the list to read the full transcript, with the page it started on and how long it lasted.":
    {
      uz: "To'liq matnni, qaysi sahifada boshlangani va qancha davom etganini ko'rish uchun ro'yxatdan qo'ng'iroqni tanlang.",
      ru: "Выберите звонок, чтобы прочитать расшифровку, страницу, с которой он начался, и длительность.",
    },
  "No voice calls yet": {
    uz: "Hozircha ovozli qo'ng'iroqlar yo'q",
    ru: "Голосовых звонков пока нет",
  },
  "Voice call": {
    uz: "Ovozli qo'ng'iroq",
    ru: "Голосовой звонок",
  },
  "Search voice calls": {
    uz: "Qo'ng'iroqlarni qidirish",
    ru: "Поиск звонков",
  },
  Person: {
    uz: "Shaxs",
    ru: "Человек",
  },
  "Found you through": {
    uz: "Qayerdan topdi",
    ru: "Откуда пришёл",
  },
  "Where it stands": {
    uz: "Holati",
    ru: "Статус",
  },
  "Reach out": {
    uz: "Bog'lanish",
    ru: "Связаться",
  },
  Reports: {
    uz: "Hisobotlar",
    ru: "Отчёты",
  },
  "Answered by the assistant": {
    uz: "Yordamchi javob bergan",
    ru: "Ответил ассистент",
  },
  "From workflows": {
    uz: "Workflowlardan",
    ru: "Из workflow",
  },
  "With a priority": {
    uz: "Muhimligi belgilangan",
    ru: "С приоритетом",
  },
  Train: {
    uz: "O'rgatish",
    ru: "Обучение",
  },
  Act: {
    uz: "Harakatlar",
    ru: "Действия",
  },
  Workspace: {
    uz: "Ish maydoni",
    ru: "Рабочее пространство",
  },
  Personal: {
    uz: "Shaxsiy",
    ru: "Личное",
  },
  Organization: {
    uz: "Tashkilot",
    ru: "Организация",
  },
  "All settings": {
    uz: "Barcha sozlamalar",
    ru: "Все настройки",
  },
  "Get set up": {
    uz: "Sozlashni yakunlang",
    ru: "Завершите настройку",
  },
  "Finish the last steps so your assistant can answer customers.": {
    uz: "Yordamchingiz mijozlarga javob berishi uchun oxirgi qadamlarni bajaring.",
    ru: "Завершите последние шаги, чтобы ассистент начал отвечать клиентам.",
  },
  "Hide sidebar": {
    uz: "Yon panelni yashirish",
    ru: "Скрыть панель",
  },
  "Show sidebar": {
    uz: "Yon panelni ko'rsatish",
    ru: "Показать панель",
  },
  "Expand sidebar": {
    uz: "Yon panelni kengaytirish",
    ru: "Развернуть панель",
  },
  "Collapse sidebar": {
    uz: "Yon panelni yig'ish",
    ru: "Свернуть панель",
  },
  "All areas": {
    uz: "Barcha bo'limlar",
    ru: "Все разделы",
  },
  Find: {
    uz: "Qidirish",
    ru: "Найти",
  },
  "Open menu": {
    uz: "Menyuni ochish",
    ru: "Открыть меню",
  },
  Menu: {
    uz: "Menyu",
    ru: "Меню",
  },
  "Last 90 days": {
    uz: "Oxirgi 90 kun",
    ru: "Последние 90 дней",
  },
  "How your assistant and team handled conversations: what got resolved, what was handed over, and what it still needs to learn.":
    {
      uz: "Yordamchi va jamoangiz suhbatlarni qanday boshqargani: nima hal qilindi, nima topshirildi va yana nimani o'rganishi kerak.",
      ru: "Как ассистент и команда вели разговоры: что решено, что передано и чему ещё нужно научиться.",
    },
  "How the chat on your website looks, talks and behaves.": {
    uz: "Saytingizdagi chat qanday ko'rinishi, gapirishi va ishlashi.",
    ru: "Как чат на сайте выглядит, говорит и работает.",
  },
  "Website code, Telegram, Instagram and WhatsApp.": {
    uz: "Sayt kodi, Telegram, Instagram va WhatsApp.",
    ru: "Код для сайта, Telegram, Instagram и WhatsApp.",
  },
  "Check in when customers go quiet, and send broadcasts.": {
    uz: "Mijozlar jim qolganda xabar oling va ommaviy xabarlar yuboring.",
    ru: "Напоминайте, когда клиенты замолчали, и делайте рассылки.",
  },
  "The documents and pages your assistant answers from.": {
    uz: "Yordamchingiz javob beradigan hujjatlar va sahifalar.",
    ru: "Документы и страницы, по которым отвечает ассистент.",
  },
  "Approve or correct replies for questions it missed.": {
    uz: "U javob bera olmagan savollar uchun javoblarni tasdiqlang yoki tuzating.",
    ru: "Подтверждайте или исправляйте ответы на пропущенные вопросы.",
  },
  "Apps your assistant can use while it chats.": {
    uz: "Yordamchi suhbat davomida foydalanadigan ilovalar.",
    ru: "Приложения, которыми ассистент пользуется в чате.",
  },
  "Conversations you plan step by step.": {
    uz: "Qadamma-qadam rejalashtiriladigan suhbatlar.",
    ru: "Разговоры, которые вы планируете по шагам.",
  },
  "Point it at your website and review what it writes.": {
    uz: "Saytingizni ko'rsating va u yozganini tekshiring.",
    ru: "Укажите сайт и проверьте, что он напишет.",
  },
  "Tell your team when a customer needs a person.": {
    uz: "Mijozga xodim kerak bo'lganda jamoangizga xabar bering.",
    ru: "Сообщайте команде, когда клиенту нужен человек.",
  },
  "Name, logo and the people in your workspace.": {
    uz: "Nom, logotip va ish maydoningizdagi odamlar.",
    ru: "Название, логотип и люди в пространстве.",
  },
  "Your plan, invoices and payment method.": {
    uz: "Tarifingiz, hisob-fakturalar va to'lov usuli.",
    ru: "Ваш тариф, счета и способ оплаты.",
  },
  "Copy this setup into another organization.": {
    uz: "Bu sozlamalarni boshqa tashkilotga ko'chiring.",
    ru: "Скопируйте эту настройку в другую организацию.",
  },
  "Keys, usage and request logs for your developers.": {
    uz: "Dasturchilar uchun kalitlar, foydalanish va so'rovlar jurnali.",
    ru: "Ключи, использование и журнал запросов для разработчиков.",
  },
  "Name, email, password and how you sign in.": {
    uz: "Ism, email, parol va kirish usuli.",
    ru: "Имя, email, пароль и способ входа.",
  },
  person: {
    uz: "kishi",
    ru: "человек",
  },
  people: {
    uz: "kishi",
    ru: "человек",
  },
  "Search and actions": {
    uz: "Qidiruv va amallar",
    ru: "Поиск и действия",
  },
  "Search · ⌘K": {
    uz: "Qidiruv · ⌘K",
    ru: "Поиск · ⌘K",
  },
  "Search pages, conversations and actions…": {
    uz: "Sahifalar, suhbatlar va amallarni qidiring…",
    ru: "Ищите страницы, разговоры и действия…",
  },
  "Go to": {
    uz: "O'tish",
    ru: "Перейти",
  },
  "Add knowledge": {
    uz: "Bilim qo'shish",
    ru: "Добавить знания",
  },
  "Files, web pages, FAQs": {
    uz: "Fayllar, veb-sahifalar, FAQ",
    ru: "Файлы, веб-страницы, FAQ",
  },
  "Preview your widget": {
    uz: "Vidjetni ko'rish",
    ru: "Просмотреть виджет",
  },
  "Open the setup guide": {
    uz: "Sozlash qo'llanmasini ochish",
    ru: "Открыть мастер настройки",
  },
  "Switch to light mode": {
    uz: "Yorug' rejimga o'tish",
    ru: "Светлая тема",
  },
  "Switch to dark mode": {
    uz: "Qorong'i rejimga o'tish",
    ru: "Тёмная тема",
  },
  "Searching…": {
    uz: "Qidirilmoqda…",
    ru: "Поиск…",
  },
  "Nothing matches that.": {
    uz: "Hech narsa topilmadi.",
    ru: "Ничего не найдено.",
  },
  "↑↓ to move": {
    uz: "↑↓ harakatlanish",
    ru: "↑↓ перемещение",
  },
  "↵ to open": {
    uz: "↵ ochish",
    ru: "↵ открыть",
  },
  "⌘K anywhere": {
    uz: "⌘K istalgan joyda",
    ru: "⌘K откуда угодно",
  },
  Reopen: {
    uz: "Qayta ochish",
    ru: "Открыть снова",
  },
  "Close conversation": {
    uz: "Suhbatni yopish",
    ru: "Закрыть разговор",
  },
  "Conversation closed": {
    uz: "Suhbat yopildi",
    ru: "Разговор закрыт",
  },
  "Conversation reopened": {
    uz: "Suhbat qayta ochildi",
    ru: "Разговор открыт снова",
  },
  "Marked as waiting for a person": {
    uz: "Xodim kutmoqda deb belgilandi",
    ru: "Отмечено: ждёт человека",
  },
  Undo: {
    uz: "Bekor qilish",
    ru: "Отменить",
  },
  "Give back to the assistant": {
    uz: "Yordamchiga qaytarish",
    ru: "Вернуть ассистенту",
  },
  "Mark as waiting for a person": {
    uz: "Xodim kutmoqda deb belgilash",
    ru: "Отметить: ждёт человека",
  },
  "Could not update the conversation. Please try again.": {
    uz: "Suhbatni yangilab bo'lmadi. Qayta urinib ko'ring.",
    ru: "Не удалось обновить разговор. Попробуйте ещё раз.",
  },
  Details: {
    uz: "Tafsilotlar",
    ru: "Подробности",
  },
  Conversation: {
    uz: "Suhbat",
    ru: "Разговор",
  },
  Assignee: {
    uz: "Mas'ul",
    ru: "Исполнитель",
  },
  "Waiting for a person": {
    uz: "Xodim kutmoqda",
    ru: "Ждёт человека",
  },
  Closed: {
    uz: "Yopilgan",
    ru: "Закрыт",
  },
  "Send email": {
    uz: "Email yuborish",
    ru: "Отправить email",
  },
  "Refresh profile": {
    uz: "Profilni yangilash",
    ru: "Обновить профиль",
  },
  "Move through the list": {
    uz: "Ro'yxat bo'ylab yurish",
    ru: "Двигаться по списку",
  },
  "Search it": {
    uz: "Qidirish",
    ru: "Искать",
  },
  "Go anywhere": {
    uz: "Istalgan joyga o'tish",
    ru: "Перейти куда угодно",
  },
  "Add content": {
    uz: "Kontent qo'shish",
    ru: "Добавить контент",
  },
  Content: {
    uz: "Kontent",
    ru: "Контент",
  },
  "Test it": {
    uz: "Sinab ko'ring",
    ru: "Проверьте",
  },
  "Upload a document": {
    uz: "Hujjat yuklash",
    ru: "Загрузить документ",
  },
  "Price lists, policies, FAQs (PDF, DOCX, TXT or CSV).": {
    uz: "Narxlar, qoidalar, FAQ — PDF, DOCX, TXT yoki CSV.",
    ru: "Прайсы, правила, FAQ — PDF, DOCX, TXT или CSV.",
  },
  "A page from your website, read the way a customer sees it.": {
    uz: "Saytingizdagi sahifa, mijoz qanday ko'rsa shunday o'qiladi.",
    ru: "Страница сайта, прочитанная так, как её видит клиент.",
  },
  "Let AI read your whole website": {
    uz: "AI butun saytingizni o'qisin",
    ru: "Пусть AI прочитает весь сайт",
  },
  "Write answers yourself": {
    uz: "Javoblarni o'zingiz yozing",
    ru: "Напишите ответы сами",
  },
  Phone: {
    uz: "Telefon",
    ru: "Телефон",
  },
  Handle: {
    uz: "Nik",
    ru: "Ник",
  },
  Page: {
    uz: "Sahifa",
    ru: "Страница",
  },
  "Came from": {
    uz: "Qayerdan kelgan",
    ru: "Откуда пришёл",
  },
  "First seen": {
    uz: "Birinchi ko'rilgan",
    ru: "Впервые",
  },
  "Last active": {
    uz: "Oxirgi faollik",
    ru: "Последняя активность",
  },
  "No conversation yet": {
    uz: "Hozircha suhbat yo'q",
    ru: "Разговоров пока нет",
  },
  "New this week": {
    uz: "Bu hafta yangi",
    ru: "Новый на этой неделе",
  },
  "What the assistant remembers": {
    uz: "Yordamchi nimani eslaydi",
    ru: "Что помнит ассистент",
  },
  Session: {
    uz: "Seans",
    ru: "Сессия",
  },
  "Keyboard shortcuts": {
    uz: "Klaviatura yorliqlari",
    ru: "Горячие клавиши",
  },
  "Move around the dashboard without reaching for the mouse.": {
    uz: "Panelda sichqonchasiz harakatlaning.",
    ru: "Перемещайтесь по панели без мыши.",
  },
  Anywhere: {
    uz: "Istalgan joyda",
    ru: "Везде",
  },
  "Search pages, conversations and actions": {
    uz: "Sahifalar, suhbatlar va amallarni qidirish",
    ru: "Поиск страниц, разговоров и действий",
  },
  "Show these shortcuts": {
    uz: "Bu yorliqlarni ko'rsatish",
    ru: "Показать эти клавиши",
  },
  "Next conversation": {
    uz: "Keyingi suhbat",
    ru: "Следующий разговор",
  },
  "Previous conversation": {
    uz: "Oldingi suhbat",
    ru: "Предыдущий разговор",
  },
  "Search the list": {
    uz: "Ro'yxatdan qidirish",
    ru: "Поиск по списку",
  },
  "Send a reply": {
    uz: "Javob yuborish",
    ru: "Отправить ответ",
  },
  "New line in a reply": {
    uz: "Javobda yangi qator",
    ru: "Новая строка в ответе",
  },
  "Insert a saved reply (in the reply box)": {
    uz: "Saqlangan javobni qo'yish (javob oynasida)",
    ru: "Вставить сохранённый ответ (в поле ответа)",
  },
  "a day on average": {
    uz: "kuniga o'rtacha",
    ru: "в день в среднем",
  },
  "a week on average": {
    uz: "haftasiga o'rtacha",
    ru: "в неделю в среднем",
  },
  Day: {
    uz: "Kun",
    ru: "День",
  },
  Week: {
    uz: "Hafta",
    ru: "Неделя",
  },
  "This week": {
    uz: "Shu hafta",
    ru: "Эта неделя",
  },
  "Handed over": {
    uz: "O'tkazilgan",
    ru: "Передано",
  },
  Chart: {
    uz: "Diagramma",
    ru: "График",
  },
  "Show as": {
    uz: "Ko'rinish",
    ru: "Показать как",
  },
  "No conversations in this period yet. Each day gets a column here as soon as customers start writing in.":
    {
      uz: "Bu davrda hali suhbatlar yo'q. Mijozlar yoza boshlashi bilan har bir kun bu yerda alohida ustun bo'lib ko'rinadi.",
      ru: "За этот период диалогов пока нет. Как только клиенты начнут писать, каждый день появится здесь отдельным столбцом.",
    },
  "Conversations over time": {
    uz: "Suhbatlar vaqt bo'yicha",
    ru: "Диалоги по времени",
  },
  "How many conversations came in, and how each one ended.": {
    uz: "Qancha suhbat kelgani va har biri qanday yakunlangani.",
    ru: "Сколько диалогов поступило и чем закончился каждый.",
  },
  Up: {
    uz: "Oshdi",
    ru: "Рост",
  },
  Down: {
    uz: "Kamaydi",
    ru: "Снижение",
  },
  "No change": {
    uz: "O'zgarmadi",
    ru: "Без изменений",
  },
  Shortcuts: {
    uz: "Tezkor havolalar",
    ru: "Быстрые действия",
  },
  "Try your assistant": {
    uz: "Yordamchini sinab ko'ring",
    ru: "Попробовать ассистента",
  },
  "Chat with it the way a customer would": {
    uz: "U bilan mijoz kabi suhbatlashing",
    ru: "Напишите ему так, как написал бы клиент",
  },
  "Files, web pages and answers it can use": {
    uz: "U foydalana oladigan fayllar, veb-sahifalar va javoblar",
    ru: "Файлы, веб-страницы и ответы, которыми он может пользоваться",
  },
  "Connect a channel": {
    uz: "Kanal ulash",
    ru: "Подключить канал",
  },
  "Telegram, WhatsApp and Instagram": {
    uz: "Telegram, WhatsApp va Instagram",
    ru: "Telegram, WhatsApp и Instagram",
  },
  "Invite a teammate": {
    uz: "Hamkasbni taklif qilish",
    ru: "Пригласить коллегу",
  },
  "Share the inbox with your team": {
    uz: "Suhbatlarni jamoangiz bilan bo'lishing",
    ru: "Работайте с входящими вместе с командой",
  },
  Recent: {
    uz: "So'nggi",
    ru: "Недавние",
  },
  "Opens your chat in a new tab": {
    uz: "Chatingizni yangi oynada ochadi",
    ru: "Откроет ваш чат в новой вкладке",
  },
  "Mark everything as read": {
    uz: "Hammasini o'qilgan deb belgilash",
    ru: "Отметить всё как прочитанное",
  },
  "Conversations and voice calls": {
    uz: "Suhbatlar va ovozli qo'ng'iroqlar",
    ru: "Диалоги и голосовые звонки",
  },
  "Search pages, people, conversations and actions…": {
    uz: "Sahifalar, odamlar, suhbatlar va amallarni qidiring…",
    ru: "Ищите страницы, людей, диалоги и действия…",
  },
  "Search pages, people, conversations and actions": {
    uz: "Sahifalar, odamlar, suhbatlar va amallarni qidirish",
    ru: "Поиск страниц, людей, диалогов и действий",
  },
  "Everything is marked as read": {
    uz: "Hammasi o'qilgan deb belgilandi",
    ru: "Всё отмечено как прочитанное",
  },
  "Couldn't mark everything as read": {
    uz: "Hammasini o'qilgan deb belgilab bo'lmadi",
    ru: "Не удалось отметить всё как прочитанное",
  },
  "Go to a page": {
    uz: "Sahifaga o'tish",
    ru: "Перейти на страницу",
  },
  "Press G, then the letter.": {
    uz: "G tugmasini, keyin harfni bosing.",
    ru: "Нажмите G, затем букву.",
  },
  "Needs you": {
    uz: "Sizni kutmoqda",
    ru: "Требует внимания",
  },
  "Nothing right now": {
    uz: "Hozircha hech narsa yo'q",
    ru: "Сейчас ничего",
  },
  "You're all caught up": {
    uz: "Hammasi ko'rib chiqilgan",
    ru: "Вы всё разобрали",
  },
  "Hand-offs, unread messages and unanswered questions show up here.": {
    uz: "O'tkazilgan suhbatlar, o'qilmagan xabarlar va javobsiz savollar shu yerda ko'rinadi.",
    ru: "Здесь появляются переданные диалоги, непрочитанные сообщения и вопросы без ответа.",
  },
  "See everyone who is waiting": {
    uz: "Kutayotganlarning barchasini ko'rish",
    ru: "Показать всех, кто ждёт",
  },
  "Open the inbox to read them": {
    uz: "O'qish uchun suhbatlarni oching",
    ru: "Откройте входящие, чтобы прочитать",
  },
  "Listen back or read the transcript": {
    uz: "Qayta tinglang yoki matnini o'qing",
    ru: "Прослушайте запись или прочитайте расшифровку",
  },
  "Teach it the answer for next time": {
    uz: "Keyingi safar uchun javobni o'rgating",
    ru: "Научите его ответу на будущее",
  },
  "Needs you, nothing new": {
    uz: "Sizni kutmoqda, yangilik yo'q",
    ru: "Требует внимания, нового нет",
  },
  "Select a thread from the list to read it and reply.": {
    uz: "O'qish va javob berish uchun ro'yxatdan suhbatni tanlang.",
    ru: "Выберите диалог в списке, чтобы прочитать его и ответить.",
  },
  "Search calls": {
    uz: "Qo'ng'iroqlarni qidirish",
    ru: "Искать звонки",
  },
  "No answers to review yet": {
    uz: "Hali ko'rib chiqiladigan javoblar yo'q",
    ru: "Пока нет ответов для проверки",
  },
  "Once your team replies to customers, the answers worth keeping are collected here for you to approve.":
    {
      uz: "Jamoangiz mijozlarga javob bergach, saqlashga arziydigan javoblar tasdiqlashingiz uchun shu yerga yig'iladi.",
      ru: "Когда ваша команда ответит клиентам, ответы, которые стоит сохранить, соберутся здесь, чтобы вы их одобрили.",
    },
  live: {
    uz: "jonli",
    ru: "сейчас",
  },
  "A chat button on your website that answers visitors with your knowledge base, day and night. Add the code once. Changes you make in Widget customization appear on your site automatically.":
    {
      uz: "Saytingizdagi chat tugmasi mehmonlarga kechayu kunduz bilim bazangiz asosida javob beradi. Kodni bir marta qo'shing. «Vidjetni sozlash»da qilgan o'zgarishlaringiz saytda avtomatik paydo bo'ladi.",
      ru: "Кнопка чата на вашем сайте, которая днём и\u00a0ночью отвечает посетителям по вашей базе знаний. Добавьте код один раз. Изменения в\u00a0«Настройке виджета» появятся на сайте автоматически.",
    },
  "When a customer shares their email in chat or on a call, your assistant starts keeping notes on them, so nobody has to repeat themselves.":
    {
      uz: "Mijoz chatda yoki qo'ng'iroqda emailini qoldirganda, yordamchingiz u haqida qaydlar yurita boshlaydi — hech kim takrorlashiga to'g'ri kelmaydi.",
      ru: "Когда клиент оставляет email в чате или во время звонка, ассистент начинает вести о нём заметки — чтобы никому не пришлось повторяться.",
    },
  "Who they are": {
    uz: "Ular kim",
    ru: "Кто они",
  },
  "Their name, how to reach them and the language they write in.": {
    uz: "Ismi, u bilan qanday bog'lanish va qaysi tilda yozishi.",
    ru: "Имя, как с ними связаться и на каком языке они пишут.",
  },
  "What they asked": {
    uz: "Nima so'ragan",
    ru: "О чём спрашивали",
  },
  "Every conversation and call, summed up in a line or two.": {
    uz: "Har bir suhbat va qo'ng'iroq bir-ikki qatorda jamlangan.",
    ru: "Каждый диалог и звонок — в одной-двух строках.",
  },
  "How it ended": {
    uz: "Qanday yakunlangan",
    ru: "Чем всё закончилось",
  },
  "Whether it was solved, and what to pick up next time they write.": {
    uz: "Masala hal bo'ldimi va keyingi safar yozganda nimadan davom ettirish kerak.",
    ru: "Решён ли вопрос и с чего продолжить, когда они напишут снова.",
  },
  "No conversations to report on yet": {
    uz: "Hali hisobot uchun suhbatlar yo'q",
    ru: "Пока нет диалогов для отчёта",
  },
  "Nothing came in during this period. Once customers start writing, every conversation is read and summed up here. Try a longer period if you expected to see some.":
    {
      uz: "Bu davrda hech narsa kelmadi. Mijozlar yoza boshlagach, har bir suhbat o'qilib, shu yerda jamlanadi. Suhbatlar bo'lishi kerak deb o'ylasangiz, uzoqroq davrni tanlang.",
      ru: "За этот период ничего не пришло. Когда клиенты начнут писать, каждый диалог будет прочитан и подытожен здесь. Если диалоги должны были быть, выберите период подлиннее.",
    },
  "What got resolved": {
    uz: "Nima hal bo'ldi",
    ru: "Что удалось решить",
  },
  "How many conversations your assistant solved on its own, and how much of your team's time that saved.":
    {
      uz: "Yordamchingiz nechta suhbatni o'zi hal qilgani va bu jamoangizning qancha vaqtini tejagani.",
      ru: "Сколько диалогов ассистент решил сам и сколько времени это сэкономило вашей команде.",
    },
  "What was handed over": {
    uz: "Nima odamga topshirildi",
    ru: "Что передали человеку",
  },
  "When a customer needed a person, and how long they waited for the first reply.":
    {
      uz: "Mijozga qachon odam kerak bo'lgani va birinchi javobni qancha kutgani.",
      ru: "Когда клиенту понадобился человек и сколько он ждал первого ответа.",
    },
  "The questions it couldn't answer, so you can add the answer once.": {
    uz: "U javob bera olmagan savollar — javobni bir marta qo'shib qo'yishingiz uchun.",
    ru: "Вопросы, на которые он не смог ответить, — чтобы вы один раз добавили ответ.",
  },
  "Upload a document or add a web page. Your assistant reads it and starts answering from it.":
    {
      uz: "Hujjat yuklang yoki veb-sahifa qo'shing. Yordamchingiz uni o'qib chiqadi va shu asosda javob bera boshlaydi.",
      ru: "Загрузите документ или добавьте веб-страницу. Ассистент прочитает её и начнёт отвечать по ней.",
    },
  "Billing and payments": {
    uz: "To'lovlar",
    ru: "Оплата и счета",
  },
  "Something not working": {
    uz: "Nimadir ishlamayapti",
    ru: "Что-то не работает",
  },
  "Services and products": {
    uz: "Xizmatlar va mahsulotlar",
    ru: "Услуги и товары",
  },
  "Ready to buy or book": {
    uz: "Sotib olish yoki yozilishga tayyor",
    ru: "Готовы купить или записаться",
  },
  "Refunds and cancellations": {
    uz: "Qaytarish va bekor qilish",
    ru: "Возвраты и отмены",
  },
  "Account access": {
    uz: "Hisobga kirish",
    ru: "Доступ к аккаунту",
  },
  Complaints: {
    uz: "Shikoyatlar",
    ru: "Жалобы",
  },
  Other: {
    uz: "Boshqa",
    ru: "Другое",
  },
  "Yes, I'm here.": {
    uz: "Ha, men shu yerdaman.",
    ru: "Да, я\u00a0здесь.",
  },
  "Enter the code from your authenticator app.": {
    uz: "Autentifikator ilovangizdagi kodni kiriting.",
    ru: "Введите код из\u00a0приложения для\u00a0входа.",
  },
  "We texted you a code.": {
    uz: "Sizga SMS orqali kod yubordik.",
    ru: "Мы отправили вам код по\u00a0SMS.",
  },
  "We emailed you a code.": {
    uz: "Emailingizga kod yubordik.",
    ru: "Мы отправили код на\u00a0вашу почту.",
  },
  "We'll email you a code.": {
    uz: "Emailingizga kod yuboramiz.",
    ru: "Отправим код на\u00a0вашу почту.",
  },
  "No code yet? Look in spam.": {
    uz: "Kod kelmadimi? Spam papkasini tekshiring.",
    ru: "Нет кода? Загляните в\u00a0спам.",
  },
  "Free. No card needed.": {
    uz: "Bepul. Karta kerak emas.",
    ru: "Бесплатно. Карта не\u00a0нужна.",
  },

  // Shop: products and orders.
  Shop: {
    uz: "Do'kon",
    ru: "Магазин",
  },
  Orders: {
    uz: "Buyurtmalar",
    ru: "Заказы",
  },
  Products: {
    uz: "Mahsulotlar",
    ru: "Товары",
  },
  "What your assistant sold in the chat. Customers pay in cash when it arrives.":
    {
      uz: "Yordamchingiz chatda sotganlari. Mijozlar yetkazilganda naqd to'laydi.",
      ru: "Что ассистент продал в чате. Клиенты платят наличными при получении.",
    },
  "What you sell, at your prices. Your assistant offers these to customers and never makes up a price.":
    {
      uz: "Siz sotadigan mahsulotlar, sizning narxlaringizda. Yordamchingiz ularni mijozlarga taklif qiladi va narxni o'zidan to'qimaydi.",
      ru: "Что вы продаёте и по каким ценам. Ассистент предлагает эти товары клиентам и никогда не выдумывает цену.",
    },
  "Paste a list": {
    uz: "Ro'yxatni joylash",
    ru: "Вставить список",
  },
  "Add product": {
    uz: "Mahsulot qo'shish",
    ru: "Добавить товар",
  },
  "Add products": {
    uz: "Mahsulot qo'shish",
    ru: "Добавить товары",
  },
  "Add your first product": {
    uz: "Birinchi mahsulotni qo'shish",
    ru: "Добавить первый товар",
  },
  "Add what you sell. Your assistant takes the orders.": {
    uz: "Sotadigan narsangizni qo'shing. Buyurtmani yordamchingiz oladi.",
    ru: "Добавьте свои товары. Заказы примет ассистент.",
  },
  "It answers with your prices and photos, asks for the address and phone, and sends you the finished order.":
    {
      uz: "U narx va rasmlaringiz bilan javob beradi, manzil va telefonni so'raydi va sizga tayyor buyurtmani yuboradi.",
      ru: "Он отвечает с вашими ценами и фото, спрашивает адрес и телефон и присылает вам готовый заказ.",
    },
  "Do you have white trainers in 42?": {
    uz: "42 razmerli oq krossovka bormi?",
    ru: "Есть белые кроссовки 42 размера?",
  },
  "Yes, one pair left. They're 690 000 so'm. Where should we deliver?": {
    uz: "Ha, bitta juft qoldi. Narxi 690 000 so'm. Qayerga yetkazib beraylik?",
    ru: "Да, осталась одна пара. Цена 690 000 сум. Куда доставить?",
  },
  "Chilonzor 9, building 12": {
    uz: "Chilonzor 9, 12-uy",
    ru: "Чиланзар 9, дом 12",
  },
  "Your assistant sells these in chat": {
    uz: "Yordamchingiz bularni chatda sotadi",
    ru: "Ассистент продаёт это в чате",
  },
  "Selling in chat is off": {
    uz: "Chatda sotish o'chirilgan",
    ru: "Продажи в чате выключены",
  },
  "Sell in chat": {
    uz: "Chatda sotish",
    ru: "Продавать в чате",
  },
  "Free delivery. Cash on delivery.": {
    uz: "Yetkazib berish bepul. Yetkazilganda naqd to'lanadi.",
    ru: "Бесплатная доставка. Оплата наличными при получении.",
  },
  "Delivery settings": {
    uz: "Yetkazib berish sozlamalari",
    ru: "Настройки доставки",
  },
  "Sold out": {
    uz: "Tugagan",
    ru: "Нет в наличии",
  },
  "Always available": {
    uz: "Doim bor",
    ru: "Всегда в наличии",
  },
  "On sale": {
    uz: "Sotuvda",
    ru: "В продаже",
  },
  "1 product": {
    uz: "1 ta mahsulot",
    ru: "1 товар",
  },
  "Search products": {
    uz: "Mahsulot qidirish",
    ru: "Поиск товаров",
  },
  "No product matches your search.": {
    uz: "Qidiruvga mos mahsulot topilmadi.",
    ru: "По запросу товаров не найдено.",
  },
  "Edit product": {
    uz: "Mahsulotni tahrirlash",
    ru: "Изменить товар",
  },
  "New product": {
    uz: "Yangi mahsulot",
    ru: "Новый товар",
  },
  "Your assistant tells customers exactly what you write here.": {
    uz: "Yordamchingiz mijozlarga aynan shu yerda yozganingizni aytadi.",
    ru: "Ассистент сообщает клиентам именно то, что вы здесь напишете.",
  },
  "Change photo": {
    uz: "Rasmni almashtirish",
    ru: "Заменить фото",
  },
  "Add a photo": {
    uz: "Rasm qo'shish",
    ru: "Добавить фото",
  },
  "Customers see it in the chat": {
    uz: "Mijozlar uni chatda ko'radi",
    ru: "Клиенты увидят его в чате",
  },
  "Remove photo": {
    uz: "Rasmni olib tashlash",
    ru: "Убрать фото",
  },
  "Material, colour, warranty: whatever customers ask about.": {
    uz: "Material, rang, kafolat: mijozlar so'raydigan hamma narsa.",
    ru: "Материал, цвет, гарантия: всё, о чём спрашивают клиенты.",
  },
  "Sizes or colours": {
    uz: "O'lcham yoki rang",
    ru: "Размеры или цвета",
  },
  "How many left": {
    uz: "Nechta qoldi",
    ru: "Сколько осталось",
  },
  "Remove option": {
    uz: "Variantni olib tashlash",
    ru: "Убрать вариант",
  },
  "Leave the number empty if you don't count it.": {
    uz: "Sanamasangiz, sonini bo'sh qoldiring.",
    ru: "Если не считаете остаток, оставьте число пустым.",
  },
  "Leave it empty if you don't count it. When it reaches zero, your assistant says it's sold out.":
    {
      uz: "Sanamasangiz, bo'sh qoldiring. Nolga yetganda yordamchingiz tugaganini aytadi.",
      ru: "Если не считаете остаток, оставьте пустым. Когда дойдёт до нуля, ассистент скажет, что товар закончился.",
    },
  "Add sizes or colours": {
    uz: "O'lcham yoki rang qo'shish",
    ru: "Добавить размеры или цвета",
  },
  "Product added": {
    uz: "Mahsulot qo'shildi",
    ru: "Товар добавлен",
  },
  "Product deleted": {
    uz: "Mahsulot o'chirildi",
    ru: "Товар удалён",
  },
  "Delete product": {
    uz: "Mahsulotni o'chirish",
    ru: "Удалить товар",
  },
  "Delete this product?": {
    uz: "Bu mahsulot o'chirilsinmi?",
    ru: "Удалить этот товар?",
  },
  "Your assistant stops offering it. Orders already placed stay as they are.": {
    uz: "Yordamchingiz uni endi taklif qilmaydi. Berilgan buyurtmalar o'zgarmaydi.",
    ru: "Ассистент перестанет его предлагать. Уже сделанные заказы не изменятся.",
  },
  "Couldn't save the product. Try again.": {
    uz: "Mahsulotni saqlab bo'lmadi. Qayta urinib ko'ring.",
    ru: "Не удалось сохранить товар. Попробуйте ещё раз.",
  },
  "Couldn't delete the product. Try again.": {
    uz: "Mahsulotni o'chirib bo'lmadi. Qayta urinib ko'ring.",
    ru: "Не удалось удалить товар. Попробуйте ещё раз.",
  },
  "Couldn't save. Try again.": {
    uz: "Saqlab bo'lmadi. Qayta urinib ko'ring.",
    ru: "Не удалось сохранить. Попробуйте ещё раз.",
  },
  "That photo couldn't be opened. Try a JPG or PNG.": {
    uz: "Bu rasmni ochib bo'lmadi. JPG yoki PNG tanlang.",
    ru: "Не удалось открыть фото. Выберите JPG или PNG.",
  },
  "Your assistant adds this to every order. Customers pay in cash when it arrives.":
    {
      uz: "Yordamchingiz buni har bir buyurtmaga qo'shadi. Mijozlar yetkazilganda naqd to'laydi.",
      ru: "Ассистент добавляет это к каждому заказу. Клиенты платят наличными при получении.",
    },
  "Delivery price": {
    uz: "Yetkazib berish narxi",
    ru: "Цена доставки",
  },
  "Leave it empty if delivery is free.": {
    uz: "Yetkazib berish bepul bo'lsa, bo'sh qoldiring.",
    ru: "Если доставка бесплатная, оставьте пустым.",
  },
  "Free for orders from": {
    uz: "Shu summadan bepul",
    ru: "Бесплатно при заказе от",
  },
  "Leave it empty to charge for every delivery.": {
    uz: "Har safar pullik bo'lsa, bo'sh qoldiring.",
    ru: "Оставьте пустым, если доставка всегда платная.",
  },
  "Where and how fast you deliver": {
    uz: "Qayerga va qancha vaqtda yetkazasiz",
    ru: "Куда и как быстро доставляете",
  },
  "Your assistant answers questions about delivery with this.": {
    uz: "Yordamchingiz yetkazib berish haqidagi savollarga shu bilan javob beradi.",
    ru: "Этим ассистент отвечает на вопросы о доставке.",
  },
  "Tashkent in one day, other regions in three": {
    uz: "Toshkentga bir kunda, viloyatlarga uch kunda",
    ru: "По Ташкенту за день, в другие регионы за три",
  },
  "Copy rows from Excel or Google Sheets and paste them here.": {
    uz: "Excel yoki Google Sheets'dan qatorlarni nusxalab, shu yerga joylang.",
    ru: "Скопируйте строки из Excel или Google Таблиц и вставьте сюда.",
  },
  "Your products": {
    uz: "Mahsulotlaringiz",
    ru: "Ваши товары",
  },
  "Columns in this order: name, price, how many left, description. The last two can be empty.":
    {
      uz: "Ustunlar tartibi: nomi, narxi, nechta qolgani, tavsif. Oxirgi ikkitasi bo'sh bo'lishi mumkin.",
      ru: "Порядок столбцов: название, цена, остаток, описание. Последние два можно оставить пустыми.",
    },
  "1 row has no price and will be left out": {
    uz: "1 qatorda narx yo'q, u qo'shilmaydi",
    ru: "В 1 строке нет цены, она не будет добавлена",
  },
  "1 product added": {
    uz: "1 ta mahsulot qo'shildi",
    ru: "Добавлен 1 товар",
  },
  "Couldn't add the products. Try again.": {
    uz: "Mahsulotlarni qo'shib bo'lmadi. Qayta urinib ko'ring.",
    ru: "Не удалось добавить товары. Попробуйте ещё раз.",
  },
  "Adding…": {
    uz: "Qo'shilmoqda…",
    ru: "Добавляем…",
  },
  "To send": {
    uz: "Yuborish kerak",
    ru: "К отправке",
  },
  "On the way": {
    uz: "Yo'lda",
    ru: "В пути",
  },
  Delivered: {
    uz: "Yetkazildi",
    ru: "Доставлен",
  },
  Cancelled: {
    uz: "Bekor qilingan",
    ru: "Отменён",
  },
  "Mark as sent": {
    uz: "Yuborish",
    ru: "Отправить",
  },
  "Marked as sent": {
    uz: "Yuborildi deb belgilandi",
    ru: "Отмечен отправленным",
  },
  "Delivered and paid": {
    uz: "Yetkazildi va to'landi",
    ru: "Доставлен и оплачен",
  },
  "Marked as delivered": {
    uz: "Yetkazildi deb belgilandi",
    ru: "Отмечен доставленным",
  },
  "Couldn't undo. Try again.": {
    uz: "Ortga qaytarib bo'lmadi. Qayta urinib ko'ring.",
    ru: "Не удалось отменить действие. Попробуйте ещё раз.",
  },
  "Couldn't update the order. Try again.": {
    uz: "Buyurtmani yangilab bo'lmadi. Qayta urinib ko'ring.",
    ru: "Не удалось обновить заказ. Попробуйте ещё раз.",
  },
  "The customer cancelled this order in the chat.": {
    uz: "Mijoz bu buyurtmani chatda bekor qilgan.",
    ru: "Клиент отменил этот заказ в чате.",
  },
  "Your team cancelled this order.": {
    uz: "Bu buyurtmani jamoangiz bekor qilgan.",
    ru: "Этот заказ отменила ваша команда.",
  },
  "Cash on delivery": {
    uz: "Yetkazilganda naqd",
    ru: "Наличными при получении",
  },
  "Deliver to": {
    uz: "Yetkazish manzili",
    ru: "Куда доставить",
  },
  Address: {
    uz: "Manzil",
    ru: "Адрес",
  },
  Note: {
    uz: "Izoh",
    ru: "Примечание",
  },
  "Order restored": {
    uz: "Buyurtma tiklandi",
    ru: "Заказ восстановлен",
  },
  "Restore order": {
    uz: "Buyurtmani tiklash",
    ru: "Восстановить заказ",
  },
  "Cancel order": {
    uz: "Buyurtmani bekor qilish",
    ru: "Отменить заказ",
  },
  "Order cancelled": {
    uz: "Buyurtma bekor qilindi",
    ru: "Заказ отменён",
  },
  "Cancel this order?": {
    uz: "Bu buyurtma bekor qilinsinmi?",
    ru: "Отменить этот заказ?",
  },
  "The products go back on sale. The customer isn't told, so write to them in the chat.":
    {
      uz: "Mahsulotlar yana sotuvga qaytadi. Mijozga xabar bormaydi, unga chatda yozing.",
      ru: "Товары вернутся в продажу. Клиент не получит уведомления, напишите ему в чате.",
    },
  "Every order has been sent.": {
    uz: "Hamma buyurtma yuborilgan.",
    ru: "Все заказы отправлены.",
  },
  "Nothing is on the way right now.": {
    uz: "Hozir yo'lda buyurtma yo'q.",
    ru: "Сейчас в пути ничего нет.",
  },
  "Delivered orders show up here.": {
    uz: "Yetkazilgan buyurtmalar shu yerda ko'rinadi.",
    ru: "Здесь появятся доставленные заказы.",
  },
  "No order has been cancelled.": {
    uz: "Bekor qilingan buyurtma yo'q.",
    ru: "Отменённых заказов нет.",
  },
  "No order matches your search.": {
    uz: "Qidiruvga mos buyurtma topilmadi.",
    ru: "По запросу заказов не найдено.",
  },
  "No orders to show.": {
    uz: "Ko'rsatadigan buyurtma yo'q.",
    ru: "Заказов пока нет.",
  },
  "Ready for your first order": {
    uz: "Birinchi buyurtmaga hammasi tayyor",
    ru: "Всё готово к первому заказу",
  },
  "Orders from your chats land here": {
    uz: "Chatdagi buyurtmalar shu yerga tushadi",
    ru: "Здесь появятся заказы из чатов",
  },
  "When a customer buys in the chat, the order shows up here with their address and phone. Try it yourself as a customer.":
    {
      uz: "Mijoz chatda xarid qilsa, buyurtma manzili va telefoni bilan shu yerda chiqadi. O'zingiz mijoz sifatida sinab ko'ring.",
      ru: "Когда клиент купит в чате, заказ появится здесь с адресом и телефоном. Попробуйте сами в роли клиента.",
    },
  "Add what you sell, and your assistant takes orders from customers in the chat, day and night.":
    {
      uz: "Sotadigan narsangizni qo'shing, yordamchingiz mijozlardan chatda kechayu kunduz buyurtma oladi.",
      ru: "Добавьте свои товары, и ассистент будет принимать заказы в чате днём и ночью.",
    },
  "Try ordering": {
    uz: "Buyurtma berib ko'rish",
    ru: "Попробовать заказать",
  },
  "Sold in the last 7 days": {
    uz: "So'nggi 7 kunda sotildi",
    ru: "Продано за последние 7 дней",
  },
  "1 order": {
    uz: "1 ta buyurtma",
    ru: "1 заказ",
  },
  "Waiting to be sent": {
    uz: "Yuborilishini kutmoqda",
    ru: "Ждут отправки",
  },
  "Nothing to send": {
    uz: "Yuboradigan narsa yo'q",
    ru: "Отправлять нечего",
  },
  "New orders show up here until you mark them as sent.": {
    uz: "Yangi buyurtmalar yuborildi deb belgilaguningizcha shu yerda turadi.",
    ru: "Новые заказы видны здесь, пока вы не отметите их отправленными.",
  },
  "All orders": {
    uz: "Barcha buyurtmalar",
    ru: "Все заказы",
  },
  "Filter orders": {
    uz: "Buyurtmalarni saralash",
    ru: "Фильтр заказов",
  },
  "Search orders": {
    uz: "Buyurtma qidirish",
    ru: "Поиск заказов",
  },
  "Number, phone or product": {
    uz: "Raqam, telefon yoki mahsulot",
    ru: "Номер, телефон или товар",
  },
  "Sold in chat": {
    uz: "Chatda sotildi",
    ru: "Продано в чате",
  },
  "1 order to send": {
    uz: "1 ta buyurtmani yuborish kerak",
    ru: "1 заказ к отправке",
  },
  "See the address and mark it as sent": {
    uz: "Manzilni ko'ring va yuborildi deb belgilang",
    ru: "Посмотрите адрес и отметьте отправку",
  },
  "A customer places an order": {
    uz: "Mijoz buyurtma beradi",
    ru: "Клиент делает заказ",
  },
  "What they bought, the total, their address and phone.": {
    uz: "Nima olgani, jami summa, manzili va telefoni.",
    ru: "Что купили, сумма, адрес и телефон.",
  },
  "Takes an order": {
    uz: "Buyurtma oladi",
    ru: "Принимает заказ",
  },
  "Give the product a name of up to 120 characters.": {
    uz: "Mahsulotga 120 belgigacha nom bering.",
    ru: "Укажите название до 120 символов.",
  },
  "Enter a price above zero.": {
    uz: "Noldan katta narx kiriting.",
    ru: "Укажите цену больше нуля.",
  },
  "Stock must be a whole number.": {
    uz: "Qoldiq butun son bo'lishi kerak.",
    ru: "Остаток должен быть целым числом.",
  },
  "Two options have the same name.": {
    uz: "Ikkita variantning nomi bir xil.",
    ru: "У двух вариантов одинаковое название.",
  },
  "You already have a product with this name.": {
    uz: "Bunday nomli mahsulot allaqachon bor.",
    ru: "Товар с таким названием уже есть.",
  },
  "Choose an image of up to 5 MB.": {
    uz: "5 MB gacha rasm tanlang.",
    ru: "Выберите изображение до 5 МБ.",
  },
  "Upload the photo again.": {
    uz: "Rasmni qaytadan yuklang.",
    ru: "Загрузите фото ещё раз.",
  },
  "Check the phone number.": {
    uz: "Telefon raqamini tekshiring.",
    ru: "Проверьте номер телефона.",
  },
  "Enter the delivery address.": {
    uz: "Yetkazish manzilini kiriting.",
    ru: "Укажите адрес доставки.",
  },
  ...customers,
  ...homepage,
  ...docs,
  ...autopilotTexts,
  ...loyaltyTexts,
  ...commentsTexts,
  ...productImportTexts,
  ...voiceShopTexts,
  ...workflowShopTexts,
  ...offersTexts,
  ...earningsTexts,
  ...shopCheckoutTexts,
  ...channelTexts,
  ...saleTexts,
  ...couriersTexts,
  ...reviewsTexts,
  ...ownerBotTexts,
  ...instantShopTexts,
}
