/**
 * Which Gemini voice a call uses, and how it is told to speak. Shared by the
 * dashboard and the backend.
 */
export const DEFAULT_GEMINI_LIVE_MODEL = "gemini-live-1"

/** Google stops serving these on 31 March 2027. The voices are the same. */
const RETIRED_MODELS = new Set([
  "gemini-2.5-flash-native-audio-preview-12-2025",
  "gemini-2.5-flash-native-audio-preview-09-2025",
])

/** The model to call for a saved setting, moved on from one that is ending. */
export const resolveGeminiLiveModel = (saved?: string | null) => {
  const model = saved?.trim()
  return model && !RETIRED_MODELS.has(model) ? model : DEFAULT_GEMINI_LIVE_MODEL
}

/**
 * The model that takes the call when Google turns the first one away. On a free
 * key gemini-live-1 answers only 20 calls a day; gemini-4-live has no daily
 * limit, and the same voices and price.
 */
export const backupGeminiLiveModel = (model: string) =>
  model === "gemini-4-live" ? "gemini-3.8-live" : "gemini-4-live"

/**
 * Without a language the voices speak everything with an American accent. The
 * customer may still talk in any language and is answered in it.
 */
const SPEECH_LANGUAGES: Record<string, string> = {
  uz: "uz",
  ru: "ru-RU",
  en: "en-US",
}

export const geminiSpeechLanguage = (language?: string) =>
  SPEECH_LANGUAGES[language ?? ""]

export const GEMINI_ACCENT_INSTRUCTION = `Speak every language as a native speaker of it does, never with a foreign accent. Speak Uzbek as people in Tashkent do: a clear q, g' and h, o' as in o'zbek, even vowels and the stress on the last syllable, at a lively phone pace, greeting back with "Vaalaykum assalom".`
