import { useLanguage } from "@/lib/i18n/language-provider"

/**
 * Sentences with a name in them ("Connect Shopify"). The page translator works
 * on whole pieces of text, so the sentence is translated first and the name put
 * in afterwards.
 */
export const useWords = () => {
  const { t } = useLanguage()

  return {
    t,
    say: (sentence: string, values: Record<string, string | number>) =>
      Object.entries(values).reduce(
        (text, [key, value]) => text.replaceAll(`{${key}}`, String(value)),
        t(sentence)
      ),
  }
}
