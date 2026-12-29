/** Exact dashboard phrases. A key may exist only once across all dictionaries. */
export const translations: Record<string, { uz: string; ru: string }> = {
  "Telegram channel": { uz: "Telegram kanal", ru: "Telegram-канал" },
  "Social media": { uz: "Ijtimoiy tarmoqlar", ru: "Соцсети" },
}

/** Phrases with a value baked in; see the placeholders in dashboard-patterns.ts. */
export const patterns: [pattern: string, uz: string, ru: string][] = []
