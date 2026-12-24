import type { AttachmentProblem } from "./chat-attachments"
import type { ShopLanguage } from "./shop-window"
import {
  DEFAULT_WIDGET_APPEARANCE,
  DEFAULT_WIDGET_COPY,
  DEFAULT_WIDGET_THEME,
  type WidgetAppearanceSettings,
  type WidgetCopySettings,
  type WidgetThemeSettings,
} from "./widget-customization"

/**
 * Everything the widget itself says to a customer. The dashboard's
 * translations do not reach the widget, and a customer has no language setting
 * to change, so nothing here may be left in English only.
 */

/** 1 минуту, 2 минуты, 5 минут. */
const plural = (count: number, one: string, few: string, many: string) => {
  const tens = count % 100
  const units = count % 10

  return tens > 10 && tens < 20
    ? many
    : units === 1
      ? one
      : units > 1 && units < 5
        ? few
        : many
}

export type WidgetWords = {
  home: string
  chat: string
  help: string
  messages: string
  poweredBy: (name: string) => string
  close: string
  back: string
  loadMore: string
  loading: string
  beginning: string
  wentWrong: string
  /* help */
  searchHelp: string
  search: string
  article: string
  articles: (count: number) => string
  noArticles: string
  tryAnotherSearch: string
  stillNeedHelp: string
  askAboutArticle: string
  startChat: string
  /** The customer's own first message. */
  articleMessage: (title: string) => string
  /* past chats */
  noChats: string
  noChatsHint: string
  chatStarted: string
  recentChat: string
  unread: (count: string) => string
  justNow: string
  minutesAgo: (count: number) => string
  hoursAgo: (count: number) => string
  daysAgo: (count: number) => string
  pastChats: string
  photo: string
  card: string
  cards: (count: number) => string
  /* chat */
  resolvedStatus: string
  resolvedNote: string
  teammate: string
  typing: string
  answering: string
  enterDetailsAbove: string
  typeReply: string
  chooseOrType: string
  notSent: string
  notSentMany: string
  attachImage: string
  imagesPerMessage: (count: number) => string
  attachment: (problem: AttachmentProblem, limit?: string | number) => string
  startCall: string
  send: string
  /* the saved copy of a chat */
  downloadChat: string
  chatHistory: string
  assistant: string
  you: string
  saved: string
  onlyNewest: string
  /* name and email */
  enterDetails: string
  detailsReceived: string
  showDetails: string
  hideDetails: string
  name: string
  yourName: string
  email: string
  enterName: string
  nameTooLong: (limit: number) => string
  enterEmail: string
  badEmail: string
  emailTooLong: (limit: number) => string
  realEmail: string
  sending: string
  continue: string
  /* voice */
  talk: string
  talkTo: (name: string) => string
  voiceOnly: string
  connecting: string
  speaking: string
  listening: string
  callActive: string
  endCall: string
  showTranscript: string
  hideTranscript: string
  transcriptEmpty: string
}

