import { appPath } from "@/lib/urls"

/**
 * Facts every landing option shares: plans, FAQ, tools, links. Nothing here is
 * invented for a mockup; it is what the current homepage already states.
 */
export const SIGN_UP = appPath("/sign-up")
export const SIGN_IN = appPath("/sign-in")
export const SALES = "mailto:support@osonflow.uz"

export type Plan = {
  name: string
  price: string
  unit?: string
  for: string
  cta: string
  href: string
  main?: boolean
  has: string[]
}

export const PLANS: Plan[] = [
  {
    name: "Starter",
    price: "0",
    unit: "soms / month",
    for: "For small teams trying AI on their website.",
    cta: "Start free",
    href: SIGN_UP,
    has: [
      "1 widget",
      "2 agent seats",
      "Answers from your files and website",
      "Basic analytics",
    ],
  },
  {
    name: "Growth",
    price: "299 000",
    unit: "soms / month",
    for: "For teams running AI and people side by side.",
    cta: "Start free trial",
    href: SIGN_UP,
    main: true,
    has: [
      "Everything in Starter",
      "Up to 10 agent seats",
      "Realtime voice support",
      "Routing by topic and confidence",
      "Customer memory",
      "Full analytics",
    ],
  },
  {
    name: "Enterprise",
    price: "Custom",
    for: "For high volume support with security needs.",
    cta: "Talk to sales",
    href: SALES,
    has: [
      "Everything in Growth",
      "SSO and advanced roles",
      "Custom integrations",
      "Dedicated routing review",
      "SLA and priority support",
    ],
  },
]

export const FAQ = [
  {
    q: "How do you stop the AI making things up?",
    a: "Osonflow only answers from the content you give it: your documents, your website and your policies. If the answer isn't there, it doesn't guess. It passes the chat to your team.",
  },
  {
    q: "Which languages does it answer in?",
    a: "It replies in the language your customer writes in, including Uzbek, Russian and English.",
  },
  {
    q: "How does my team take over?",
    a: "When a customer asks for a person, or Osonflow isn't sure enough, your team is notified. They open the chat with the whole conversation in it, so the customer never has to repeat anything.",
  },
  {
    q: "How does voice support work?",
    a: "Customers speak instead of typing. Osonflow listens, finds the answer in your content and replies out loud. Voice chats land in the same inbox as text.",
  },
  {
    q: "Is my data safe?",
    a: "Your files and uploads stay inside your own workspace. They are never shared with other customers, and never used to train public AI models.",
  },
  {
    q: "Is there a limit on how many chats I can have?",
    a: "We charge for team seats, not conversations. Starter includes 2 seats for your team; Growth includes up to 10.",
  },
]

export const TOOLS = [
  { name: "Shopify", file: "shopify-mark.png" },
  { name: "Gmail", file: "gmail-mark.png" },
  { name: "Slack", file: "slack.svg" },
  { name: "Zendesk", file: "zendesk-mark.png" },
  { name: "HubSpot", file: "hubspot.png" },
  { name: "Stripe", file: "stripe.png" },
  { name: "Notion", file: "notion.png" },
  { name: "Salesforce", file: "salesforce.png" },
  { name: "Linear", file: "linear.png" },
  { name: "Intercom", file: "intercom.png" },
]

export const CHANNELS = [
  "Website",
  "Telegram",
  "WhatsApp",
  "Instagram",
  "Phone call",
]

export const FOOTER = [
  {
    title: "Product",
    links: [
      { href: "#demo", label: "Live demo" },
      { href: "#inbox", label: "Shared inbox" },
      { href: "#workflows", label: "Workflows" },
      { href: "#pricing", label: "Pricing" },
    ],
  },
  {
    title: "Resources",
    links: [
      { href: "/docs", label: "Docs" },
      { href: "/docs/api", label: "API reference" },
      { href: "#faq", label: "FAQ" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: SALES, label: "Contact us" },
      { href: "/privacy", label: "Privacy" },
      { href: "/terms", label: "Terms of service" },
      { href: SIGN_IN, label: "Sign in" },
    ],
  },
]

/** The night at the sample shop, as its inbox shows it in the morning. */
export const NIGHT = [
  {
    name: "Malika R.",
    time: "02:36",
    ask: "Do you deliver on Sundays?",
    answer: "Yes. Couriers work on weekends too.",
  },
  {
    name: "Timur A.",
    time: "01:14",
    ask: "Can I return a jacket after a week?",
    answer: "Yes. You have 14 days if you keep the receipt.",
  },
  {
    name: "Dilnoza K.",
    time: "00:52",
    ask: "Can I pay by card at the door?",
    answer: "Yes, the courier takes cards and cash.",
  },
  {
    name: "Sardor N.",
    time: "23:27",
    ask: "How much is delivery?",
    answer: "Delivery in Tashkent is 25 000 soms and arrives the next day.",
  },
]
