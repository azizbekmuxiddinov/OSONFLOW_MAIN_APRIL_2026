/**
 * The assistant's first words. An owner's own greeting is used as written; one
 * nobody has touched is said in the customer's language, so an Uzbek or
 * Russian chat does not open in English.
 */
export const WIDGET_GREETINGS = {
  en: "Hi! How can I help you today?",
  uz: "Assalomu alaykum! Sizga qanday yordam bera olaman?",
  ru: "Здравствуйте! Чем могу помочь?",
} as const

export type WidgetGreetingLanguage = keyof typeof WIDGET_GREETINGS

export const widgetGreeting = (
  own: string | undefined,
  language: WidgetGreetingLanguage = "en"
) => {
  const text = own?.trim()

  return !text || text === WIDGET_GREETINGS.en
    ? WIDGET_GREETINGS[language]
    : text
}