export const WIDGET_WORDS: Record<ShopLanguage, WidgetWords> = {
  en: {
    home: "Home",
    chat: "Chat",
    help: "Help",
    messages: "Messages",
    poweredBy: (name) => `Powered by ${name}`,
    close: "Close",
    back: "Back",
    loadMore: "Load more",
    loading: "Loading…",
    beginning: "Beginning of chat",
    wentWrong: "Something went wrong. Please try again later.",
    searchHelp: "Search for help",
    search: "Search",
    article: "Article",
    articles: (count) => (count === 1 ? "1 article" : `${count} articles`),
    noArticles: "No articles found",
    tryAnotherSearch: "Try another word, or ask in the chat.",
    stillNeedHelp: "Still need help?",
    askAboutArticle: "Ask your question in the chat.",
    startChat: "Start a chat",
    articleMessage: (title) => `I need help with this article: ${title}`,
    noChats: "No conversations yet",
    noChatsHint: "Start a chat and the replies will be kept here.",
    chatStarted: "Chat started",
    recentChat: "Recent chat",
    unread: (count) => `${count} new`,
    justNow: "just now",
    minutesAgo: (count) => `${count} min ago`,
    hoursAgo: (count) => (count === 1 ? "1 hour ago" : `${count} hours ago`),
    daysAgo: (count) => (count === 1 ? "yesterday" : `${count} days ago`),
    pastChats: "Past conversations",
    photo: "Photo",
    card: "Card",
    cards: (count) => `${count} options`,
    resolvedStatus: "Conversation resolved",
    resolvedNote: "This conversation has been resolved.",
    teammate: "A teammate is on it",
    typing: "Typing…",
    answering: "Preparing a reply",
    enterDetailsAbove: "Enter your details above…",
    typeReply: "Type your reply…",
    chooseOrType: "Choose an option or type it…",
    notSent: "That message could not be sent. Please try again.",
    notSentMany: "Those messages could not be sent. Please try again.",
    attachImage: "Attach an image",
    imagesPerMessage: (count) =>
      `Up to ${count} image${count === 1 ? "" : "s"} per message`,
    attachment: (problem, limit) =>
      ({
        not_image: "Only images can be attached.",
        too_large: `That image is too large. The limit is ${limit}.`,
        too_many: `You can attach up to ${limit} image${limit === 1 ? "" : "s"} per message.`,
        unreadable: "That image could not be read.",
        upload_failed: "The image could not be uploaded. Try again.",
      })[problem],
    startCall: "Start a voice call",
    send: "Send message",
    downloadChat: "Download chat history",
    chatHistory: "Chat history",
    assistant: "Assistant",
    you: "You",
    saved: "Saved",
    onlyNewest: "Only the newest 1,000 messages are included.",
    enterDetails: "Enter your details to continue",
    detailsReceived: "Details received",
    showDetails: "Show details",
    hideDetails: "Hide details",
    name: "Name",
    yourName: "Your name",
    email: "Email",
    enterName: "Enter your name",
    nameTooLong: (limit) => `Name must be ${limit} characters or less`,
    enterEmail: "Enter your email",
    badEmail: "Enter a valid email address",
    emailTooLong: (limit) => `Email must be ${limit} characters or less`,
    realEmail: "Enter a real email address that can receive mail",
    sending: "Sending…",
    continue: "Continue",
    talk: "Talk with AI",
    talkTo: (name) => `Talk with ${name}.`,
    voiceOnly: "Voice only",
    connecting: "Connecting…",
    speaking: "Speaking…",
    listening: "Listening…",
    callActive: "Voice call active",
    endCall: "End the call",
    showTranscript: "Show transcript",
    hideTranscript: "Back to the call",
    transcriptEmpty: "What you both say will appear here.",
  },
  uz: {
    home: "Bosh sahifa",
    chat: "Chat",
    help: "Yordam",
    messages: "Xabarlar",
    poweredBy: (name) => `${name} asosida ishlaydi`,
    close: "Yopish",
    back: "Orqaga",
    loadMore: "Yana ko'rsatish",
    loading: "Yuklanmoqda…",
    beginning: "Suhbat boshi",
    wentWrong: "Xatolik yuz berdi. Birozdan keyin qayta urinib ko'ring.",
    searchHelp: "Yordam qidirish",
    search: "Qidirish",
    article: "Maqola",
    articles: (count) => `${count} ta maqola`,
    noArticles: "Maqola topilmadi",
    tryAnotherSearch: "Boshqa so'z yozib ko'ring yoki chatda so'rang.",
    stillNeedHelp: "Yana savolingiz bormi?",
    askAboutArticle: "Savolingizni chatda yozing.",
    startChat: "Chatni boshlash",
    articleMessage: (title) => `Shu maqola bo'yicha yordam kerak: ${title}`,
    noChats: "Hali suhbatlar yo'q",
    noChatsHint: "Chatni boshlang, javoblar shu yerda saqlanadi.",
    chatStarted: "Suhbat boshlandi",
    recentChat: "Oxirgi suhbat",
    unread: (count) => `${count} ta yangi`,
    justNow: "hozirgina",
    minutesAgo: (count) => `${count} daqiqa oldin`,
    hoursAgo: (count) => `${count} soat oldin`,
    daysAgo: (count) => (count === 1 ? "kecha" : `${count} kun oldin`),
    pastChats: "Oldingi suhbatlar",
    photo: "Rasm",
    card: "Kartochka",
    cards: (count) => `${count} ta variant`,
    resolvedStatus: "Suhbat yakunlangan",
    resolvedNote: "Bu suhbat yakunlangan.",
    teammate: "Xodimimiz javob beradi",
    typing: "Yozmoqda…",
    answering: "Javob tayyorlanmoqda",
    enterDetailsAbove: "Avval yuqorini to'ldiring…",
    typeReply: "Javobingizni yozing…",
    chooseOrType: "Variantni tanlang yoki yozing…",
    notSent: "Xabar yuborilmadi. Qayta urinib ko'ring.",
    notSentMany: "Xabarlar yuborilmadi. Qayta urinib ko'ring.",
    attachImage: "Rasm biriktirish",
    imagesPerMessage: (count) => `Bitta xabarda ${count} tagacha rasm`,
    attachment: (problem, limit) =>
      ({
        not_image: "Faqat rasm biriktirish mumkin.",
        too_large: `Rasm juda katta. Eng ko'pi ${limit}.`,
        too_many: `Bitta xabarga ko'pi bilan ${limit} ta rasm biriktirish mumkin.`,
        unreadable: "Bu rasmni ochib bo'lmadi.",
        upload_failed: "Rasm yuklanmadi. Qayta urinib ko'ring.",
      })[problem],
    startCall: "Ovozli qo'ng'iroq",
    send: "Yuborish",
    downloadChat: "Suhbatni yuklab olish",
    chatHistory: "Suhbat tarixi",
    assistant: "Yordamchi",
    you: "Siz",
    saved: "Saqlangan",
    onlyNewest: "Faqat oxirgi 1000 ta xabar kiritilgan.",
    enterDetails: "Davom etish uchun ma'lumotlaringizni yozing",
    detailsReceived: "Ma'lumotlar qabul qilindi",
    showDetails: "Ma'lumotlarni ko'rsatish",
    hideDetails: "Ma'lumotlarni yashirish",
    name: "Ism",
    yourName: "Ismingiz",
    email: "Email",
    enterName: "Ismingizni yozing",
    nameTooLong: (limit) => `Ism ${limit} ta belgidan oshmasin`,
    enterEmail: "Emailingizni yozing",
    badEmail: "Email manzilini to'g'ri yozing",
    emailTooLong: (limit) => `Email ${limit} ta belgidan oshmasin`,
    realEmail: "Xat qabul qiladigan haqiqiy email yozing",
    sending: "Yuborilmoqda…",
    continue: "Davom etish",
    talk: "AI bilan gaplashish",
    talkTo: (name) => `${name} bilan gaplashing.`,
    voiceOnly: "Faqat ovoz",
    connecting: "Ulanmoqda…",
    speaking: "Gapirmoqda…",
    listening: "Tinglamoqda…",
    callActive: "Qo'ng'iroq davom etmoqda",
    endCall: "Qo'ng'iroqni tugatish",
    showTranscript: "Suhbat matnini ko'rsatish",
    hideTranscript: "Qo'ng'iroqqa qaytish",
    transcriptEmpty: "Suhbat matni shu yerda paydo bo'ladi.",
  },
  ru: {
    home: "Главная",
    chat: "Чат",
    help: "Помощь",
    messages: "Сообщения",
    poweredBy: (name) => `Работает на ${name}`,
    close: "Закрыть",
    back: "Назад",
    loadMore: "Показать ещё",
    loading: "Загрузка…",
    beginning: "Начало чата",
    wentWrong: "Что-то пошло не так. Попробуйте чуть позже.",
    searchHelp: "Поиск по справке",
    search: "Искать",
    article: "Статья",
    articles: (count) =>
      `${count} ${plural(count, "статья", "статьи", "статей")}`,
    noArticles: "Ничего не найдено",
    tryAnotherSearch: "Попробуйте другое слово или спросите в чате.",
    stillNeedHelp: "Остались вопросы?",
    askAboutArticle: "Задайте вопрос в чате.",
    startChat: "Начать чат",
    articleMessage: (title) => `Нужна помощь по статье: ${title}`,
    noChats: "Чатов пока нет",
    noChatsHint: "Начните чат, и ответы сохранятся здесь.",
    chatStarted: "Чат начат",
    recentChat: "Последний чат",
    unread: (count) => `Новых: ${count}`,
    justNow: "только что",
    minutesAgo: (count) =>
      `${count} ${plural(count, "минуту", "минуты", "минут")} назад`,
    hoursAgo: (count) =>
      `${count} ${plural(count, "час", "часа", "часов")} назад`,
    daysAgo: (count) =>
      count === 1
        ? "вчера"
        : `${count} ${plural(count, "день", "дня", "дней")} назад`,
    pastChats: "Прошлые чаты",
    photo: "Фото",
    card: "Карточка",
    cards: (count) =>
      `${count} ${plural(count, "вариант", "варианта", "вариантов")}`,
    resolvedStatus: "Чат завершён",
    resolvedNote: "Этот чат завершён.",
    teammate: "Вам ответит сотрудник",
    typing: "Печатает…",
    answering: "Готовим ответ",
    enterDetailsAbove: "Сначала заполните данные…",
    typeReply: "Напишите ответ…",
    chooseOrType: "Выберите вариант или напишите…",
    notSent: "Сообщение не отправлено. Попробуйте ещё раз.",
    notSentMany: "Сообщения не отправлены. Попробуйте ещё раз.",
    attachImage: "Прикрепить фото",
    imagesPerMessage: (count) => `До ${count} фото в одном сообщении`,
    attachment: (problem, limit) =>
      ({
        not_image: "Можно прикрепить только фото.",
        too_large: `Фото слишком большое. Максимум ${limit}.`,
        too_many: `В одном сообщении можно отправить до ${limit} фото.`,
        unreadable: "Не удалось открыть это фото.",
        upload_failed: "Фото не загрузилось. Попробуйте ещё раз.",
      })[problem],
    startCall: "Голосовой звонок",
    send: "Отправить",
    downloadChat: "Скачать переписку",
    chatHistory: "История чата",
    assistant: "Ассистент",
    you: "Вы",
    saved: "Сохранено",
    onlyNewest: "Включены только последние 1000 сообщений.",
    enterDetails: "Чтобы продолжить, укажите свои данные",
    detailsReceived: "Данные получены",
    showDetails: "Показать данные",
    hideDetails: "Скрыть данные",
    name: "Имя",
    yourName: "Ваше имя",
    email: "Email",
    enterName: "Укажите имя",
    nameTooLong: (limit) => `Имя должно быть не длиннее ${limit} символов`,
    enterEmail: "Укажите email",
    badEmail: "Проверьте адрес email",
    emailTooLong: (limit) => `Email должен быть не длиннее ${limit} символов`,
    realEmail: "Укажите настоящий email, на который приходят письма",
    sending: "Отправляем…",
    continue: "Продолжить",
    talk: "Поговорить с ИИ",
    talkTo: (name) => `Поговорите с ${name}.`,
    voiceOnly: "Только голос",
    connecting: "Соединяем…",
    speaking: "Говорит…",
    listening: "Слушает…",
    callActive: "Идёт звонок",
    endCall: "Завершить звонок",
    showTranscript: "Показать текст разговора",
    hideTranscript: "Вернуться к звонку",
    transcriptEmpty: "Здесь появится текст разговора.",
  },
}

