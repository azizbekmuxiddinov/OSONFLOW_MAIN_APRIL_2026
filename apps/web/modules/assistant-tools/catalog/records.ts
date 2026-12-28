import { ask, httpJob } from "./helpers"
import type { ToolJob } from "./types"

/** Lists, notes and meetings kept outside Google. */
export const recordJobs: ToolJob[] = [
  httpJob({
    id: "airtable_search_records",
    app: "airtable",
    title: "Look something up",
    say: "Is my application approved?",
    effect: "read",
    hosts: ["api.airtable.com"],
    url: "https://api.airtable.com/v0/[[table.base]]/[[table.table]]/listRecords",
    headers: { Authorization: "Bearer [[token]]" },
    body: {
      filterByFormula: "{[[column]]} = '{{email}}'",
      maxRecords: 3,
    },
    name: "lookup_airtable_record",
    description:
      "Look up a record in the Airtable base by the customer's email address.",
    asks: [ask("email", "Email", "Email address to search the base for.")],
  }),
  httpJob({
    id: "airtable_add_record",
    app: "airtable",
    title: "Add a record",
    say: "Please sign me up for the course.",
    note: "Your table needs columns named Name, Email and Notes.",
    effect: "send",
    hosts: ["api.airtable.com"],
    url: "https://api.airtable.com/v0/[[table.base]]/[[table.table]]",
    headers: { Authorization: "Bearer [[token]]" },
    body: {
      fields: { Name: "{{name}}", Email: "{{email}}", Notes: "{{notes}}" },
      typecast: true,
    },
    name: "add_airtable_record",
    description:
      "Add a record to the Airtable base with the details captured in the conversation.",
    asks: [
      ask("name", "Name", "Name to record."),
      ask("email", "Email", "Email address to record."),
      ask("notes", "Notes", "Any extra context worth keeping on the record.", {
        optional: true,
      }),
    ],
  }),
  httpJob({
    id: "notion_query_database",
    app: "notion",
    title: "Look something up",
    say: "What's your return policy?",
    note: "It searches the column named Name.",
    effect: "read",
    hosts: ["api.notion.com"],
    url: "https://api.notion.com/v1/databases/[[database]]/query",
    headers: {
      Authorization: "Bearer [[token]]",
      "Notion-Version": "2022-06-28",
    },
    body: {
      filter: { property: "Name", title: { contains: "{{query}}" } },
      page_size: 3,
    },
    name: "search_notion_database",
    description:
      "Search the internal Notion database for an entry matching the customer's question.",
    asks: [
      ask(
        "query",
        "What to look for",
        "Words to search the database titles for."
      ),
    ],
  }),
  httpJob({
    id: "notion_page",
    app: "notion",
    title: "Write a note",
    say: "It would be great if you delivered on Sundays.",
    note: "Your database needs columns named Name and Notes.",
    effect: "send",
    hosts: ["api.notion.com"],
    url: "https://api.notion.com/v1/pages",
    headers: {
      Authorization: "Bearer [[token]]",
      "Notion-Version": "2022-06-28",
    },
    body: {
      parent: { database_id: "[[database]]" },
      properties: {
        Name: { title: [{ text: { content: "{{title}}" } }] },
        Notes: { rich_text: [{ text: { content: "{{summary}}" } }] },
      },
    },
    name: "create_notion_entry",
    description:
      "Create an entry in the team's Notion database summarising the conversation.",
    asks: [
      ask("title", "Title", "Short title for the entry."),
      ask(
        "summary",
        "Note",
        "Summary of what the customer reported or asked for."
      ),
    ],
  }),
  httpJob({
    id: "smartsheet_search",
    app: "smartsheet",
    title: "Look something up",
    say: "Is my delivery on today's list?",
    effect: "read",
    hosts: ["api.smartsheet.com"],
    method: "GET",
    url: "https://api.smartsheet.com/2.0/search",
    headers: { Authorization: "Bearer [[token]]" },
    name: "search_smartsheet",
    description: "Search Smartsheet for rows matching the customer's query.",
    asks: [ask("query", "What to look for", "Text to search the sheets for.")],
  }),

  httpJob({
    id: "calcom_booking",
    app: "calcom",
    title: "Book a meeting",
    say: "Tuesday at 3 works for me.",
    effect: "send",
    hosts: ["api.cal.com"],
    url: "https://api.cal.com/v2/bookings",
    headers: {
      Authorization: "Bearer [[token]]",
      "cal-api-version": "2024-08-13",
    },
    body: {
      eventTypeId: "[[#event]]",
      start: "{{start}}",
      attendee: {
        name: "{{name}}",
        email: "{{email}}",
        timeZone: "[[zone]]",
      },
    },
    name: "book_meeting",
    description:
      "Book a meeting slot for the customer at a start time they confirmed.",
    asks: [
      ask(
        "start",
        "Start",
        "Start time in ISO 8601 UTC, e.g. 2026-09-14T15:00:00Z."
      ),
      ask("name", "Name", "Name of the person attending."),
      ask("email", "Email", "Email address to send the invitation to."),
    ],
    voice: true,
  }),
  httpJob({
    id: "calendly_events",
    app: "calendly",
    title: "Find their meeting",
    say: "What time is my meeting?",
    effect: "read",
    hosts: ["api.calendly.com"],
    method: "GET",
    url: "https://api.calendly.com/scheduled_events?user=[[user]]",
    headers: { Authorization: "Bearer [[token]]" },
    name: "lookup_calendly_booking",
    description:
      "Find the customer's upcoming Calendly meeting from their email address.",
    asks: [
      ask(
        "invitee_email",
        "Email",
        "Email address the meeting was booked under."
      ),
    ],
  }),
]
