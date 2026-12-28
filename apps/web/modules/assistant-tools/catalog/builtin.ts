import type { ToolJob } from "./types"

/** What every assistant can do from the start: switched on or off, never added. */
export const builtinJobs: ToolJob[] = [
  {
    id: "builtin_query",
    app: "osonflow",
    title: "Answer from your knowledge base",
    say: "What are your opening hours?",
    effect: "read",
    builtin: "query",
    labels: { query: "What to look for" },
  },
  {
    id: "builtin_handoff",
    app: "osonflow",
    title: "Pass the chat to your team",
    say: "Can I talk to a person?",
    effect: "send",
    builtin: "handoff",
    labels: {},
  },
  {
    id: "builtin_resolve",
    app: "osonflow",
    title: "Close a finished chat",
    say: "That's all, thank you!",
    effect: "send",
    builtin: "resolve",
    labels: {},
  },
]
