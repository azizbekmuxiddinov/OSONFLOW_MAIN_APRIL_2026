"use client"

import { useMemo } from "react"
import { useAtomValue } from "jotai"
import {
  guessShopLanguage,
  pickShopLanguage,
} from "@workspace/ui/lib/shop-window"
import {
  mergeWidgetCopy,
  mergeWidgetTheme,
} from "@workspace/ui/lib/widget-customization"
import {
  localizeWidgetCopy,
  localizeWidgetTheme,
  WIDGET_WORDS,
} from "@workspace/ui/lib/widget-words"
import {
  requestedLanguageAtom,
  widgetSettingsAtom,
} from "@/modules/widget/atoms/widget-atoms"

/** The customer's language, or the one the business writes in. */
export const useWidgetLanguage = () => {
  const requested = useAtomValue(requestedLanguageAtom)
  const settings = useAtomValue(widgetSettingsAtom)

  return useMemo(() => {
    if (requested) {
      return requested
    }

    const own = [
      settings?.greetMessage,
      settings?.widgetCopy?.homeHeadline,
      settings?.widgetCopy?.startChatLabel,
    ].join(" ")

    return pickShopLanguage(
      typeof navigator === "undefined" ? [] : navigator.languages,
      guessShopLanguage(own)
    )
  }, [requested, settings])
}

/** What the widget says by itself, and what its owner has it say. */
export const useWidgetWords = () => {
  const language = useWidgetLanguage()
  const settings = useAtomValue(widgetSettingsAtom)
  const copy = useMemo(
    () => localizeWidgetCopy(mergeWidgetCopy(settings?.widgetCopy), language),
    [language, settings?.widgetCopy]
  )

  return { language, words: WIDGET_WORDS[language], copy }
}

/** The owner's look, with an assistant nobody named called by its job. */
export const useWidgetTheme = () => {
  const language = useWidgetLanguage()
  const settings = useAtomValue(widgetSettingsAtom)

  return useMemo(
    () => localizeWidgetTheme(mergeWidgetTheme(settings?.theme), language),
    [language, settings?.theme]
  )
}
