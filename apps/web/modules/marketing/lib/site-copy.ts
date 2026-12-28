/** Copy the homepage shows in one place and search engines read in another. */

export const FAQ = [
  {
    id: "faq-made-up",
    q: "How do you stop the AI making things up?",
    a: "It only answers from what you gave it. If the answer isn't there, your team gets the chat.",
  },
  {
    id: "faq-languages",
    q: "Which languages does it answer in?",
    a: "It replies in the language your customer writes in, including Uzbek, Russian and English.",
  },
  {
    id: "faq-takeover",
    q: "How does my team take over?",
    a: "They get a notification and open the chat with everything already in it.",
  },
  {
    id: "faq-voice",
    q: "How does voice support work?",
    a: "Customers speak, and Osonflow answers out loud from the same content.",
  },
  {
    id: "faq-data",
    q: "Is my data safe?",
    a: "Your files stay in your workspace and never train public AI models.",
  },
  {
    id: "faq-limit",
    q: "Is there a limit on how many chats I can have?",
    a: "We charge for team seats, not conversations.",
  },
]

/**
 * What each tool does here is what its template in the product does. The name
 * sits where the language wants it, so sentences are translated whole.
 */
export const TOOLS = [
  ["Shopify", "shopify-mark.png", "Finds the order in {tool}."],
  [
    "Stripe",
    "stripe-mark.svg",
    "Refunds through {tool} when your policy allows it.",
  ],
  ["Gmail", "gmail-mark.png", "Emails the customer from {tool}."],
  ["HubSpot", "hubspot.png", "Saves the lead in {tool}."],
  ["Zendesk", "zendesk-mark.png", "Opens a ticket in {tool}."],
  ["Slack", "slack.svg", "Tells your team in {tool}."],
  ["Notion", "notion.png", "Looks up the entry in {tool}."],
  ["Salesforce", "salesforce.png", "Pulls the record from {tool}."],
  ["Linear", "linear.png", "Files the bug in {tool}."],
  ["Intercom", "intercom.png", "Checks the plan in {tool}."],
] as const

export const PLANS: {
  name: string
  price: string
  unit?: string
  brief: string
  cta: string
  href: string
  /** The plan most businesses need. */
  main?: boolean
  has: string[]
}[] = [
  {
    name: "Starter",
    price: "0",
    unit: "soms/mo",
    brief: "2 seats",
    cta: "Start free",
    href: "/sign-up",
    has: [
      "1 widget & embed",
      "2 agent seats",
      "Answers from your files and website",
      "Basic analytics",
    ],
  },
  {
    name: "Growth",
    price: "299\u00a0000",
    unit: "soms/mo",
    brief: "10 seats",
    cta: "Start free trial",
    href: "/sign-up",
    main: true,
    has: [
      "Everything in Starter",
      "Up to 10 agent seats",
      "Realtime voice support",
      "Routing by topic and confidence",
      "Customer memory",
      "Full analytics suite",
    ],
  },
  {
    name: "Enterprise",
    price: "Custom",
    brief: "SSO and SLA",
    cta: "Talk to sales",
    href: "mailto:support@osonflow.uz",
    has: [
      "Everything in Growth",
      "SSO & advanced roles",
      "Custom integrations",
      "Dedicated routing review",
      "SLA & priority support",
    ],
  },
]
