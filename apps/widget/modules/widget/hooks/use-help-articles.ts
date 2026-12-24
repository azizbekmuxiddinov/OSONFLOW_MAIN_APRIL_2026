"use client"

import { useMemo } from "react"
import { useAtomValue } from "jotai"
import {
  widgetSettingsAtom,
  type WidgetHelpArticle,
  type WidgetHelpTopic,
  type WidgetHomeHelpCard,
} from "@/modules/widget/atoms/widget-atoms"
import { homeHelpCards, visibleHelpTopics } from "@workspace/ui/lib/help-topics"
import { mergeWidgetAppearance } from "@workspace/ui/lib/widget-customization"

type LegacyHelpTopic = {
  title: string
  excerpt: string
  articles: {
    article1: WidgetHelpArticle
    article2: WidgetHelpArticle
    article3: WidgetHelpArticle
  }
}

type LegacyHelpTopics = {
  topic1: LegacyHelpTopic
  topic2: LegacyHelpTopic
  topic3: LegacyHelpTopic
}

const isLegacyHelpTopics = (value: unknown): value is LegacyHelpTopics =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  "topic1" in value &&
  "topic2" in value &&
  "topic3" in value

const helpTopicsToArray = (value: unknown): WidgetHelpTopic[] => {
  if (Array.isArray(value)) {
    return value
  }

  if (!isLegacyHelpTopics(value)) {
    return []
  }

  return [value.topic1, value.topic2, value.topic3].map((topic) => ({
    title: topic.title,
    excerpt: topic.excerpt,
    articles: [
      topic.articles.article1,
      topic.articles.article2,
      topic.articles.article3,
    ],
  }))
}

/** Every topic as saved, before the unfinished and example ones are left out. */
const useSavedHelpTopics = () => {
  const widgetSettings = useAtomValue(widgetSettingsAtom)

  return useMemo(
    () =>
      mergeWidgetAppearance(widgetSettings?.appearance).showHelpCenter
        ? helpTopicsToArray(widgetSettings?.helpTopics)
        : [],
    [widgetSettings?.appearance, widgetSettings?.helpTopics]
  )
}

export const useHelpTopics = (): WidgetHelpTopic[] => {
  const topics = useSavedHelpTopics()

  return useMemo(() => visibleHelpTopics(topics), [topics])
}

export const useHomeHelpCards = (): WidgetHomeHelpCard[] => {
  const widgetSettings = useAtomValue(widgetSettingsAtom)
  const topics = useSavedHelpTopics()
  const homeCards = widgetSettings?.homeCards

  return useMemo(
    () =>
      homeHelpCards(Array.isArray(homeCards) ? homeCards : null, topics).map(
        (card) => ({ type: "article" as const, ...card })
      ),
    [homeCards, topics]
  )
}
