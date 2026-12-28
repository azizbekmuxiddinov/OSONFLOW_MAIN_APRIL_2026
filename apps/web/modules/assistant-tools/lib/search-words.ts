/**
 * What people type for an app's keywords in Uzbek and Russian. Mostly stems, so
 * one entry covers every ending a word can take.
 */
const SAME_WORDS: Record<string, string> = {
  order: "buyurtma заказ",
  delivery: "yetkazib доставк",
  store: "do'kon магазин",
  billing: "to'lov hisob оплат платеж платёж счет счёт",
  subscription: "obuna tarif подписк тариф",
  refund: "qaytarish qaytarib возврат вернуть",
  card: "karta карт",
  invoice: "hisob-faktura инвойс счет счёт",
  crm: "mijozlar bazasi срм клиент",
  lead: "lid лид заявк",
  contact: "kontakt контакт",
  support: "yordam поддержк помощ",
  ticket: "murojaat тикет обращени",
  helpdesk: "yordam поддержк",
  sales: "sotuv продаж",
  deal: "bitim сделк",
  voice: "ovoz голос",
  phone: "telefon телефон",
  notify: "xabar bildirish уведомлен сообщ",
  message: "xabar сообщен",
  bot: "бот",
  incident: "hodisa инцидент сбо",
  outage: "ishlamay uzilish сбо не работает",
  sms: "смс",
  email: "email pochta xat почт письм",
  appointment: "qabul yozilish запис прием приём",
  booking: "bron yozilish брон запис",
  meeting: "uchrashuv встреч",
  calendar: "taqvim календар",
  schedule: "vaqt расписани",
  video: "video видео",
  spreadsheet: "jadval таблиц",
  excel: "эксел",
  list: "ro'yxat список",
  database: "baza база",
  notes: "eslatma заметк",
  task: "vazifa задач",
  todo: "vazifa задач",
  project: "loyiha проект",
  board: "doska доск",
  bug: "xato ошибк баг",
  reminder: "eslatma напоминани",
  automation: "avtomatlashtirish автоматизац",
  amocrm: "амо амоцрм",
  bitrix: "bitriks битрикс",
  search: "qidiruv поиск",
  analytics: "tahlil аналитик",
  code: "kod код",
  custom: "tizim система свой",
}

/** The Uzbek ʻ and ʼ are typed in many ways; all of them mean the same here. */
export const plainText = (text: string) =>
  text.toLowerCase().replace(/[‘’ʻʼ`´]/g, "'")

export const inEveryLanguage = (keywords = "") =>
  keywords
    .split(" ")
    .flatMap((word) => [word, ...(SAME_WORDS[word]?.split(" ") ?? [])])

/** Shorter stems would match words that have nothing to do with them. */
const SHORTEST_STEM = 4

/** Part of what the app says about itself, or a known word with an ending. */
export const isAbout = (
  word: string,
  { text, stems }: { text: string; stems: string[] }
) =>
  text.includes(word) ||
  stems.some((stem) => stem.length >= SHORTEST_STEM && word.startsWith(stem))
