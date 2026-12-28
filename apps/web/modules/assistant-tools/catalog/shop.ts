import { ask, httpJob } from "./helpers"
import type { ToolJob } from "./types"

/** Orders, payments, customer records and support desks. */
export const shopJobs: ToolJob[] = [
  httpJob({
    id: "shopify_order_lookup",
    app: "shopify",
    title: "Check an order",
    say: "Where is my order #1042?",
    effect: "read",
    hosts: ["myshopify.com/admin"],
    method: "GET",
    url: "https://[[store]].myshopify.com/admin/api/2024-10/orders.json",
    headers: { "X-Shopify-Access-Token": "[[token]]" },
    name: "lookup_shopify_order",
    description:
      "Look up a Shopify order by its order number to report status and tracking.",
    asks: [
      ask(
        "name",
        "Order number",
        "Order number as the customer sees it, e.g. #1001."
      ),
      ask(
        "status",
        "Order status",
        "Order status filter — any, open, closed or cancelled. Use any unless the customer asks otherwise.",
        { optional: true }
      ),
    ],
  }),
  httpJob({
    id: "shopify_customer_lookup",
    app: "shopify",
    title: "Find a customer",
    say: "Which email is my account on?",
    effect: "read",
    hosts: ["myshopify.com/admin"],
    method: "GET",
    url: "https://[[store]].myshopify.com/admin/api/2024-10/customers/search.json",
    headers: { "X-Shopify-Access-Token": "[[token]]" },
    name: "lookup_shopify_customer",
    description:
      "Search Shopify customers, e.g. email:customer@example.com, to confirm the account.",
    asks: [
      ask(
        "query",
        "Who to look for",
        "Search query, e.g. email:customer@example.com."
      ),
    ],
  }),
  httpJob({
    id: "stripe_customer_lookup",
    app: "stripe",
    title: "Find a customer",
    say: "I pay with dilnoza@example.com.",
    effect: "read",
    hosts: ["api.stripe.com"],
    method: "GET",
    url: "https://api.stripe.com/v1/customers",
    headers: { Authorization: "Bearer [[token]]" },
    name: "lookup_stripe_customer",
    description:
      "Look up a Stripe customer by email to confirm their billing status.",
    asks: [
      ask("email", "Email", "Email address on the Stripe customer record."),
    ],
  }),
  httpJob({
    id: "stripe_subscription_lookup",
    app: "stripe",
    title: "Check their plan",
    say: "When does my plan renew?",
    note: "It finds the customer first, so both go together.",
    needs: "stripe_customer_lookup",
    effect: "read",
    hosts: ["api.stripe.com"],
    method: "GET",
    url: "https://api.stripe.com/v1/subscriptions",
    headers: { Authorization: "Bearer [[token]]" },
    name: "lookup_stripe_subscription",
    description:
      "List the Stripe subscriptions for a customer id to confirm plan and renewal date.",
    asks: [
      ask(
        "customer",
        "Customer ID",
        "Stripe customer id, in the form cus_XXXXXXXX."
      ),
    ],
  }),
  httpJob({
    id: "stripe_refund",
    app: "stripe",
    title: "Give a refund",
    say: "I was charged twice. Can I get my money back?",
    note: "This moves real money. It stays off until you write your refund rules and switch it on.",
    startsOff: true,
    effect: "send",
    hosts: ["api.stripe.com"],
    url: "https://api.stripe.com/v1/refunds",
    headers: {
      Authorization: "Bearer [[token]]",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "charge={{charge}}&amount={{amount}}",
    name: "issue_stripe_refund",
    description:
      "Refund a Stripe charge when the customer qualifies under the published refund policy.",
    asks: [
      ask(
        "charge",
        "Payment ID",
        "Stripe charge id to refund, in the form ch_XXXXXXXX."
      ),
      ask(
        "amount",
        "Amount",
        "Amount to refund in the smallest currency unit. Use the full amount unless the customer asks for part of it.",
        { type: "number" }
      ),
    ],
  }),

  httpJob({
    id: "hubspot_contact_lookup",
    app: "hubspot",
    title: "Find a customer",
    say: "It's Dilnoza, dilnoza@example.com.",
    effect: "read",
    hosts: ["api.hubapi.com"],
    url: "https://api.hubapi.com/crm/v3/objects/contacts/search",
    headers: { Authorization: "Bearer [[token]]" },
    body: {
      filterGroups: [
        {
          filters: [
            { propertyName: "email", operator: "EQ", value: "{{email}}" },
          ],
        },
      ],
      properties: ["email", "firstname", "lastname", "lifecyclestage"],
      limit: 1,
    },
    name: "lookup_hubspot_contact",
    description:
      "Look up a customer in HubSpot by their email address to confirm plan, owner and lifecycle stage.",
    asks: [ask("email", "Email", "The customer's email address.")],
  }),
  httpJob({
    id: "hubspot_create_contact",
    app: "hubspot",
    title: "Save a new customer",
    say: "I'd like a quote for our office.",
    effect: "send",
    hosts: ["api.hubapi.com"],
    url: "https://api.hubapi.com/crm/v3/objects/contacts",
    headers: { Authorization: "Bearer [[token]]" },
    body: {
      properties: {
        email: "{{email}}",
        firstname: "{{first_name}}",
        lastname: "{{last_name}}",
        company: "{{company}}",
      },
    },
    name: "create_hubspot_contact",
    description:
      "Create a contact in HubSpot for a new lead captured during the conversation.",
    asks: [
      ask("email", "Email", "The lead's email address."),
      ask("first_name", "First name", "The lead's first name."),
      ask("last_name", "Last name", "The lead's last name.", {
        optional: true,
      }),
      ask("company", "Company", "Company the lead works for.", {
        optional: true,
      }),
    ],
  }),

  httpJob({
    id: "zendesk_ticket",
    app: "zendesk",
    title: "Open a support ticket",
    say: "The app keeps closing when I pay.",
    effect: "send",
    hosts: ["zendesk.com/api"],
    url: "https://[[site]].zendesk.com/api/v2/tickets.json",
    basic: "[[email]]/token:[[token]]",
    body: {
      ticket: {
        subject: "{{subject}}",
        comment: { body: "{{description}}" },
        priority: "{{priority}}",
        requester: { email: "{{requester_email}}" },
      },
    },
    name: "create_zendesk_ticket",
    description:
      "Open a Zendesk support ticket describing the customer's unresolved issue.",
    asks: [
      ask("subject", "Subject", "Short subject line for the ticket."),
      ask(
        "description",
        "What happened",
        "Full description of the issue, including context."
      ),
      ask(
        "requester_email",
        "Customer's email",
        "Email address of the customer raising it."
      ),
      ask(
        "priority",
        "How urgent",
        "One of low, normal, high or urgent. Use normal when unsure."
      ),
    ],
  }),
  httpJob({
    id: "zendesk_ticket_lookup",
    app: "zendesk",
    title: "Check a ticket",
    say: "Any news on my ticket?",
    effect: "read",
    hosts: ["zendesk.com/api"],
    method: "GET",
    url: "https://[[site]].zendesk.com/api/v2/search.json",
    basic: "[[email]]/token:[[token]]",
    name: "lookup_zendesk_tickets",
    description:
      "Search Zendesk for the customer's tickets, e.g. type:ticket requester:customer@example.com.",
    asks: [
      ask(
        "query",
        "What to search for",
        "Zendesk search query, e.g. type:ticket requester:customer@example.com status<solved."
      ),
    ],
  }),
  httpJob({
    id: "intercom_contact_lookup",
    app: "intercom",
    title: "Find a customer",
    say: "It's Dilnoza, dilnoza@example.com.",
    effect: "read",
    hosts: ["api.intercom.io"],
    url: "https://api.intercom.io/contacts/search",
    headers: {
      Authorization: "Bearer [[token]]",
      "Intercom-Version": "2.11",
    },
    body: { query: { field: "email", operator: "=", value: "{{email}}" } },
    name: "lookup_intercom_contact",
    description:
      "Find the customer's Intercom contact record from their email address.",
    asks: [ask("email", "Email", "The customer's email address.")],
  }),
  httpJob({
    id: "freshdesk_ticket",
    app: "freshdesk",
    title: "Open a support ticket",
    say: "The app keeps closing when I pay.",
    effect: "send",
    hosts: ["freshdesk.com/api"],
    url: "https://[[site]].freshdesk.com/api/v2/tickets",
    basic: "[[token]]:X",
    body: {
      subject: "{{subject}}",
      description: "{{description}}",
      email: "{{requester_email}}",
      priority: 1,
      status: 2,
    },
    name: "create_freshdesk_ticket",
    description:
      "Create a Freshdesk ticket for an issue the assistant could not resolve.",
    asks: [
      ask("subject", "Subject", "Short subject line for the ticket."),
      ask("description", "What happened", "Full description of the issue."),
      ask(
        "requester_email",
        "Customer's email",
        "Email address of the customer raising it."
      ),
    ],
  }),
  httpJob({
    id: "pipedrive_person_lookup",
    app: "pipedrive",
    title: "Find a customer",
    say: "Who is my manager at your company?",
    effect: "read",
    hosts: ["api.pipedrive.com"],
    method: "GET",
    url: "https://api.pipedrive.com/v1/persons/search?api_token=[[token]]",
    name: "lookup_pipedrive_person",
    description:
      "Search Pipedrive for a person by name or email to find their deal owner.",
    asks: [
      ask(
        "term",
        "Who to look for",
        "Name, email or phone number to search for."
      ),
    ],
  }),
]
