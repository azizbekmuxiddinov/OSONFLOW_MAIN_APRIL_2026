/**
 * What a conversation was about, in the owner's words.
 *
 * The analysis step tags every conversation with one of a fixed set of codes
 * (see packages/backend/convex/system/intelligence.ts). They were turned into
 * labels by splitting on "_", which gave "Demo Or Sales" on one page and
 * "demo or sales" on another; these are the names every page shows instead.
 * Each one has an Uzbek and Russian entry in lib/i18n.
 */
const INTENT_LABELS: Record<string, string> = {
  pricing: "Pricing",
  billing: "Billing and payments",
  technical_issue: "Something not working",
  onboarding: "Getting started",
  product_question: "Services and products",
  demo_or_sales: "Ready to buy or book",
  refund_or_cancellation: "Refunds and cancellations",
  account_access: "Account access",
  complaint: "Complaints",
  other: "Other",
}

export const intentLabel = (intent: string) => {
  const known = INTENT_LABELS[intent]

  if (known) {
    return known
  }

  const text = intent.replaceAll("_", " ").trim()
  return text ? text[0]!.toUpperCase() + text.slice(1) : intent
}