/** "5 daqiqa oldin". Browsers know no Uzbek, so it is not left to them. */
export const timeAgo = (at: number, words: WidgetWords, now = Date.now()) => {
  const minutes = Math.floor(Math.max(0, now - at) / 60_000)

  return minutes < 1
    ? words.justNow
    : minutes < 60
      ? words.minutesAgo(minutes)
      : minutes < 1440
        ? words.hoursAgo(Math.floor(minutes / 60))
        : words.daysAgo(Math.floor(minutes / 1440))
}

/* ── the owner's wording ───────────────────────────────────────────────── */

type Translated = Record<Exclude<ShopLanguage, "en">, string>

const COPY: Record<keyof WidgetCopySettings, Translated> = {
  homeGreeting: { uz: "Assalomu alaykum 👋", ru: "Здравствуйте 👋" },
  homeHeadline: { uz: "Sizga qanday yordam beraylik?", ru: "Чем вам помочь?" },
  startChatLabel: { uz: "Chatni boshlash", ru: "Начать чат" },
  inputPlaceholder: { uz: "Xabar yozing…", ru: "Напишите сообщение…" },
  onlineLabel: {
    uz: "Doim aloqada",
    ru: "Онлайн · отвечает сразу",
  },
  talkToHumanLabel: {
    uz: "Xodim bilan gaplashish",
    ru: "Поговорить с сотрудником",
  },
}

