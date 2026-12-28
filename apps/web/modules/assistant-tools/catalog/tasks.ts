import { ask, httpJob } from "./helpers"
import type { ToolJob } from "./types"

const TASK_WORDS = {
  title: "Add a task",
  say: "Please call me back tomorrow.",
}

const ISSUE_WORDS = {
  title: "Report a problem",
  say: "The checkout page shows an error.",
}

/** Follow-up work, filed where the team already tracks it. */
export const taskJobs: ToolJob[] = [
  httpJob({
    id: "trello_card",
    app: "trello",
    title: "Add a card",
    say: "Please call me back tomorrow.",
    effect: "send",
    hosts: ["api.trello.com"],
    url: "https://api.trello.com/1/cards?key=[[key]]&token=[[token]]",
    body: {
      idList: "[[list]]",
      name: "{{name}}",
      desc: "{{description}}",
    },
    name: "create_trello_card",
    description: "Add a Trello card to the team's triage list.",
    asks: [
      ask("name", "Title", "Card title."),
      ask("description", "Details", "Context to put on the back of the card."),
    ],
  }),
  httpJob({
    id: "asana_task",
    app: "asana",
    ...TASK_WORDS,
    effect: "send",
    hosts: ["app.asana.com/api"],
    url: "https://app.asana.com/api/1.0/tasks",
    headers: { Authorization: "Bearer [[token]]" },
    body: {
      data: {
        projects: ["[[project]]"],
        name: "{{name}}",
        notes: "{{notes}}",
      },
    },
    name: "create_asana_task",
    description:
      "Create an Asana task for follow-up work the conversation generated.",
    asks: [
      ask("name", "Title", "Task title."),
      ask(
        "notes",
        "Details",
        "Context for whoever picks the task up, including any due date."
      ),
    ],
  }),
  httpJob({
    id: "clickup_task",
    app: "clickup",
    ...TASK_WORDS,
    effect: "send",
    hosts: ["api.clickup.com"],
    url: "https://api.clickup.com/api/v2/list/[[list]]/task",
    headers: { Authorization: "[[token]]" },
    body: {
      name: "{{name}}",
      description: "{{description}}",
      priority: 3,
    },
    name: "create_clickup_task",
    description: "Create a ClickUp task for work raised in the conversation.",
    asks: [
      ask("name", "Title", "Task title."),
      ask("description", "Details", "What needs doing and why."),
    ],
  }),
  httpJob({
    id: "monday_item",
    app: "monday",
    title: "Add an item",
    say: "Please call me back tomorrow.",
    effect: "send",
    hosts: ["api.monday.com"],
    url: "https://api.monday.com/v2",
    headers: { Authorization: "[[token]]", "API-Version": "2024-10" },
    body: {
      query:
        "mutation($name:String!){create_item(board_id:[[board]],item_name:$name){id}}",
      variables: { name: "{{name}}" },
    },
    name: "create_monday_item",
    description: "Create an item on the team's monday.com board.",
    asks: [ask("name", "Title", "Name of the item to create on the board.")],
  }),
  httpJob({
    id: "todoist_task",
    app: "todoist",
    ...TASK_WORDS,
    effect: "send",
    hosts: ["api.todoist.com"],
    url: "https://api.todoist.com/api/v1/tasks",
    headers: { Authorization: "Bearer [[token]]" },
    body: { content: "{{content}}", due_string: "{{due_string}}" },
    name: "create_todoist_task",
    description: "Add a follow-up task to Todoist.",
    asks: [
      ask("content", "Title", "What the task is."),
      ask(
        "due_string",
        "When",
        "When it is due, in plain English, e.g. tomorrow 9am. Use today when no time was given."
      ),
    ],
  }),
  httpJob({
    id: "jira_issue",
    app: "jira",
    ...ISSUE_WORDS,
    effect: "send",
    hosts: ["atlassian.net/rest"],
    url: "https://[[site]].atlassian.net/rest/api/3/issue",
    basic: "[[email]]:[[token]]",
    body: {
      fields: {
        project: { key: "[[project]]" },
        issuetype: { name: "Task" },
        summary: "{{summary}}",
        description: {
          type: "doc",
          version: 1,
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text: "{{description}}" }],
            },
          ],
        },
      },
    },
    name: "create_jira_issue",
    description:
      "File a Jira issue for a bug or request the assistant could not resolve.",
    asks: [
      ask("summary", "Title", "One-line summary of the issue."),
      ask(
        "description",
        "What happened",
        "Full description, including steps and context."
      ),
    ],
  }),
  httpJob({
    id: "linear_issue",
    app: "linear",
    ...ISSUE_WORDS,
    effect: "send",
    hosts: ["api.linear.app"],
    url: "https://api.linear.app/graphql",
    headers: { Authorization: "[[token]]" },
    body: {
      query:
        'mutation($title:String!,$description:String!){issueCreate(input:{teamId:"[[team]]",title:$title,description:$description}){success issue{identifier url}}}',
      variables: { title: "{{title}}", description: "{{description}}" },
    },
    name: "create_linear_issue",
    description:
      "Create a Linear issue describing a bug or feature request from the conversation.",
    asks: [
      ask("title", "Title", "Short title for the issue."),
      ask(
        "description",
        "What happened",
        "What happened, in the customer's words plus context."
      ),
    ],
  }),
]
