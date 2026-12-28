"use client"

import Link from "next/link"
import type { ComponentProps, ReactNode } from "react"

import {
  DEFAULT_WIDGET_SCRIPT_URL,
  INTEGRATION_SNIPPET_BUILDERS,
} from "@/modules/integrations/constants"
import { appPath } from "@/lib/urls"
import "../api-docs/api-docs.css"
import { PageShell } from "../page-shell"
import { DocsHeroTabs } from "./docs-tabs"
import { Guide } from "./guide"
import {
  Code,
  CodePanel,
  Section,
  Table,
  useActiveAnchor,
} from "./docs-primitives"

// The product guide: how a business sets Osonflow up and runs it day to day.
// Each topic is a sentence and a Guide: a clip of the real page with its steps.
// Names follow the dashboard's own menu (dashboard/ui/components/shell/
// navigation.ts), so a reader who switches between the two is never lost.

type DocsNavGroup = {
  title: string
  items: { id: string; label: string }[]
}

const DOCS_NAV: DocsNavGroup[] = [
  {
    title: "Get started",
    items: [
      { id: "quickstart", label: "Quickstart" },
      { id: "how-it-works", label: "How it works" },
    ],
  },
  {
    title: "Teach your assistant",
    items: [
      { id: "ai-setup", label: "Set up with AI" },
      { id: "knowledge", label: "Knowledge" },
      { id: "answers", label: "Answers" },
    ],
  },
  {
    title: "Go live",
    items: [
      { id: "website-chat", label: "Website chat" },
      { id: "widget", label: "Widget" },
      { id: "channels", label: "Telegram and other messengers" },
      { id: "voice", label: "Voice" },
    ],
  },
  {
    title: "Every day",
    items: [
      { id: "inbox", label: "Inbox" },
      { id: "voice-calls", label: "Voice calls" },
      { id: "follow-ups", label: "Follow-ups" },
      { id: "telegram-alerts", label: "Telegram alerts" },
      { id: "analytics", label: "Analytics" },
    ],
  },
  {
    title: "Sell and book",
    items: [
      { id: "products", label: "Products" },
      { id: "orders", label: "Orders" },
      { id: "promo-codes", label: "Promo codes" },
      { id: "services", label: "Services and hours" },
      { id: "bookings", label: "Bookings" },
    ],
  },
  {
    title: "Know your customers",
    items: [
      { id: "customers", label: "Customers" },
      { id: "leads", label: "Leads" },
      { id: "customer-memory", label: "Customer memory" },
    ],
  },
  {
    title: "Automate",
    items: [
      { id: "tools", label: "Tools" },
      { id: "workflows", label: "Workflows" },
      { id: "event-webhooks", label: "Event webhooks" },
    ],
  },
  {
    title: "Account",
    items: [
      { id: "ai-keys", label: "Your AI keys" },
      { id: "billing", label: "Plans & billing" },
      { id: "data-transfer", label: "Data transfer" },
    ],
  },
]

const EMBED_SNIPPET = INTEGRATION_SNIPPET_BUILDERS.html5({
  organizationId: "YOUR_ORGANIZATION_ID",
  scriptUrl: DEFAULT_WIDGET_SCRIPT_URL,
  position: "bottom-right",
})

/** A topic of the guide, ending in a way to the page it is about. */
const Topic = ({
  id,
  group,
  title,
  lead,
  guide,
  open,
  children,
}: {
  id: string
  group: string
  title: string
  lead: string
  guide?: ComponentProps<typeof Guide>["name"]
  open?: string
  children?: ReactNode
}) => (
  <Section eyebrow={group} id={id} title={title}>
    <p>{lead}</p>
    {open ? (
      <p>
        <a className="api-docs__link" href={appPath(open)}>
          Open this page
        </a>
      </p>
    ) : null}
    {guide ? <Guide name={guide} /> : null}
    {children}
  </Section>
)

