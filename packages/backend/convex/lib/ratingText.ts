/**
 * Everything a customer reads about ratings, in the language they were
 * actually writing in. The widget gets these words from the server too, so
 * there is one copy of them.
 */

export type RatingScore = "bad" | "okay" | "good"
export type CustomerLanguage = "en" | "uz" | "ru"

type RatingText = {
  question: string
  bad: string
  okay: string
  good: string
  thanks: string
  /** Asked under a "bad" answer. */
  whatWentWrong: string
  /** Asked under any other answer. */
  anythingElse: string
  send: string
  commentSaved: string
  yourAnswer: string
  failed: string
  /** Telegram, after a tap. */
  thanksBad: string
  tooLate: string
  stillOpen: string
}

export const RATING_TEXT: Record<CustomerLanguage, RatingText> = {
  en: {
    question: "How was our help?",
    bad: "Bad",
    okay: "Okay",
    good: "Good",
    thanks: "Thank you for your answer.",
    whatWentWrong: "What went wrong?",
    anythingElse: "Want to add anything?",
    send: "Send",
    commentSaved: "Thank you, we got your comment.",
    yourAnswer: "Your answer:",
    failed: "That did not work. Please try again in a minute.",
    thanksBad:
      "Thank you for telling us. If you still need help, just write here.",
    tooLate: "This answer can no longer be changed.",
    stillOpen: "This chat is open again. Please answer when it is finished.",
  },
  uz: {
    question: "Yordamimiz qanday bo'ldi?",
    bad: "Yomon",
    okay: "O'rtacha",
    good: "Yaxshi",
    thanks: "Javobingiz uchun rahmat.",
    whatWentWrong: "Nima yoqmadi?",
    anythingElse: "Yana biror gap qo'shasizmi?",
    send: "Yuborish",
    commentSaved: "Rahmat, fikringizni oldik.",
    yourAnswer: "Javobingiz:",
    failed: "Yuborib bo'lmadi. Bir daqiqadan keyin qayta urinib ko'ring.",
    thanksBad:
      "Aytganingiz uchun rahmat. Yordam kerak bo'lsa, shu yerga yozing.",
    tooLate: "Bu javobni endi o'zgartirib bo'lmaydi.",
    stillOpen: "Bu suhbat yana ochildi. Tugagach javob bering.",
  },
  ru: {
    question: "Как мы вам помогли?",
    bad: "Плохо",
    okay: "Нормально",
    good: "Хорошо",
    thanks: "Спасибо за ваш ответ.",
    whatWentWrong: "Что пошло не так?",
    anythingElse: "Хотите что-нибудь добавить?",
    send: "Отправить",
    commentSaved: "Спасибо, мы получили ваш комментарий.",
    yourAnswer: "Ваш ответ:",
    failed: "Не получилось. Попробуйте ещё раз через минуту.",
    thanksBad:
      "Спасибо, что сказали. Если помощь ещё нужна, просто напишите сюда.",
    tooLate: "Этот ответ уже нельзя изменить.",
    stillOpen: "Этот чат снова открыт. Ответьте, когда он завершится.",
  },
}

const UZBEK_WORDS =
  /^(salom|assalomu|alaykum|rahmat|raxmat|qancha|nechpul|necha|narx|narxi|narxlari|bormi|bor|yo'q|yoq|yo'qmi|kerak|qanday|qanaqa|qachon|qayerda|qayerga|qaysi|nima|nega|ha|xa|mayli|men|menga|mening|siz|sizda|sizlarda|biz|bu|shu|uchun|bilan|va|emas|yaxshi|yomon|iltimos|mumkin|mumkinmi|buyurtma|olaman|olmoqchiman|bermoqchi|qilish|qilaman|qildim|bo'ladi|boladi|bo'ldi|so'm|som|yetkazib|hali|endi|ham|lekin|to'lov|xizmat|savol)$/
const ENGLISH_WORDS =
  /^(the|is|are|you|your|hello|hi|hey|what|how|when|where|why|please|thanks|thank|my|me|order|can|could|do|does|did|i|it|not|and|for|to|have|want|need|with|this|that|of|price|much|help|yes|no|ok|okay|we|on|in|was)$/

/** The language of a piece of text, or null when it does not give one away. */
export const languageOfText = (text: string): CustomerLanguage | null => {
  // Letters only Uzbek Cyrillic has; the answer comes back in Latin script.
  if (/[ўқғҳ]/i.test(text)) {
    return "uz"
  }

  if (/[а-яё]/i.test(text)) {
    return "ru"
  }

  const words = text
    .toLowerCase()
    .replace(/[ʻʼ‘’`´]/g, "'")
    .split(/[^a-z']+/)
    .filter(Boolean)
  const uzbek = words.filter((word) => UZBEK_WORDS.test(word)).length
  const english = words.filter((word) => ENGLISH_WORDS.test(word)).length

  return uzbek === english ? null : uzbek > english ? "uz" : "en"
}

/**
 * What the customer wrote decides. When that says nothing ("42"), the replies
 * they got do, then the language of their device.
 */
export const pickCustomerLanguage = ({
  customerText,
  replyText,
  deviceLanguage,
}: {
  customerText: string
  replyText: string
  deviceLanguage?: string
}): CustomerLanguage => {
  const written = languageOfText(customerText) ?? languageOfText(replyText)

  if (written) {
    return written
  }

  const device = deviceLanguage?.toLowerCase()

  if (!device || device.startsWith("uz")) {
    return "uz"
  }

  return device.startsWith("ru") ? "ru" : "en"
}