const LAUNCHER = {
  launcherLabel: { uz: "Bizga yozing", ru: "Напишите нам" },
  voiceLauncherLabel: { uz: "Biz bilan gaplashing", ru: "Поговорите с нами" },
  launcherPromptText: {
    uz: "Savolingiz bormi? Bizga yozing",
    ru: "Есть вопрос? Напишите нам",
  },
} satisfies Partial<Record<keyof WidgetAppearanceSettings, Translated>>

/**
 * An owner's own words are shown as they wrote them. Only a text nobody has
 * touched, still our English default, is said in the customer's language.
 */
const translateDefaults = <T extends object>(
  own: T,
  defaults: T,
  translations: Partial<Record<keyof T, Translated>>,
  language: ShopLanguage
): T => {
  if (language === "en") {
    return own
  }

  const result = { ...own }

  for (const key of Object.keys(translations) as (keyof T)[]) {
    if (own[key] === defaults[key]) {
      result[key] = translations[key]![language] as T[keyof T]
    }
  }

  return result
}

export const localizeWidgetCopy = (
  copy: WidgetCopySettings,
  language: ShopLanguage
) => translateDefaults(copy, DEFAULT_WIDGET_COPY, COPY, language)

export const localizeWidgetLauncher = (
  appearance: WidgetAppearanceSettings,
  language: ShopLanguage
) =>
  translateDefaults(appearance, DEFAULT_WIDGET_APPEARANCE, LAUNCHER, language)

export const localizeWidgetTheme = (
  theme: WidgetThemeSettings,
  language: ShopLanguage
) =>
  translateDefaults(
    theme,
    DEFAULT_WIDGET_THEME,
    { assistantName: { uz: "Yordamchi", ru: "Ассистент" } },
    language
  )
