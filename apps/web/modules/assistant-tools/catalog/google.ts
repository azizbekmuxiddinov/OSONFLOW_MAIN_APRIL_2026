import {
  GOOGLE_CALENDAR_TEMPLATES,
  GOOGLE_SHEETS_TEMPLATES,
} from "../constants"
import type { ToolJob } from "./types"

type Words = Pick<ToolJob, "title" | "say" | "note">

const SHEETS_WORDS: Record<string, Words> = {
  lookup: {
    title: "Look something up",
    say: "Am I on the list for Saturday?",
  },
  append: {
    title: "Add a row",
    say: "Please sign me up. I'm Dilnoza, +998 90 123 45 67.",
  },
  update: {
    title: "Change a row",
    say: "My number changed. Can you update it?",
  },
  delete: {
    title: "Remove a row",
    say: "Please take me off the list.",
    note: "A removed row can only be brought back from Google Sheets.",
  },
}

const CALENDAR_WORDS: Record<string, Words> = {
  lookup: {
    title: "Check free times",
    say: "Are you free on Thursday after 3?",
  },
  append: {
    title: "Book a visit",
    say: "Book me in for Friday at 11.",
  },
  update: {
    title: "Move a visit",
    say: "Can we move it to Monday?",
  },
  delete: {
    title: "Cancel a visit",
    say: "I can't come tomorrow, please cancel.",
  },
}

export const googleSheetsJobs: ToolJob[] = GOOGLE_SHEETS_TEMPLATES.map(
  (template) => ({
    id: `google_sheets_${template.operation}`,
    app: "google_sheets",
    ...SHEETS_WORDS[template.operation]!,
    effect: template.operation === "lookup" ? "read" : "send",
    // Named after the owner's own columns, so there is nothing to translate.
    labels: {},
    draft: () => ({
      type: "google_sheets",
      name: template.name,
      description: template.toolDescription,
      parameters: template.parameters,
      config: { spreadsheetId: "", ...template.config },
      enabledForVoice: template.operation === "lookup",
    }),
  })
)

const CALENDAR_LABELS: Record<string, string> = {
  query: "Words in the title",
  time_min: "From",
  time_max: "Until",
  summary: "Title",
  start_time: "Start",
  end_time: "End",
  description: "Details",
  location: "Place",
  attendees: "Emails to invite",
  event_id: "Event ID",
}

export const googleCalendarJobs: ToolJob[] = GOOGLE_CALENDAR_TEMPLATES.map(
  (template) => ({
    id: `google_calendar_${template.operation}`,
    app: "google_calendar",
    ...CALENDAR_WORDS[template.operation]!,
    effect: template.operation === "lookup" ? "read" : "send",
    labels: CALENDAR_LABELS,
    draft: () => ({
      type: "google_calendar",
      name: template.name,
      description: template.toolDescription,
      parameters: template.parameters,
      config: { ...template.config },
      enabledForVoice: template.operation === "lookup",
    }),
  })
)
