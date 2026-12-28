import { ask, httpJob } from "./helpers"
import type { ToolJob } from "./types"

const SAY = "I'd like to order a cake for Saturday."

const SUMMARY = ask(
  "summary",
  "What the customer wants",
  "What the assistant is handing off."
)
const EMAIL = ask(
  "email",
  "Customer's email",
  "Customer email address, when it is known.",
  { optional: true }
)
const REFERENCE = ask(
  "reference",
  "Order or ticket number",
  "Order id, ticket id or other reference.",
  { optional: true }
)

/** Handing the request to a service that finishes the job. */
export const automationJobs: ToolJob[] = [
  httpJob({
    id: "zapier_trigger",
    app: "zapier",
    title: "Start a Zap",
    say: SAY,
    effect: "send",
    hosts: ["hooks.zapier.com"],
    transport: "custom_webhook",
    url: "[[link]]",
    name: "trigger_zap",
    description:
      "Send the collected details to Zapier so the rest of the workflow can run.",
    asks: [SUMMARY, EMAIL, REFERENCE],
    voice: true,
  }),
  httpJob({
    id: "make_trigger",
    app: "make",
    title: "Start a scenario",
    say: SAY,
    effect: "send",
    hosts: [".make.com", "hook.integromat.com"],
    transport: "custom_webhook",
    url: "[[link]]",
    name: "trigger_make_scenario",
    description: "Start the Make scenario that handles this kind of request.",
    asks: [SUMMARY, EMAIL],
  }),
  httpJob({
    id: "n8n_workflow",
    app: "n8n",
    title: "Start a workflow",
    say: SAY,
    note: "Leave the Webhook step's authentication on “None”.",
    effect: "send",
    hosts: ["n8n"],
    transport: "custom_webhook",
    url: "[[link]]",
    name: "run_n8n_workflow",
    description: "Run the n8n workflow that handles this request.",
    asks: [SUMMARY, REFERENCE],
  }),
  httpJob({
    id: "pipedream_workflow",
    app: "pipedream",
    title: "Start a workflow",
    say: SAY,
    effect: "send",
    hosts: ["m.pipedream.net"],
    transport: "custom_webhook",
    url: "[[link]]",
    name: "run_pipedream_workflow",
    description: "Trigger the Pipedream workflow for this request.",
    asks: [
      SUMMARY,
      ask(
        "payload",
        "Extra details",
        "Any extra JSON-encoded context the workflow expects.",
        { optional: true }
      ),
    ],
  }),
  httpJob({
    id: "power_automate_flow",
    app: "power_automate",
    title: "Start a flow",
    say: SAY,
    effect: "send",
    hosts: ["logic.azure.com"],
    transport: "custom_webhook",
    url: "[[link]]",
    name: "run_power_automate_flow",
    description: "Start the Power Automate flow that handles this request.",
    asks: [SUMMARY, EMAIL],
  }),
  httpJob({
    id: "retool_workflow",
    app: "retool",
    title: "Start a workflow",
    say: SAY,
    effect: "send",
    hosts: ["api.retool.com", "retool.com/v1/workflows"],
    url: "[[link]]",
    headers: { "X-Workflow-Api-Key": "[[token]]" },
    body: { summary: "{{summary}}", reference: "{{reference}}" },
    name: "run_retool_workflow",
    description: "Start the internal Retool workflow for this request.",
    asks: [SUMMARY, REFERENCE],
  }),
]
