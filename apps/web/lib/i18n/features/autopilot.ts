/** Exact dashboard phrases. A key may exist only once across all dictionaries. */
export const translations: Record<string, { uz: string; ru: string }> = {
  "Autopilot": { uz: "Avtopilot", ru: "Автопилот" },
  "Sell more": { uz: "Ko'proq soting", ru: "Продавайте больше" },
}

/** Phrases with a value baked in; see the placeholders in dashboard-patterns.ts. */
export const patterns: [pattern: string, uz: string, ru: string][] = []
