import { ask, httpJob } from "./helpers"
import type { ToolJob } from "./types"

/** Anything with a web address, for whoever looks after the business's systems. */
export const developerJobs: ToolJob[] = [
  httpJob({
    id: "rest_lookup",
    app: "custom",
    title: "Look something up",
    say: "What's my bonus balance?",
    effect: "read",
    method: "GET",
    name: "lookup_record",
    description:
      "Look up a record in the internal service by the identifier the customer gives.",
    asks: [ask("id", "ID", "Identifier to look the record up by.")],
  }),
  httpJob({
    id: "rest_action",
    app: "custom",
    title: "Save or change something",
    say: "Please change my delivery address.",
    effect: "send",
    body: { title: "{{title}}", details: "{{details}}" },
    name: "create_record",
    description:
      "Create a record in the internal service from the details collected in the conversation.",
    asks: [
      ask("title", "Title", "Short title for the record."),
      ask(
        "details",
        "Details",
        "Everything worth recording about the request."
      ),
    ],
  }),
  httpJob({
    id: "graphql_query",
    app: "graphql",
    title: "Run a query",
    say: "What's my bonus balance?",
    effect: "read",
    body: {
      query: "query($id:ID!){ record(id:$id){ id status updatedAt } }",
      variables: { id: "{{id}}" },
    },
    name: "query_graphql",
    description: "Run the stored GraphQL operation with the given variables.",
    asks: [ask("id", "ID", "Identifier to pass as the query variable.")],
  }),
  httpJob({
    id: "custom_webhook",
    app: "webhook",
    title: "Send the details on",
    say: "I'd like to order a cake for Saturday.",
    effect: "send",
    transport: "custom_webhook",
    url: "[[link]]",
    name: "call_custom_endpoint",
    description:
      "Send the collected details to the team's endpoint for processing.",
    asks: [
      ask(
        "summary",
        "What the customer wants",
        "What the assistant is sending over."
      ),
      ask(
        "reference",
        "Order or ticket number",
        "Any identifier the endpoint needs.",
        { optional: true }
      ),
    ],
  }),
  httpJob({
    id: "supabase_rpc_lookup",
    app: "supabase",
    title: "Look a customer up",
    say: "Is my account active?",
    effect: "read",
    hosts: ["supabase.co/rest/v1/rpc"],
    url: "https://[[project]].supabase.co/rest/v1/rpc/[[function]]",
    headers: { apikey: "[[token]]", Authorization: "Bearer [[token]]" },
    body: { email: "{{email}}" },
    name: "lookup_customer_record",
    description:
      "Call the database function that returns a customer's record from their email address.",
    asks: [ask("email", "Email", "Email address to look the customer up by.")],
  }),
  httpJob({
    id: "supabase_insert_row",
    app: "supabase",
    title: "Save a row",
    say: "Please let me know when it's back in stock.",
    note: "Your table needs columns named email and note.",
    effect: "send",
    hosts: ["supabase.co/rest"],
    url: "https://[[project]].supabase.co/rest/v1/[[table]]",
    headers: {
      apikey: "[[token]]",
      Authorization: "Bearer [[token]]",
      Prefer: "return=representation",
    },
    body: { email: "{{email}}", note: "{{note}}" },
    name: "insert_supabase_row",
    description:
      "Insert a row into the table recording what the customer asked for.",
    asks: [
      ask("email", "Email", "Email address of the customer."),
      ask("note", "Note", "What to record against them."),
    ],
  }),
  httpJob({
    id: "elastic_search_query",
    app: "elastic",
    title: "Search your index",
    say: "Do you have a blue one in size M?",
    note: "It searches the fields named title and description.",
    effect: "read",
    hosts: ["elastic-cloud.com", "found.io"],
    url: "[[address]]",
    headers: { Authorization: "ApiKey [[token]]" },
    body: {
      size: 3,
      query: {
        multi_match: { query: "{{query}}", fields: ["title", "description"] },
      },
    },
    name: "search_index",
    description:
      "Search the product index for entries matching the customer's question.",
    asks: [
      ask("query", "What to look for", "What the customer is looking for."),
    ],
  }),
  httpJob({
    id: "github_dispatch",
    app: "github",
    title: "Start a workflow",
    say: "The export button does nothing.",
    note: "Your workflow must listen for the event “assistant-request”.",
    effect: "send",
    hosts: ["api.github.com"],
    url: "https://api.github.com/repos/[[repo.owner]]/[[repo.name]]/dispatches",
    headers: {
      Authorization: "Bearer [[token]]",
      Accept: "application/vnd.github+json",
    },
    body: {
      event_type: "assistant-request",
      client_payload: { summary: "{{summary}}", reference: "{{reference}}" },
    },
    name: "dispatch_github_workflow",
    description:
      "Trigger the engineering workflow that handles this kind of customer report.",
    asks: [
      ask("summary", "What happened", "What the workflow should act on."),
      ask(
        "reference",
        "Order or ticket number",
        "Ticket, order or issue reference.",
        { optional: true }
      ),
    ],
  }),
  httpJob({
    id: "status_page_check",
    app: "statuspage",
    title: "Check for outages",
    say: "Is it down right now?",
    effect: "read",
    hosts: ["/api/v2/summary.json", "/api/v2/status.json"],
    method: "GET",
    url: "[[address]]",
    name: "check_service_status",
    description:
      "Check the public status page for ongoing incidents before answering an outage question.",
    asks: [],
    voice: true,
  }),
]