const NavContents = ({ active }: { active: string }) => (
  <>
    {DOCS_NAV.map((group) => (
      <div className="api-docs__nav-group" key={group.title}>
        <p className="api-docs__nav-title" data-i18n-context="docs">
          {group.title}
        </p>
        <ul className="api-docs__nav-list">
          {group.items.map((item) => (
            <li key={item.id}>
              <a aria-current={active === item.id} href={`#${item.id}`}>
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    ))}
  </>
)

export const ProductDocs = () => {
  const active = useActiveAnchor("quickstart")

  return (
    <PageShell wide>
      <div className="api-docs">
        <section className="section api-docs-hero">
          <div className="container">
            <DocsHeroTabs />
            <span className="eyebrow">Documentation</span>
            <h1 className="api-docs-hero__title">Osonflow docs</h1>
            <p className="api-docs-hero__lead">
              Watch how each part works, then do it yourself. Every topic has a
              short clip of the real product and its steps.
            </p>
            <div className="api-docs-hero__actions">
              <a className="btn btn--primary" href={appPath("/sign-up")}>
                Start free
              </a>
              <a className="btn btn--ghost" href="#quickstart">
                Quickstart
              </a>
            </div>
            <dl className="api-docs-hero__facts">
              <div className="api-docs-hero__fact">
                <dt>Channels</dt>
                <dd>Website chat, Telegram, Instagram, WhatsApp</dd>
              </div>
              <div className="api-docs-hero__fact">
                <dt>Knowledge files</dt>
                <dd>PDF, CSV, TXT, DOCX and web pages</dd>
              </div>
              <div className="api-docs-hero__fact">
                <dt>Building on Osonflow?</dt>
                <dd>
                  <Link className="api-docs__link" href="/docs/api">
                    Read the API reference
                  </Link>
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="section api-docs-body">
          <div className="api-docs__grid container">
            <nav aria-label="Documentation" className="api-docs__nav">
              <NavContents active={active} />
            </nav>

            <div className="api-docs__content">
              <details
                className="api-docs__nav-mobile"
                onClick={(event) => {
                  // Choosing a section closes the list over it.
                  if ((event.target as Element).closest("a"))
                    event.currentTarget.open = false
                }}
              >
                <summary>On this page</summary>
                <div>
                  <NavContents active={active} />
                </div>
              </details>

              <Section eyebrow="Get started" id="quickstart" title="Quickstart">
                <p>
                  After you sign up, the dashboard walks you through these
                  steps. Each one opens its clip.
                </p>
                <ol className="docs-start">
                  {[
                    { id: "ai-setup", text: "Tell it about your business" },
                    { id: "knowledge", text: "Add your prices and rules" },
                    { id: "widget", text: "Make it look like you" },
                    { id: "website-chat", text: "Put it on your website" },
                    { id: "inbox", text: "Answer your first customer" },
                  ].map(({ id, text }, index) => (
                    <li key={id}>
                      <a href={`#${id}`}>
                        <span aria-hidden="true">{index + 1}</span>
                        <strong>{text}</strong>
                      </a>
                    </li>
                  ))}
                </ol>
              </Section>

              <Topic
                group="Get started"
                guide="answers"
                id="how-it-works"
                lead="Osonflow answers your customers from the pages and documents you give it, and from nothing else. When it can't answer, or a customer asks for a person, the chat goes to your team."
                title="How it works"
              />

              <Topic
                group="Teach your assistant"
                guide="aisetup"
                id="ai-setup"
                lead="The fastest way to begin. It reads your website, then writes your knowledge, your instructions and your chat window."
                open="/ai-setup"
                title="Set up with AI"
              />

              <Topic
                group="Teach your assistant"
                guide="knowledge"
                id="knowledge"
                lead="Everything the assistant is allowed to answer from. If a price or a rule is not here, it will not make one up."
                open="/files"
                title="Knowledge"
              >
                <Table
                  head={["What you add", "What it is good for"]}
                  rows={[
                    ["Web pages", "Your site, help pages and product pages."],
                    [
                      <>
                        <Code>PDF</Code> · <Code>DOCX</Code>
                      </>,
                      "Rules, contracts and manuals you already have.",
                    ],
                    [
                      <Code key="csv">CSV</Code>,
                      "Price lists, opening hours and other tables.",
                    ],
                    [
                      <Code key="txt">TXT</Code>,
                      "Short notes it should know word for word.",
                    ],
                  ]}
                />
              </Topic>

              <Topic
                group="Teach your assistant"
                guide="teach"
                id="answers"
                lead="Your team's best replies, and the questions the assistant could not answer. Approve one and it answers that on its own from then on."
                open="/teach"
                title="Answers"
              />

              <Topic
                group="Go live"
                guide="install"
                id="website-chat"
                lead="Add one piece of code to your site once. Later changes to the widget show up by themselves."
                open="/integrations"
                title="Website chat"
              >
                <CodePanel code={EMBED_SNIPPET} title="HTML" />
                <p>
                  Someone else looks after your website? Send them this code and
                  your organization ID.
                </p>
              </Topic>

              <Topic
                group="Go live"
                guide="widget"
                id="widget"
                lead="How the chat on your website looks, talks and behaves. You work on a draft, so nothing changes for customers until you publish."
                open="/customization"
                title="Widget"
              />

              <Topic
                group="Go live"
                guide="telegram"
                id="channels"
                lead="The same assistant answers in your messengers, and every chat lands in the same inbox."
                open="/integrations"
                title="Telegram and other messengers"
              >
                <Table
                  head={["Messenger", "What you need"]}
                  rows={[
                    ["Telegram", "The token BotFather gives you."],
                    [
                      "Instagram",
                      "An Instagram professional account. You sign in once.",
                    ],
                    [
                      "WhatsApp",
                      "A WhatsApp Business number, with its phone number ID and access token from Meta.",
                    ],
                  ]}
                />
              </Topic>

              <Topic
                group="Go live"
                guide="voiceon"
                id="voice"
                lead="Customers speak and the assistant answers out loud. Voice takes the place of typed chat in that widget, and it needs your own OpenAI or Gemini key."
                open="/customization"
                title="Voice"
              />

              <Topic
                group="Every day"
                guide="inbox"
                id="inbox"
                lead="Every chat from every channel. Read along while the assistant answers, and step in whenever you want."
                open="/conversations"
                title="Inbox"
              >
                <Table
                  head={["Where a chat is", "What it means"]}
                  rows={[
                    [
                      <span data-i18n-context="docs" key="open">
                        Open
                      </span>,
                      "The assistant is answering. You can read along.",
                    ],
                    [
                      "Waiting for you",
                      "Your team has it, and the assistant stays quiet.",
                    ],
                    ["Resolved", "Finished and closed."],
                  ]}
                />
              </Topic>

              <Topic
                group="Every day"
                guide="calls"
                id="voice-calls"
                lead="Every call is written down, so you can read what a customer said and what they were told."
                open="/ai-conversations"
                title="Voice calls"
              />

              <Topic
                group="Every day"
                guide="followups"
                id="follow-ups"
                lead="Write to customers who went quiet, or to everyone at once. Instagram and WhatsApp only allow this within 24 hours of a customer's last message."
                open="/follow-ups"
                title="Follow-ups"
              />

              <Topic
                group="Every day"
                guide="alerts"
                id="telegram-alerts"
                lead="Your phone tells you when a customer needs a person, and you can answer without opening the dashboard."
                open="/team-alerts"
                title="Telegram alerts"
              />

              <Topic
                group="Every day"
                guide="reports"
                id="analytics"
                lead="What the assistant finished alone, what went to your team, and how customers felt about it."
                open="/analytics"
                title="Analytics"
              />

              <Topic
                group="Sell and book"
                guide="products"
                id="products"
                lead="What you sell, at your prices. The assistant offers these in the chat and takes the order."
                open="/products"
                title="Products"
              />

              <Topic
                group="Sell and book"
                guide="orders"
                id="orders"
                lead="What the assistant sold in the chat. Customers pay in cash when it arrives."
                open="/orders"
                title="Orders"
              />

              <Topic
                group="Sell and book"
                guide="promo"
                id="promo-codes"
                lead="A customer types the code in the chat and pays less. The discount comes off the products, never off delivery."
                open="/promo-codes"
                title="Promo codes"
              />

              <Topic
                group="Sell and book"
                guide="services"
                id="services"
                lead="What customers can book, and when you are open. The assistant never offers any other time."
                open="/booking-setup"
                title="Services and hours"
              />

              <Topic
                group="Sell and book"
                guide="bookings"
                id="bookings"
                lead="Who is coming and when. The assistant books free times in the chat, and you can add your own."
                open="/bookings"
                title="Bookings"
              />

              <Topic
                group="Know your customers"
                guide="customers"
                id="customers"
                lead="Everyone who wrote to you or bought from you, with their orders and chats in one place."
                open="/customers"
                title="Customers"
              />

              <Topic
                group="Know your customers"
                guide="leads"
                id="leads"
                lead="People who left a name, a phone number or an email, and how to reach each of them."
                open="/leads"
                title="Leads"
              />

              <Topic
                group="Know your customers"
                guide="memory"
                id="customer-memory"
                lead="When someone comes back, the assistant already knows them, so they don't have to explain everything again."
                open="/customer-memory"
                title="Customer memory"
              />

              <Topic
                group="Automate"
                guide="tools"
                id="tools"
                lead="Things the assistant can do besides talking: look something up, add a row to a sheet, put a meeting in your calendar."
                open="/assistant-tools"
                title="Tools"
              />

              <Topic
                group="Automate"
                guide="workflow"
                id="workflows"
                lead="For questions that must go the same way every time, like a refund. You draw the steps and the chat follows them."
                open="/workflows"
                title="Workflows"
              />

              <Topic
                group="Automate"
                id="event-webhooks"
                lead="Send a notice to Discord, Telegram, WhatsApp or your own system when a chat starts, a message arrives or your team is needed. Add one under Integrations."
                open="/integrations"
                title="Event webhooks"
              >
                <p>
                  <Link className="api-docs__link" href="/docs/api#webhooks">
                    Signed webhooks for developers
                  </Link>
                </p>
              </Topic>

              <Topic
                group="Account"
                id="ai-keys"
                lead="Chat works without a key of your own. Add your OpenAI or Google key under Integrations if you want AI use billed to your company, or if you want voice."
                open="/integrations"
                title="Your AI keys"
              />

              <Topic
                group="Account"
                id="billing"
                lead="Your plan, what you have used and your invoices."
                open="/billing"
                title="Plans & billing"
              >
                <p>
                  <Link className="api-docs__link" href="/#pricing">
                    See the prices
                  </Link>
                </p>
              </Topic>

              <Topic
                group="Account"
                guide="transfer"
                id="data-transfer"
                lead="Move your whole setup to another organization, for example from a test one to the real one."
                open="/org-transfer"
                title="Data transfer"
              />
            </div>
          </div>
        </section>
      </div>
    </PageShell>
  )
}
