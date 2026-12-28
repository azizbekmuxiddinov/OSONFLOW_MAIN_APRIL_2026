/**
 * Every app on the Tools page: what it is for, how to connect it, and what a
 * customer might write. Menu names stay in English, because that is how they
 * read in the vendor's own dashboard.
 */
export const translations: Record<string, { uz: string; ru: string }> = {
  // Our own entries
  "Your own system": { uz: "O'z tizimingiz", ru: "Ваша система" },
  Webhook: { uz: "Webhook", ru: "Вебхук" },
  "Call transfer": { uz: "Qo'ng'iroqni ulab berish", ru: "Перевод звонка" },
  "Status page": { uz: "Holat sahifasi", ru: "Страница статуса" },
  "PostgreSQL and MySQL": {
    uz: "PostgreSQL va MySQL",
    ru: "PostgreSQL и MySQL",
  },
  "BigQuery and Snowflake": {
    uz: "BigQuery va Snowflake",
    ru: "BigQuery и Snowflake",
  },

  // What each app is for
  "Tell customers where their order is.": {
    uz: "Mijozga buyurtmasi qayerdaligini aytadi.",
    ru: "Подскажет клиенту, где его заказ.",
  },
  "Check plans and payments, or give a refund.": {
    uz: "Tarif va to'lovlarni tekshiradi yoki pulni qaytaradi.",
    ru: "Проверит тариф и платежи или вернёт деньги.",
  },
  "Find customers and save new ones.": {
    uz: "Mijozlarni topadi va yangilarini saqlaydi.",
    ru: "Найдёт клиентов и сохранит новых.",
  },
  "Open support tickets and check on them.": {
    uz: "Murojaat ochadi va holatini tekshiradi.",
    ru: "Создаст обращение и проверит его статус.",
  },
  "See who the customer is.": {
    uz: "Mijoz kimligini ko'radi.",
    ru: "Узнает, кто этот клиент.",
  },
  "Open a support ticket.": {
    uz: "Yordam uchun murojaat ochadi.",
    ru: "Создаст обращение в поддержку.",
  },
  "Find a person and who looks after them.": {
    uz: "Mijozni va unga mas'ul xodimni topadi.",
    ru: "Найдёт клиента и его менеджера.",
  },
  "Read and update customers and cases.": {
    uz: "Mijoz va murojaatlarni o'qiydi, yangilaydi.",
    ru: "Прочитает и обновит клиентов и обращения.",
  },
  "Report and follow incidents.": {
    uz: "Hodisalarni xabar qiladi va kuzatadi.",
    ru: "Сообщит об инцидентах и проследит за ними.",
  },
  "Pass a live voice call to a person.": {
    uz: "Jonli qo'ng'iroqni odamga ulab beradi.",
    ru: "Переведёт живой звонок на человека.",
  },
  "Alert your team's group.": {
    uz: "Jamoangiz guruhiga xabar beradi.",
    ru: "Сообщит в группу вашей команды.",
  },
  "Alert your team's channel.": {
    uz: "Jamoangiz kanaliga xabar beradi.",
    ru: "Сообщит в канал вашей команды.",
  },
  "Alert your channel.": {
    uz: "Kanalingizga xabar beradi.",
    ru: "Сообщит в ваш канал.",
  },
  "Call the person on duty when something breaks.": {
    uz: "Biror narsa buzilsa, navbatchini chaqiradi.",
    ru: "Вызовет дежурного, если что-то сломалось.",
  },
  "Message a customer from your business number.": {
    uz: "Mijozga biznes raqamingizdan yozadi.",
    ru: "Напишет клиенту с вашего бизнес-номера.",
  },
  "Text a customer.": {
    uz: "Mijozga SMS yuboradi.",
    ru: "Отправит клиенту SMS.",
  },
  "Send an email from your own address.": {
    uz: "O'z manzilingizdan xat yuboradi.",
    ru: "Отправит письмо с вашего адреса.",
  },
  "Send from your own mailbox.": {
    uz: "O'z pochtangizdan xat yuboradi.",
    ru: "Отправит письмо из вашей почты.",
  },
  "Check, book, move and cancel visits.": {
    uz: "Tashrifni tekshiradi, yozadi, ko'chiradi va bekor qiladi.",
    ru: "Проверит, запишет, перенесёт и отменит визит.",
  },
  "Book a meeting while the customer is still chatting.": {
    uz: "Mijoz hali yozib turganida uchrashuv belgilaydi.",
    ru: "Назначит встречу прямо во время переписки.",
  },
  "Tell customers when their meeting is.": {
    uz: "Mijozga uchrashuvi qachonligini aytadi.",
    ru: "Подскажет клиенту, когда его встреча.",
  },
  "Check and book on your Outlook calendar.": {
    uz: "Outlook taqvimingizni tekshiradi va yozadi.",
    ru: "Проверит ваш календарь Outlook и запишет.",
  },
  "Create a meeting and send the link.": {
    uz: "Uchrashuv yaratadi va havolasini yuboradi.",
    ru: "Создаст встречу и отправит ссылку.",
  },
  "Look things up and write them down.": {
    uz: "Ma'lumotni topadi va yozib qo'yadi.",
    ru: "Найдёт нужное и запишет новое.",
  },
  "Look things up and add new records.": {
    uz: "Ma'lumotni topadi va yangi yozuv qo'shadi.",
    ru: "Найдёт нужное и добавит новые записи.",
  },
  "Search a database, or write a note in it.": {
    uz: "Bazadan qidiradi yoki unga eslatma yozadi.",
    ru: "Найдёт в базе или оставит в ней заметку.",
  },
  "Search your sheets.": {
    uz: "Jadvallaringizdan qidiradi.",
    ru: "Поищет в ваших таблицах.",
  },
  "Add a card for your team.": {
    uz: "Jamoangiz uchun karta qo'shadi.",
    ru: "Добавит карточку для команды.",
  },
  "Add a task for your team.": {
    uz: "Jamoangiz uchun vazifa qo'shadi.",
    ru: "Добавит задачу для команды.",
  },
  "Add an item to your board.": {
    uz: "Doskangizga yozuv qo'shadi.",
    ru: "Добавит элемент на вашу доску.",
  },
  "Add a task to your list.": {
    uz: "Ro'yxatingizga vazifa qo'shadi.",
    ru: "Добавит задачу в ваш список.",
  },
  "Report a problem to your developers.": {
    uz: "Muammoni dasturchilaringizga yetkazadi.",
    ru: "Сообщит о проблеме вашим разработчикам.",
  },
  "Connect thousands of other apps.": {
    uz: "Yana minglab ilovalarni ulaydi.",
    ru: "Подключит тысячи других приложений.",
  },
  "Start one of your scenarios.": {
    uz: "Ssenariylaringizdan birini ishga tushiradi.",
    ru: "Запустит один из ваших сценариев.",
  },
  "Start one of your workflows.": {
    uz: "Jarayonlaringizdan birini ishga tushiradi.",
    ru: "Запустит один из ваших процессов.",
  },
  "Start one of your flows.": {
    uz: "Oqimlaringizdan birini ishga tushiradi.",
    ru: "Запустит один из ваших потоков.",
  },
  "Connect anything that has an API.": {
    uz: "API'si bor har qanday tizimni ulaydi.",
    ru: "Подключит всё, у чего есть API.",
  },
  "Send what was collected to a web address.": {
    uz: "Yig'ilgan ma'lumotni veb-manzilga yuboradi.",
    ru: "Отправит собранное на веб-адрес.",
  },
  "Look up and save rows in your database.": {
    uz: "Bazangizdan qator topadi va saqlaydi.",
    ru: "Найдёт и сохранит строки в вашей базе.",
  },
  "Search your own index.": {
    uz: "O'z indeksingizdan qidiradi.",
    ru: "Поищет в вашем индексе.",
  },
  "Start a workflow in your repository.": {
    uz: "Repozitoriyingizda jarayonni ishga tushiradi.",
    ru: "Запустит процесс в вашем репозитории.",
  },
  "Answer “is it down?” from your status page.": {
    uz: "“Ishlamayaptimi?” degan savolga holat sahifangizdan javob beradi.",
    ru: "Ответит на «не работает?» по вашей странице статуса.",
  },
  "Run one fixed query with the customer's details.": {
    uz: "Mijoz ma'lumoti bilan bitta tayyor so'rovni bajaradi.",
    ru: "Выполнит один готовый запрос с данными клиента.",
  },
  "Look things up in your own database.": {
    uz: "O'z bazangizdan ma'lumot topadi.",
    ru: "Найдёт данные в вашей базе.",
  },
  "Answer from your data warehouse.": {
    uz: "Ma'lumotlar omboringizdan javob beradi.",
    ru: "Ответит по вашему хранилищу данных.",
  },
  "Run one of your functions.": {
    uz: "Funksiyalaringizdan birini ishga tushiradi.",
    ru: "Запустит одну из ваших функций.",
  },
  "Import a whole API at once.": {
    uz: "Butun API'ni birdaniga qo'shadi.",
    ru: "Импортирует весь API сразу.",
  },
  "Use every tool a server offers.": {
    uz: "Server taklif qilgan barcha vositalardan foydalanadi.",
    ru: "Использует все инструменты сервера.",
  },
  "Prove that a request came from you.": {
    uz: "So'rov aynan sizdan kelganini isbotlaydi.",
    ru: "Подтвердит, что запрос пришёл от вас.",
  },

  // Connecting: shared words
  "Copy the key.": { uz: "Kalitni nusxalang.", ru: "Скопируйте ключ." },
  "Copy the token.": { uz: "Tokenni nusxalang.", ru: "Скопируйте токен." },
  "Copy its access token.": {
    uz: "Uning access tokenini nusxalang.",
    ru: "Скопируйте его access token.",
  },
  "Copy your API token.": {
    uz: "API tokeningizni nusxalang.",
    ru: "Скопируйте свой API-токен.",
  },
  "Create a key and copy it.": {
    uz: "Kalit yarating va nusxalang.",
    ru: "Создайте ключ и скопируйте его.",
  },
  "Create one and copy it.": {
    uz: "Bittasini yarating va nusxalang.",
    ru: "Создайте токен и скопируйте его.",
  },
  "Create an API token and copy it.": {
    uz: "API token yarating va nusxalang.",
    ru: "Создайте API-токен и скопируйте его.",
  },
  "Create a personal API key and copy it.": {
    uz: "Shaxsiy API kalit yarating va nusxalang.",
    ru: "Создайте личный API-ключ и скопируйте его.",
  },
  "Create a personal access token and copy it.": {
    uz: "Personal access token yarating va nusxalang.",
    ru: "Создайте personal access token и скопируйте его.",
  },
  "Copy its address.": {
    uz: "Uning manzilini nusxalang.",
    ru: "Скопируйте его адрес.",
  },
  "Copy its link.": {
    uz: "Uning havolasini nusxalang.",
    ru: "Скопируйте его ссылку.",
  },
  "Copy the link it gives you.": {
    uz: "U bergan havolani nusxalang.",
    ru: "Скопируйте полученную ссылку.",
  },
  "Copy the token it gives you.": {
    uz: "U bergan tokenni nusxalang.",
    ru: "Скопируйте полученный токен.",
  },
  "Paste the whole link, starting with https://": {
    uz: "Havolani to'liq qo'ying, u https:// bilan boshlanadi",
    ru: "Вставьте ссылку целиком, она начинается с https://",
  },
  "This needs to be an email address.": {
    uz: "Bu email manzil bo'lishi kerak.",
    ru: "Здесь нужен адрес почты.",
  },
  "API token": { uz: "API token", ru: "API-токен" },
  "Auth token": { uz: "Auth token", ru: "Auth token" },
  Token: { uz: "Token", ru: "Токен" },
  "Account SID": { uz: "Account SID", ru: "Account SID" },

  // Connecting: orders, customers, support
  "In Shopify, create an app for your store.": {
    uz: "Shopify'da do'koningiz uchun ilova yarating.",
    ru: "В Shopify создайте приложение для своего магазина.",
  },
  "Let it read orders and customers, then install it.": {
    uz: "Unga buyurtma va mijozlarni o'qishga ruxsat bering, keyin o'rnating.",
    ru: "Разрешите ему читать заказы и клиентов, затем установите.",
  },
  "Copy its Admin API access token.": {
    uz: "Uning Admin API access tokenini nusxalang.",
    ru: "Скопируйте его Admin API access token.",
  },
  "Your store's address": {
    uz: "Do'koningiz manzili",
    ru: "Адрес вашего магазина",
  },
  "Use the part before .myshopify.com.": {
    uz: ".myshopify.com dan oldingi qismini yozing.",
    ru: "Введите часть до .myshopify.com.",
  },
  "In Stripe, open Developers and then API keys.": {
    uz: "Stripe'da Developers, keyin API keys bo'limini oching.",
    ru: "В Stripe откройте Developers, затем API keys.",
  },
  "Create a restricted key that can read customers and subscriptions.": {
    uz: "Mijoz va obunalarni o'qiy oladigan cheklangan kalit (restricted key) yarating.",
    ru: "Создайте ограниченный ключ (restricted key) с доступом на чтение клиентов и подписок.",
  },
  "For refunds, let it write refunds too.": {
    uz: "Pul qaytarish uchun refunds yozishga ham ruxsat bering.",
    ru: "Для возвратов разрешите ему и запись refunds.",
  },
  "Never paste your secret key here. A restricted key can only do what you allow.":
    {
      uz: "Bu yerga maxfiy kalitni (secret key) qo'ymang. Cheklangan kalit faqat siz ruxsat bergan ishni qila oladi.",
      ru: "Не вставляйте сюда секретный ключ (secret key). Ограниченный ключ может только то, что вы разрешили.",
    },
  "In HubSpot, open Settings, Integrations, Private Apps.": {
    uz: "HubSpot'da Settings, Integrations, Private Apps bo'limini oching.",
    ru: "В HubSpot откройте Settings, Integrations, Private Apps.",
  },
  "Create an app that can read and write contacts.": {
    uz: "Kontaktlarni o'qiy va yoza oladigan ilova yarating.",
    ru: "Создайте приложение с доступом на чтение и запись контактов.",
  },
  "In Zendesk, open Admin Center, Apps and integrations, APIs.": {
    uz: "Zendesk'da Admin Center, Apps and integrations, APIs bo'limini oching.",
    ru: "В Zendesk откройте Admin Center, Apps and integrations, APIs.",
  },
  "Switch on token access and add a token.": {
    uz: "Token access'ni yoqing va token qo'shing.",
    ru: "Включите token access и добавьте токен.",
  },
  "Copy it. Zendesk shows it only once.": {
    uz: "Uni nusxalang. Zendesk uni faqat bir marta ko'rsatadi.",
    ru: "Скопируйте его. Zendesk показывает его только один раз.",
  },
  "Your Zendesk address": {
    uz: "Zendesk manzilingiz",
    ru: "Ваш адрес Zendesk",
  },
  "Use the part before .zendesk.com.": {
    uz: ".zendesk.com dan oldingi qismini yozing.",
    ru: "Введите часть до .zendesk.com.",
  },
  "Your Zendesk email": {
    uz: "Zendesk'dagi emailingiz",
    ru: "Ваша почта в Zendesk",
  },
  "In Intercom's Developer Hub, open your app or create one.": {
    uz: "Intercom Developer Hub'da ilovangizni oching yoki yangisini yarating.",
    ru: "В Intercom Developer Hub откройте своё приложение или создайте новое.",
  },
  "Open Authentication and copy the access token.": {
    uz: "Authentication bo'limini oching va access tokenni nusxalang.",
    ru: "Откройте Authentication и скопируйте access token.",
  },
  "In Freshdesk, press your photo and open Profile settings.": {
    uz: "Freshdesk'da rasmingizni bosing va Profile settings'ni oching.",
    ru: "В Freshdesk нажмите на своё фото и откройте Profile settings.",
  },
  "Copy the API key shown there.": {
    uz: "U yerda ko'rsatilgan API kalitni nusxalang.",
    ru: "Скопируйте показанный там API-ключ.",
  },
  "Your Freshdesk address": {
    uz: "Freshdesk manzilingiz",
    ru: "Ваш адрес Freshdesk",
  },
  "Use the part before .freshdesk.com.": {
    uz: ".freshdesk.com dan oldingi qismini yozing.",
    ru: "Введите часть до .freshdesk.com.",
  },
  "In Pipedrive, open Personal preferences and then API.": {
    uz: "Pipedrive'da Personal preferences, keyin API bo'limini oching.",
    ru: "В Pipedrive откройте Personal preferences, затем API.",
  },

  // Connecting: messages
  "In Telegram, write to @BotFather and send /newbot.": {
    uz: "Telegram'da @BotFather'ga yozing va /newbot yuboring.",
    ru: "В Telegram напишите @BotFather и отправьте /newbot.",
  },
  "Add your new bot to your team's group.": {
    uz: "Yangi botni jamoangiz guruhiga qo'shing.",
    ru: "Добавьте нового бота в группу команды.",
  },
  "A bot token looks like 123456789:AA…": {
    uz: "Bot tokeni 123456789:AA… ko'rinishida bo'ladi",
    ru: "Токен бота выглядит как 123456789:AA…",
  },
  "A public group's name, or its number if it's private.": {
    uz: "Ochiq guruhning nomi, yopiq bo'lsa raqami.",
    ru: "Имя открытой группы или номер, если она закрытая.",
  },
  "Use the group's @name or its number.": {
    uz: "Guruhning @nomini yoki raqamini yozing.",
    ru: "Введите @имя группы или её номер.",
  },
  "In Slack, create an app and switch on Incoming Webhooks.": {
    uz: "Slack'da ilova yarating va Incoming Webhooks'ni yoqing.",
    ru: "В Slack создайте приложение и включите Incoming Webhooks.",
  },
  "Pick the channel your alerts should go to.": {
    uz: "Xabarlar boradigan kanalni tanlang.",
    ru: "Выберите канал для уведомлений.",
  },
  "Copy the link Slack gives you.": {
    uz: "Slack bergan havolani nusxalang.",
    ru: "Скопируйте ссылку, которую даст Slack.",
  },
  "Channel ID": { uz: "Kanal ID raqami", ru: "ID канала" },
  "At the bottom of the channel's details in Slack.": {
    uz: "Slack'da kanal ma'lumotlarining eng pastida.",
    ru: "В самом низу сведений о канале в Slack.",
  },
  "In Teams, open the channel's menu and choose Workflows.": {
    uz: "Teams'da kanal menyusini oching va Workflows'ni tanlang.",
    ru: "В Teams откройте меню канала и выберите Workflows.",
  },
  "Pick “Post to a channel when a webhook request is received”.": {
    uz: "“Post to a channel when a webhook request is received” ni tanlang.",
    ru: "Выберите «Post to a channel when a webhook request is received».",
  },
  "In Discord, open the channel's settings and then Integrations.": {
    uz: "Discord'da kanal sozlamalarini, keyin Integrations'ni oching.",
    ru: "В Discord откройте настройки канала, затем Integrations.",
  },
  "Create a webhook and copy its link.": {
    uz: "Webhook yarating va havolasini nusxalang.",
    ru: "Создайте вебхук и скопируйте его ссылку.",
  },
  "In PagerDuty, open your service and then Integrations.": {
    uz: "PagerDuty'da xizmatingizni, keyin Integrations'ni oching.",
    ru: "В PagerDuty откройте свой сервис, затем Integrations.",
  },
  "Add “Events API V2” and copy its integration key.": {
    uz: "“Events API V2” ni qo'shing va integration key'ni nusxalang.",
    ru: "Добавьте «Events API V2» и скопируйте integration key.",
  },
  "Integration key": { uz: "Integration key", ru: "Integration key" },
  "An integration key has 32 letters and numbers.": {
    uz: "Integration key 32 ta harf va raqamdan iborat.",
    ru: "Integration key состоит из 32 букв и цифр.",
  },
  "In Meta for Developers, open your app, WhatsApp, API Setup.": {
    uz: "Meta for Developers'da ilovangiz, WhatsApp, API Setup bo'limini oching.",
    ru: "В Meta for Developers откройте своё приложение, WhatsApp, API Setup.",
  },
  "Copy the phone number ID.": {
    uz: "Phone number ID'ni nusxalang.",
    ru: "Скопируйте phone number ID.",
  },
  "In Meta Business settings, create a permanent token for a system user.": {
    uz: "Meta Business sozlamalarida system user uchun doimiy token yarating.",
    ru: "В настройках Meta Business создайте постоянный токен для system user.",
  },
  "Not the phone number itself. Meta shows this ID next to it.": {
    uz: "Telefon raqamining o'zi emas. Meta bu ID'ni uning yonida ko'rsatadi.",
    ru: "Это не сам номер. Meta показывает этот ID рядом с ним.",
  },
  "The ID is only digits.": {
    uz: "ID faqat raqamlardan iborat.",
    ru: "ID состоит только из цифр.",
  },
  "Open the Twilio console.": {
    uz: "Twilio konsolini oching.",
    ru: "Откройте консоль Twilio.",
  },
  "Copy the Account SID and the auth token from its first page.": {
    uz: "Birinchi sahifadan Account SID va auth token'ni nusxalang.",
    ru: "Скопируйте с первой страницы Account SID и auth token.",
  },
  "It starts with AC and has 34 characters.": {
    uz: "U AC bilan boshlanadi va 34 ta belgidan iborat.",
    ru: "Начинается с AC и состоит из 34 символов.",
  },
  "Your Twilio number": { uz: "Twilio raqamingiz", ru: "Ваш номер Twilio" },
  "Start with + and the country code, no spaces.": {
    uz: "+ va mamlakat kodidan boshlang, bo'sh joysiz.",
    ru: "Начните с + и кода страны, без пробелов.",
  },
  "In Resend, open API Keys and create one.": {
    uz: "Resend'da API Keys'ni oching va kalit yarating.",
    ru: "В Resend откройте API Keys и создайте ключ.",
  },
  "Check that your domain is verified under Domains.": {
    uz: "Domains bo'limida domeningiz tasdiqlanganini tekshiring.",
    ru: "Проверьте в разделе Domains, что ваш домен подтверждён.",
  },
  "Your sending address": {
    uz: "Yuboruvchi manzilingiz",
    ru: "Адрес отправителя",
  },
  "Customers see this as the sender.": {
    uz: "Mijozlar yuboruvchi sifatida shuni ko'radi.",
    ru: "Клиенты увидят его как отправителя.",
  },
  "In SendGrid, open Settings and then API Keys.": {
    uz: "SendGrid'da Settings, keyin API Keys'ni oching.",
    ru: "В SendGrid откройте Settings, затем API Keys.",
  },
  "Create a key that can send mail, and copy it.": {
    uz: "Xat yubora oladigan kalit yarating va nusxalang.",
    ru: "Создайте ключ с правом отправки писем и скопируйте его.",
  },
  "In Postmark, open your server and then API Tokens.": {
    uz: "Postmark'da serveringizni, keyin API Tokens'ni oching.",
    ru: "В Postmark откройте свой сервер, затем API Tokens.",
  },
  "Copy the server token.": {
    uz: "Server tokenini nusxalang.",
    ru: "Скопируйте токен сервера.",
  },

  // Connecting: bookings
  "In Cal.com, open Settings, Developer, API keys.": {
    uz: "Cal.com'da Settings, Developer, API keys bo'limini oching.",
    ru: "В Cal.com откройте Settings, Developer, API keys.",
  },
  "Link to the event type": {
    uz: "Event type havolasi",
    ru: "Ссылка на event type",
  },
  "Open the event type in Cal.com and copy the address.": {
    uz: "Cal.com'da event type'ni oching va manzilini nusxalang.",
    ru: "Откройте event type в Cal.com и скопируйте адрес.",
  },
  "Open the event type in Cal.com and copy the whole address.": {
    uz: "Cal.com'da event type'ni oching va manzilini to'liq nusxalang.",
    ru: "Откройте event type в Cal.com и скопируйте адрес целиком.",
  },
  "Your time zone": { uz: "Vaqt mintaqangiz", ru: "Ваш часовой пояс" },
  "Write it like Asia/Tashkent.": {
    uz: "Asia/Tashkent ko'rinishida yozing.",
    ru: "Напишите в виде Asia/Tashkent.",
  },
  "In Calendly, open Integrations and then API and webhooks.": {
    uz: "Calendly'da Integrations, keyin API and webhooks'ni oching.",
    ru: "В Calendly откройте Integrations, затем API and webhooks.",
  },
  "Your Calendly user link": {
    uz: "Calendly foydalanuvchi havolangiz",
    ru: "Ссылка на вашего пользователя Calendly",
  },
  "Calendly's “Get current user” page shows it.": {
    uz: "U Calendly'ning “Get current user” sahifasida ko'rsatilgan.",
    ru: "Её показывает страница Calendly «Get current user».",
  },
  "It starts with https://api.calendly.com/users/": {
    uz: "U https://api.calendly.com/users/ bilan boshlanadi",
    ru: "Начинается с https://api.calendly.com/users/",
  },

  // Connecting: spreadsheets and lists
  "In Airtable, create a personal access token.": {
    uz: "Airtable'da personal access token yarating.",
    ru: "В Airtable создайте personal access token.",
  },
  "Let it read and write records in your base.": {
    uz: "Unga bazangizdagi yozuvlarni o'qish va yozishga ruxsat bering.",
    ru: "Разрешите ему читать и записывать данные в вашей базе.",
  },
  "Link to your table": {
    uz: "Jadvalingiz havolasi",
    ru: "Ссылка на вашу таблицу",
  },
  "Open the table and copy the address from your browser.": {
    uz: "Jadvalni oching va brauzerdagi manzilni nusxalang.",
    ru: "Откройте таблицу и скопируйте адрес из браузера.",
  },
  "Open the table in Airtable and copy the whole address.": {
    uz: "Airtable'da jadvalni oching va manzilini to'liq nusxalang.",
    ru: "Откройте таблицу в Airtable и скопируйте адрес целиком.",
  },
  "Column with the customer's email": {
    uz: "Mijoz emaili turgan ustun",
    ru: "Столбец с почтой клиента",
  },
  "In Notion, create an integration and copy its secret.": {
    uz: "Notion'da integratsiya yarating va secret'ini nusxalang.",
    ru: "В Notion создайте интеграцию и скопируйте её secret.",
  },
  "Open your database, press ⋯, then Connections.": {
    uz: "Bazangizni oching, ⋯ ni, keyin Connections'ni bosing.",
    ru: "Откройте базу, нажмите ⋯, затем Connections.",
  },
  "Add the integration you just made.": {
    uz: "Hozirgina yaratgan integratsiyani qo'shing.",
    ru: "Добавьте только что созданную интеграцию.",
  },
  "Integration secret": {
    uz: "Integratsiya secret'i",
    ru: "Secret интеграции",
  },
  "Link to your database": {
    uz: "Bazangiz havolasi",
    ru: "Ссылка на вашу базу",
  },
  "Open the database as a full page and copy its link.": {
    uz: "Bazani to'liq sahifada oching va havolasini nusxalang.",
    ru: "Откройте базу на всю страницу и скопируйте её ссылку.",
  },
  "Open the database in Notion and copy the whole link.": {
    uz: "Notion'da bazani oching va havolasini to'liq nusxalang.",
    ru: "Откройте базу в Notion и скопируйте ссылку целиком.",
  },
  "In Smartsheet, press your photo and open Personal Settings.": {
    uz: "Smartsheet'da rasmingizni bosing va Personal Settings'ni oching.",
    ru: "В Smartsheet нажмите на своё фото и откройте Personal Settings.",
  },
  "Open API Access, create a token and copy it.": {
    uz: "API Access'ni oching, token yarating va nusxalang.",
    ru: "Откройте API Access, создайте токен и скопируйте его.",
  },

  // Connecting: tasks
  "Open Trello's Power-Ups page and create one.": {
    uz: "Trello'ning Power-Ups sahifasini oching va bittasini yarating.",
    ru: "Откройте страницу Power-Ups в Trello и создайте новый.",
  },
  "Copy its API key.": {
    uz: "Uning API kalitini nusxalang.",
    ru: "Скопируйте его API-ключ.",
  },
  "Press “Token” next to it, allow access and copy the token.": {
    uz: "Yonidagi “Token” ni bosing, ruxsat bering va tokenni nusxalang.",
    ru: "Нажмите «Token» рядом, разрешите доступ и скопируйте токен.",
  },
  "List ID": { uz: "Ro'yxat ID raqami", ru: "ID списка" },
  "Open a card in the list and add .json to its address. Copy the text after “idList”.":
    {
      uz: "Ro'yxatdagi kartani oching va manzili oxiriga .json qo'shing. “idList” dan keyingi matnni nusxalang.",
      ru: "Откройте карточку из списка и допишите к адресу .json. Скопируйте текст после «idList».",
    },
  "A list ID has 24 letters and numbers.": {
    uz: "Ro'yxat ID raqami 24 ta harf va raqamdan iborat.",
    ru: "ID списка состоит из 24 букв и цифр.",
  },
  "In Asana's developer page, create a personal access token.": {
    uz: "Asana'ning dasturchilar sahifasida personal access token yarating.",
    ru: "На странице разработчика Asana создайте personal access token.",
  },
  "Copy it. Asana shows it only once.": {
    uz: "Uni nusxalang. Asana uni faqat bir marta ko'rsatadi.",
    ru: "Скопируйте его. Asana показывает его только один раз.",
  },
  "Link to your project": {
    uz: "Loyihangiz havolasi",
    ru: "Ссылка на ваш проект",
  },
  "Open the project and copy the address from your browser.": {
    uz: "Loyihani oching va brauzerdagi manzilni nusxalang.",
    ru: "Откройте проект и скопируйте адрес из браузера.",
  },
  "Open the project in Asana and copy the whole address.": {
    uz: "Asana'da loyihani oching va manzilini to'liq nusxalang.",
    ru: "Откройте проект в Asana и скопируйте адрес целиком.",
  },
  "In ClickUp, open Settings and then Apps.": {
    uz: "ClickUp'da Settings, keyin Apps'ni oching.",
    ru: "В ClickUp откройте Settings, затем Apps.",
  },
  "Link to your list": {
    uz: "Ro'yxatingiz havolasi",
    ru: "Ссылка на ваш список",
  },
  "Open the list and copy the address from your browser.": {
    uz: "Ro'yxatni oching va brauzerdagi manzilni nusxalang.",
    ru: "Откройте список и скопируйте адрес из браузера.",
  },
  "Open the list in ClickUp and copy the whole address.": {
    uz: "ClickUp'da ro'yxatni oching va manzilini to'liq nusxalang.",
    ru: "Откройте список в ClickUp и скопируйте адрес целиком.",
  },
  "In monday.com, press your photo and open Developers.": {
    uz: "monday.com'da rasmingizni bosing va Developers'ni oching.",
    ru: "В monday.com нажмите на своё фото и откройте Developers.",
  },
  "Open My access tokens and copy yours.": {
    uz: "My access tokens'ni oching va tokeningizni nusxalang.",
    ru: "Откройте My access tokens и скопируйте свой токен.",
  },
  "Link to your board": {
    uz: "Doskangiz havolasi",
    ru: "Ссылка на вашу доску",
  },
  "Open the board and copy the address from your browser.": {
    uz: "Doskani oching va brauzerdagi manzilni nusxalang.",
    ru: "Откройте доску и скопируйте адрес из браузера.",
  },
  "Open the board in monday.com and copy the whole address.": {
    uz: "monday.com'da doskani oching va manzilini to'liq nusxalang.",
    ru: "Откройте доску в monday.com и скопируйте адрес целиком.",
  },
  "Open your Atlassian account's API tokens.": {
    uz: "Atlassian hisobingizdagi API tokens bo'limini oching.",
    ru: "Откройте API tokens в своём аккаунте Atlassian.",
  },
  "Your Jira address": { uz: "Jira manzilingiz", ru: "Ваш адрес Jira" },
  "Use the part before .atlassian.net.": {
    uz: ".atlassian.net dan oldingi qismini yozing.",
    ru: "Введите часть до .atlassian.net.",
  },
  "Your Atlassian email": {
    uz: "Atlassian'dagi emailingiz",
    ru: "Ваша почта в Atlassian",
  },
  "Project key": { uz: "Loyiha kaliti", ru: "Ключ проекта" },
  "The letters before each issue's number, like SUP in SUP-12.": {
    uz: "Vazifa raqamidan oldingi harflar, masalan SUP-12 dagi SUP.",
    ru: "Буквы перед номером задачи, например SUP в SUP-12.",
  },
  "Only the letters, like SUP.": {
    uz: "Faqat harflar, masalan SUP.",
    ru: "Только буквы, например SUP.",
  },
  "In Linear, open Settings and then Security and access.": {
    uz: "Linear'da Settings, keyin Security and access'ni oching.",
    ru: "В Linear откройте Settings, затем Security and access.",
  },
  "Team ID": { uz: "Jamoa ID raqami", ru: "ID команды" },
  "Open the team in Linear, press ⌘K and choose “Copy model UUID”.": {
    uz: "Linear'da jamoani oching, ⌘K ni bosing va “Copy model UUID” ni tanlang.",
    ru: "Откройте команду в Linear, нажмите ⌘K и выберите «Copy model UUID».",
  },
  "It looks like 1a2b3c4d-… with four dashes.": {
    uz: "U 1a2b3c4d-… ko'rinishida, to'rtta chiziqchali bo'ladi.",
    ru: "Выглядит как 1a2b3c4d-… с четырьмя дефисами.",
  },
  "In Todoist, open Settings, Integrations, Developer.": {
    uz: "Todoist'da Settings, Integrations, Developer bo'limini oching.",
    ru: "В Todoist откройте Settings, Integrations, Developer.",
  },

  // Connecting: automation
  "In Zapier, create a Zap that starts with “Webhooks by Zapier”.": {
    uz: "Zapier'da “Webhooks by Zapier” bilan boshlanadigan Zap yarating.",
    ru: "В Zapier создайте Zap, который начинается с «Webhooks by Zapier».",
  },
  "Choose Catch Hook.": {
    uz: "Catch Hook'ni tanlang.",
    ru: "Выберите Catch Hook.",
  },
  "Copy the link Zapier gives you.": {
    uz: "Zapier bergan havolani nusxalang.",
    ru: "Скопируйте ссылку, которую даст Zapier.",
  },
  "In Make, start your scenario with a custom webhook.": {
    uz: "Make'da ssenariyni custom webhook bilan boshlang.",
    ru: "В Make начните сценарий с custom webhook.",
  },
  "In n8n, start your workflow with a Webhook step.": {
    uz: "n8n'da jarayonni Webhook qadami bilan boshlang.",
    ru: "В n8n начните процесс с шага Webhook.",
  },
  "Copy its production link, not the test one.": {
    uz: "Test havolasini emas, production havolasini nusxalang.",
    ru: "Скопируйте production-ссылку, а не тестовую.",
  },
  "In Power Automate, start your flow with “When an HTTP request is received”.":
    {
      uz: "Power Automate'da oqimni “When an HTTP request is received” bilan boshlang.",
      ru: "В Power Automate начните поток с «When an HTTP request is received».",
    },
  "Save it and copy the link.": {
    uz: "Saqlang va havolani nusxalang.",
    ru: "Сохраните и скопируйте ссылку.",
  },
  "In Pipedream, start your workflow with an HTTP trigger.": {
    uz: "Pipedream'da jarayonni HTTP trigger bilan boshlang.",
    ru: "В Pipedream начните процесс с HTTP trigger.",
  },
  "In Retool, open the workflow and its webhook trigger.": {
    uz: "Retool'da jarayonni va uning webhook trigger'ini oching.",
    ru: "В Retool откройте процесс и его webhook trigger.",
  },
  "Copy the link and the workflow API key.": {
    uz: "Havolani va workflow API kalitini nusxalang.",
    ru: "Скопируйте ссылку и API-ключ процесса.",
  },
  "Workflow key": { uz: "Workflow kaliti", ru: "Ключ процесса" },
  "Each value arrives as JSON, in one POST request.": {
    uz: "Barcha qiymatlar bitta POST so'rovida, JSON bo'lib keladi.",
    ru: "Все значения приходят в JSON одним запросом POST.",
  },

  // Connecting: developer apps
  "In Supabase, open Project Settings and then API.": {
    uz: "Supabase'da Project Settings, keyin API'ni oching.",
    ru: "В Supabase откройте Project Settings, затем API.",
  },
  "Copy the project URL and the anon key.": {
    uz: "Project URL va anon key'ni nusxalang.",
    ru: "Скопируйте project URL и anon key.",
  },
  "Project link": { uz: "Loyiha havolasi", ru: "Ссылка на проект" },
  "Copy the project URL from Supabase's API settings.": {
    uz: "Supabase'ning API sozlamalaridan project URL'ni nusxalang.",
    ru: "Скопируйте project URL из настроек API в Supabase.",
  },
  "Use the anon key, with row level security switched on.": {
    uz: "Anon key'ni ishlating, row level security yoqilgan bo'lsin.",
    ru: "Используйте anon key и включите row level security.",
  },
  "Function name": { uz: "Funksiya nomi", ru: "Имя функции" },
  "Table name": { uz: "Jadval nomi", ru: "Имя таблицы" },
  "In Kibana, open Stack Management and then API keys.": {
    uz: "Kibana'da Stack Management, keyin API keys'ni oching.",
    ru: "В Kibana откройте Stack Management, затем API keys.",
  },
  "Create a key and copy its encoded form.": {
    uz: "Kalit yarating va uning encoded ko'rinishini nusxalang.",
    ru: "Создайте ключ и скопируйте его в виде encoded.",
  },
  "Search address": { uz: "Qidiruv manzili", ru: "Адрес поиска" },
  "In GitHub, create a fine-grained token for this repository only.": {
    uz: "GitHub'da faqat shu repozitoriy uchun fine-grained token yarating.",
    ru: "В GitHub создайте fine-grained token только для этого репозитория.",
  },
  "Give it write access to contents, and copy it.": {
    uz: "Unga contents uchun yozish ruxsatini bering va nusxalang.",
    ru: "Дайте ему право записи в contents и скопируйте.",
  },
  "Link to the repository": {
    uz: "Repozitoriy havolasi",
    ru: "Ссылка на репозиторий",
  },
  "It looks like https://github.com/company/project": {
    uz: "U https://github.com/company/project ko'rinishida bo'ladi",
    ru: "Выглядит как https://github.com/company/project",
  },
  "Most status pages have a public summary.json. No key is needed.": {
    uz: "Ko'p holat sahifalarida ochiq summary.json bor. Kalit kerak emas.",
    ru: "У большинства страниц статуса есть открытый summary.json. Ключ не нужен.",
  },
  "Status address": { uz: "Holat manzili", ru: "Адрес статуса" },

  // What the assistant does, and what a customer might write
  "Answer from your knowledge base": {
    uz: "Bilim bazangizdan javob berish",
    ru: "Отвечать по базе знаний",
  },
  "What to look for": { uz: "Nimani qidirish kerak", ru: "Что искать" },
  "Pass the chat to your team": {
    uz: "Chatni jamoangizga o'tkazish",
    ru: "Передать чат вашей команде",
  },
  "Can I talk to a person?": {
    uz: "Odam bilan gaplashsam bo'ladimi?",
    ru: "Можно поговорить с человеком?",
  },
  "Close a finished chat": {
    uz: "Tugagan chatni yopish",
    ru: "Закрыть завершённый чат",
  },
  "That's all, thank you!": {
    uz: "Hammasi shu, rahmat!",
    ru: "Это всё, спасибо!",
  },
  "Alert your team": { uz: "Jamoangizga xabar berish", ru: "Сообщить команде" },
  "My order arrived broken.": {
    uz: "Buyurtmam singan holda keldi.",
    ru: "Мой заказ пришёл разбитым.",
  },
  "Write in a channel": { uz: "Kanalga yozish", ru: "Написать в канал" },
  "Call whoever is on duty": {
    uz: "Navbatchini chaqirish",
    ru: "Вызвать дежурного",
  },
  "Your website is down and I can't pay!": {
    uz: "Saytingiz ishlamayapti, to'lay olmayapman!",
    ru: "Ваш сайт не работает, я не могу оплатить!",
  },
  "This can ring someone's phone at night.": {
    uz: "Bu kechasi ham kimningdir telefonini jiringlatishi mumkin.",
    ru: "Это может разбудить кого-то звонком среди ночи.",
  },
  "What is broken": { uz: "Nima buzilgan", ru: "Что сломалось" },
  "How serious": { uz: "Qanchalik jiddiy", ru: "Насколько серьёзно" },
  "Name for this problem": {
    uz: "Bu muammoning nomi",
    ru: "Название проблемы",
  },
  "Send a WhatsApp message": {
    uz: "WhatsApp xabari yuborish",
    ru: "Отправить сообщение в WhatsApp",
  },
  "Can you send that to my WhatsApp?": {
    uz: "Shuni WhatsApp'imga yubora olasizmi?",
    ru: "Можете прислать это мне в WhatsApp?",
  },
  "WhatsApp only delivers it within 24 hours of the customer's last message to you there.":
    {
      uz: "WhatsApp uni faqat mijoz sizga u yerda oxirgi marta yozganidan keyin 24 soat ichida yetkazadi.",
      ru: "WhatsApp доставит его только в течение 24 часов после последнего сообщения клиента вам там.",
    },
  "Customer's phone number": {
    uz: "Mijozning telefon raqami",
    ru: "Телефон клиента",
  },
  "Send a text message": { uz: "SMS yuborish", ru: "Отправить SMS" },
  "Can you text me the address?": {
    uz: "Manzilni SMS qilib yuborasizmi?",
    ru: "Пришлёте адрес в SMS?",
  },
  "Twilio charges you for every message.": {
    uz: "Twilio har bir xabar uchun pul oladi.",
    ru: "Twilio берёт плату за каждое сообщение.",
  },
  "Your Twilio number must have WhatsApp switched on.": {
    uz: "Twilio raqamingizda WhatsApp yoqilgan bo'lishi kerak.",
    ru: "На вашем номере Twilio должен быть включён WhatsApp.",
  },
  "Send an email": { uz: "Xat yuborish", ru: "Отправить письмо" },
  "Can you email me the price list?": {
    uz: "Narxlar ro'yxatini emailimga yuborasizmi?",
    ru: "Пришлёте прайс-лист на почту?",
  },
  "Customer's email": { uz: "Mijozning emaili", ru: "Почта клиента" },
  Subject: { uz: "Mavzu", ru: "Тема" },
  "Check an order": { uz: "Buyurtmani tekshirish", ru: "Проверить заказ" },
  "Where is my order #1042?": {
    uz: "#1042 buyurtmam qayerda?",
    ru: "Где мой заказ #1042?",
  },
  "Find a customer": { uz: "Mijozni topish", ru: "Найти клиента" },
  "Which email is my account on?": {
    uz: "Hisobim qaysi emailga ochilgan?",
    ru: "На какую почту записан мой аккаунт?",
  },
  "Who to look for": { uz: "Kimni qidirish kerak", ru: "Кого искать" },
  "I pay with dilnoza@example.com.": {
    uz: "Men dilnoza@example.com orqali to'layman.",
    ru: "Я плачу с почты dilnoza@example.com.",
  },
  "Check their plan": { uz: "Tarifini tekshirish", ru: "Проверить тариф" },
  "When does my plan renew?": {
    uz: "Tarifim qachon yangilanadi?",
    ru: "Когда продлится мой тариф?",
  },
  "It finds the customer first, so both go together.": {
    uz: "Avval mijozni topadi, shuning uchun ikkalasi birga qo'shiladi.",
    ru: "Сначала находит клиента, поэтому оба действия добавляются вместе.",
  },
  "Customer ID": { uz: "Mijoz ID raqami", ru: "ID клиента" },
  "Give a refund": { uz: "Pulni qaytarish", ru: "Вернуть деньги" },
  "I was charged twice. Can I get my money back?": {
    uz: "Mendan ikki marta pul yechildi. Qaytarib bera olasizmi?",
    ru: "С меня списали дважды. Можно вернуть деньги?",
  },
  "This moves real money. It stays off until you write your refund rules and switch it on.":
    {
      uz: "Bu haqiqiy pulni o'tkazadi. Qaytarish qoidalarini yozib, o'zingiz yoqmaguningizcha o'chiq turadi.",
      ru: "Здесь двигаются настоящие деньги. Действие выключено, пока вы не напишете правила возврата и не включите его.",
    },
  "Payment ID": { uz: "To'lov ID raqami", ru: "ID платежа" },
  Amount: { uz: "Summa", ru: "Сумма" },
  "It's Dilnoza, dilnoza@example.com.": {
    uz: "Bu Dilnoza, dilnoza@example.com.",
    ru: "Это Дильноза, dilnoza@example.com.",
  },
  "Save a new customer": {
    uz: "Yangi mijozni saqlash",
    ru: "Сохранить нового клиента",
  },
  "I'd like a quote for our office.": {
    uz: "Ofisimiz uchun narx bilmoqchi edim.",
    ru: "Хочу узнать цену для нашего офиса.",
  },
  "Open a support ticket": { uz: "Murojaat ochish", ru: "Создать обращение" },
  "The app keeps closing when I pay.": {
    uz: "To'layotganimda ilova yopilib qolyapti.",
    ru: "Приложение закрывается, когда я плачу.",
  },
  "What happened": { uz: "Nima bo'ldi", ru: "Что случилось" },
  "How urgent": { uz: "Qanchalik shoshilinch", ru: "Насколько срочно" },
  "Check a ticket": { uz: "Murojaatni tekshirish", ru: "Проверить обращение" },
  "Any news on my ticket?": {
    uz: "Murojaatim bo'yicha yangilik bormi?",
    ru: "Есть новости по моему обращению?",
  },
  "What to search for": { uz: "Nimani qidirish kerak", ru: "Что искать" },
  "Who is my manager at your company?": {
    uz: "Sizlarda menga kim mas'ul?",
    ru: "Кто у вас мой менеджер?",
  },
  "Check free times": {
    uz: "Bo'sh vaqtni tekshirish",
    ru: "Проверить свободное время",
  },
  "Are you free on Thursday after 3?": {
    uz: "Payshanba kuni soat 3 dan keyin bo'shmisiz?",
    ru: "В четверг после трёх свободно?",
  },
  "Words in the title": { uz: "Nomidagi so'zlar", ru: "Слова в названии" },
  From: { uz: "Boshlanishi", ru: "Начало" },
  Until: { uz: "Tugashi", ru: "Конец" },
  Place: { uz: "Joy", ru: "Место" },
  "Emails to invite": {
    uz: "Taklif qilinadigan emaillar",
    ru: "Кого пригласить (почта)",
  },
  "Event ID": { uz: "Tadbir ID raqami", ru: "ID события" },
  "Book a visit": { uz: "Tashrifga yozish", ru: "Записать на визит" },
  "Book me in for Friday at 11.": {
    uz: "Meni juma soat 11 ga yozib qo'ying.",
    ru: "Запишите меня на пятницу в 11.",
  },
  "Move a visit": { uz: "Tashrifni ko'chirish", ru: "Перенести визит" },
  "Can we move it to Monday?": {
    uz: "Dushanbaga ko'chirsak bo'ladimi?",
    ru: "Можно перенести на понедельник?",
  },
  "Cancel a visit": { uz: "Tashrifni bekor qilish", ru: "Отменить визит" },
  "I can't come tomorrow, please cancel.": {
    uz: "Ertaga kela olmayman, bekor qiling.",
    ru: "Завтра не смогу прийти, отмените.",
  },
  "Book a meeting": { uz: "Uchrashuv belgilash", ru: "Назначить встречу" },
  "Tuesday at 3 works for me.": {
    uz: "Seshanba soat 3 menga to'g'ri keladi.",
    ru: "Мне подходит вторник в три.",
  },
  "Find their meeting": { uz: "Uchrashuvini topish", ru: "Найти его встречу" },
  "What time is my meeting?": {
    uz: "Uchrashuvim soat nechada?",
    ru: "Во сколько моя встреча?",
  },
  "Look something up": { uz: "Ma'lumot topish", ru: "Найти данные" },
  "Am I on the list for Saturday?": {
    uz: "Shanba kungi ro'yxatda bormanmi?",
    ru: "Я есть в списке на субботу?",
  },
  "Add a row": { uz: "Qator qo'shish", ru: "Добавить строку" },
  "Please sign me up. I'm Dilnoza, +998 90 123 45 67.": {
    uz: "Meni yozib qo'ying. Men Dilnoza, +998 90 123 45 67.",
    ru: "Запишите меня. Я Дильноза, +998 90 123 45 67.",
  },
  "Change a row": { uz: "Qatorni o'zgartirish", ru: "Изменить строку" },
  "My number changed. Can you update it?": {
    uz: "Raqamim o'zgardi. Yangilab qo'ya olasizmi?",
    ru: "У меня новый номер. Можете обновить?",
  },
  "Remove a row": { uz: "Qatorni o'chirish", ru: "Удалить строку" },
  "Please take me off the list.": {
    uz: "Meni ro'yxatdan olib tashlang.",
    ru: "Уберите меня из списка, пожалуйста.",
  },
  "A removed row can only be brought back from Google Sheets.": {
    uz: "O'chirilgan qatorni faqat Google Sheets'ning o'zida qaytarish mumkin.",
    ru: "Удалённую строку можно вернуть только в самих Google Таблицах.",
  },
  "Is my application approved?": {
    uz: "Arizam tasdiqlandimi?",
    ru: "Мою заявку одобрили?",
  },
  "Add a record": { uz: "Yozuv qo'shish", ru: "Добавить запись" },
  "Please sign me up for the course.": {
    uz: "Meni kursga yozib qo'ying.",
    ru: "Запишите меня на курс, пожалуйста.",
  },
  "Your table needs columns named Name, Email and Notes.": {
    uz: "Jadvalingizda Name, Email va Notes nomli ustunlar bo'lishi kerak.",
    ru: "В таблице нужны столбцы с названиями Name, Email и Notes.",
  },
  Notes: { uz: "Izohlar", ru: "Заметки" },
  "What's your return policy?": {
    uz: "Qaytarish shartlaringiz qanday?",
    ru: "Какие у вас условия возврата?",
  },
  "It searches the column named Name.": {
    uz: "U Name nomli ustundan qidiradi.",
    ru: "Поиск идёт по столбцу Name.",
  },
  "Write a note": { uz: "Eslatma yozish", ru: "Оставить заметку" },
  "It would be great if you delivered on Sundays.": {
    uz: "Yakshanba kunlari ham yetkazib bersangiz zo'r bo'lardi.",
    ru: "Было бы здорово, если бы вы доставляли по воскресеньям.",
  },
  "Your database needs columns named Name and Notes.": {
    uz: "Bazangizda Name va Notes nomli ustunlar bo'lishi kerak.",
    ru: "В базе нужны столбцы с названиями Name и Notes.",
  },
  "Is my delivery on today's list?": {
    uz: "Yetkazib berishim bugungi ro'yxatda bormi?",
    ru: "Моя доставка есть в списке на сегодня?",
  },
  "Please call me back tomorrow.": {
    uz: "Ertaga menga qo'ng'iroq qiling.",
    ru: "Перезвоните мне завтра, пожалуйста.",
  },
  "Add a task": { uz: "Vazifa qo'shish", ru: "Добавить задачу" },
  "Add an item": { uz: "Yozuv qo'shish", ru: "Добавить элемент" },
  "Report a problem": {
    uz: "Muammoni xabar qilish",
    ru: "Сообщить о проблеме",
  },
  "The checkout page shows an error.": {
    uz: "To'lov sahifasida xato chiqyapti.",
    ru: "На странице оплаты ошибка.",
  },
  When: { uz: "Qachon", ru: "Когда" },
  "Start a Zap": { uz: "Zap'ni ishga tushirish", ru: "Запустить Zap" },
  "I'd like to order a cake for Saturday.": {
    uz: "Shanbaga tort buyurtma qilmoqchi edim.",
    ru: "Хочу заказать торт на субботу.",
  },
  "What the customer wants": {
    uz: "Mijoz nima istaydi",
    ru: "Чего хочет клиент",
  },
  "Order or ticket number": {
    uz: "Buyurtma yoki murojaat raqami",
    ru: "Номер заказа или обращения",
  },
  "Start a scenario": {
    uz: "Ssenariyni ishga tushirish",
    ru: "Запустить сценарий",
  },
  "Start a workflow": {
    uz: "Jarayonni ishga tushirish",
    ru: "Запустить процесс",
  },
  "Leave the Webhook step's authentication on “None”.": {
    uz: "Webhook qadamida Authentication “None” bo'lib tursin.",
    ru: "В шаге Webhook оставьте Authentication в значении «None».",
  },
  "Start a flow": { uz: "Oqimni ishga tushirish", ru: "Запустить поток" },
  "Extra details": { uz: "Qo'shimcha ma'lumot", ru: "Дополнительные данные" },
  "What's my bonus balance?": {
    uz: "Bonus balansim qancha?",
    ru: "Сколько у меня бонусов?",
  },
  ID: { uz: "ID raqami", ru: "Номер ID" },
  "Save or change something": {
    uz: "Saqlash yoki o'zgartirish",
    ru: "Сохранить или изменить",
  },
  "Please change my delivery address.": {
    uz: "Yetkazib berish manzilimni o'zgartiring.",
    ru: "Измените мой адрес доставки, пожалуйста.",
  },
  "Send the details on": {
    uz: "Ma'lumotlarni uzatish",
    ru: "Передать данные дальше",
  },
  "Look a customer up": { uz: "Mijozni qidirib topish", ru: "Найти клиента" },
  "Is my account active?": {
    uz: "Hisobim faolmi?",
    ru: "Мой аккаунт активен?",
  },
  "Save a row": { uz: "Qatorni saqlash", ru: "Сохранить строку" },
  "Please let me know when it's back in stock.": {
    uz: "Yana sotuvga chiqsa, menga xabar bering.",
    ru: "Сообщите, когда снова появится в наличии.",
  },
  "Your table needs columns named email and note.": {
    uz: "Jadvalingizda email va note nomli ustunlar bo'lishi kerak.",
    ru: "В таблице нужны столбцы с названиями email и note.",
  },
  "Search your index": {
    uz: "Indeksingizdan qidirish",
    ru: "Искать в вашем индексе",
  },
  "Do you have a blue one in size M?": {
    uz: "M o'lchamda ko'ki bormi?",
    ru: "Есть синий, размер M?",
  },
  "It searches the fields named title and description.": {
    uz: "U title va description nomli maydonlardan qidiradi.",
    ru: "Поиск идёт по полям title и description.",
  },
  "The export button does nothing.": {
    uz: "Eksport tugmasi ishlamayapti.",
    ru: "Кнопка экспорта не работает.",
  },
  "Your workflow must listen for the event “assistant-request”.": {
    uz: "Jarayoningiz “assistant-request” hodisasini kutib turishi kerak.",
    ru: "Ваш процесс должен слушать событие «assistant-request».",
  },
  "Check for outages": { uz: "Uzilishlarni tekshirish", ru: "Проверить сбои" },
  "Is it down right now?": {
    uz: "Hozir ishlamayaptimi?",
    ru: "Сейчас не работает?",
  },
  "Run a query": { uz: "So'rovni bajarish", ru: "Выполнить запрос" },
}
