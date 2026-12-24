/**
 * The help articles every widget starts with. They show an owner what a topic
 * looks like, and describe a software product nobody here sells, so customers
 * only see an article once the owner has made it their own.
 */

export type HelpArticle = { title: string; excerpt: string; body: string }
export type HelpTopic = {
  title: string
  excerpt: string
  articles: HelpArticle[]
}

export const SAMPLE_HELP_TOPICS: HelpTopic[] = [
  {
    title: "Getting started",
    excerpt: "Setup guides and first steps for new users.",
    articles: [
      {
        title: "How do I get started?",
        excerpt:
          "Learn the fastest way to begin and get value from the product.",
        body: "Getting started is simple:\n\n1. Create your account and complete the first setup steps.\n2. Add your key details so the assistant can understand your needs.\n3. Open chat if you need help with a specific question.",
      },
      {
        title: "What should I do first?",
        excerpt: "A quick checklist for the first useful actions.",
        body: "Start with the most important setup items first.\n\nConfirm your profile, review the available tools, and ask the assistant any product-specific question you have.",
      },
      {
        title: "Where can I ask questions?",
        excerpt: "Find the best place to get help in the widget.",
        body: "Use the Help tab for written articles. Use Messages or Start AI chat when you want a conversational answer.",
      },
    ],
  },
  {
    title: "Billing and plans",
    excerpt: "Plan, billing, and subscription information.",
    articles: [
      {
        title: "What are your pricing plans?",
        excerpt:
          "Review where to find plan, billing, and subscription information.",
        body: "Pricing depends on the plan and features enabled for your organization.\n\nYou can check the current plan from your account or billing page.",
      },
      {
        title: "How do I update billing?",
        excerpt: "Learn where billing details are managed.",
        body: "Billing details are usually managed from your account billing page.\n\nIf you cannot find it, start an AI chat and ask for billing help.",
      },
      {
        title: "Can I change my plan?",
        excerpt: "Understand the next step for upgrades or changes.",
        body: "Plan changes depend on your organization settings.\n\nContact support or start an AI chat with the plan you want to change to.",
      },
    ],
  },
  {
    title: "Account help",
    excerpt: "Login, access, and profile issue guidance.",
    articles: [
      {
        title: "I need help with my account",
        excerpt:
          "Find the best next step for login, access, or profile issues.",
        body: "For account help, first confirm that your email address and organization are correct.\n\nIf you cannot access something, start an AI chat with the details of the issue.",
      },
      {
        title: "I cannot log in",
        excerpt: "Troubleshoot login and access problems.",
        body: "Check that you are using the right email address and organization.\n\nIf login still fails, include the error message when you contact support.",
      },
      {
        title: "How do I update my profile?",
        excerpt: "Find where your personal account details live.",
        body: "Profile settings are managed in your account area.\n\nIf you do not see the field you need, ask the assistant for help.",
      },
    ],
  },
]

const keyOf = (article: HelpArticle) =>
  `${article.title.trim()}\n${article.body.trim()}`

const SAMPLE_KEYS = new Set(
  SAMPLE_HELP_TOPICS.flatMap((topic) => topic.articles.map(keyOf))
)

export const isSampleArticle = (article: HelpArticle) =>
  SAMPLE_KEYS.has(keyOf(article))

const isReady = (article: HelpArticle) =>
  Boolean(
    article.title.trim() && article.excerpt.trim() && article.body.trim()
  ) && !isSampleArticle(article)

const cleanTopic = (topic: HelpTopic): HelpTopic => ({
  title: topic.title.trim(),
  excerpt: topic.excerpt.trim(),
  articles: topic.articles.filter(isReady).map((article) => ({
    title: article.title.trim(),
    excerpt: article.excerpt.trim(),
    body: article.body.trim(),
  })),
})

const isShown = (topic: HelpTopic) =>
  Boolean(topic.title && topic.excerpt && topic.articles.length)

/** The topics a customer sees: finished ones, in the owner's own words. */
export const visibleHelpTopics = (topics: HelpTopic[]) =>
  topics.map(cleanTopic).filter(isShown)

export type HomeCard = {
  type?: unknown
  topicIndex?: unknown
  articleIndex?: unknown
}

const indexOf = (value: unknown) => {
  const index = Number(value ?? 0)
  return Number.isInteger(index) && index >= 0 ? index : -1
}

/**
 * The articles on the widget's first screen. The owner's picks count positions
 * in the whole list, so they are looked up there before anything is hidden.
 */
export const homeHelpCards = (
  cards: HomeCard[] | null | undefined,
  topics: HelpTopic[]
) => {
  const picked = (cards ?? []).flatMap((card) => {
    const topic = topics[indexOf(card.topicIndex)]
    const article = topic?.articles[indexOf(card.articleIndex)]

    if (!topic || !article || !isReady(article)) {
      return []
    }

    const shown = cleanTopic(topic)
    const at = topic.articles.filter(isReady).indexOf(article)

    return isShown(shown)
      ? [{ topic: shown, article: shown.articles[at]! }]
      : []
  })

  return picked.length
    ? picked
    : visibleHelpTopics(topics)
        .slice(0, 3)
        .map((topic) => ({ topic, article: topic.articles[0]! }))
}
