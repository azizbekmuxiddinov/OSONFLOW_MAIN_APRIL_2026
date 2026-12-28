import {
  CUSTOM_APP_ID,
  endpointOf,
  resolveTool,
  splitToolName,
} from "../catalog"
import type { AssistantTool } from "../constants"
import { fieldsFor, readSetup } from "./setup-fields"

/**
 * What each added tool needs, in words an owner can act on. Computed from the
 * saved tool, so a list never shows a half-typed draft's state.
 */

export type ToolConnections = {
  google_sheets: boolean
  google_calendar: boolean
}

/** What still has to be done before the tool can run, or null when it's ready. */
export const missingSetup = (
  tool: AssistantTool,
  connections: ToolConnections
): string | null => {
  if (tool.isBuiltin) return null

  if (tool.type === "google_sheets") {
    if (!connections.google_sheets) return "Connect Google"
    if (!tool.config?.spreadsheetId?.trim() || !tool.config.range?.trim()) {
      return "Choose a spreadsheet"
    }
    return null
  }

  if (tool.type === "google_calendar") {
    return connections.google_calendar ? null : "Connect Google"
  }

  const { app, job } = resolveTool(tool)

  if (job?.request) {
    const values = readSetup(
      job.request,
      fieldsFor(app, [job]),
      tool.config ?? {}
    )
    const empty = fieldsFor(app, [job]).find((field) => values[field.id] === "")

    if (empty) return empty.secret ? "Add the key" : "Fill in the details"
  }

  return endpointOf(tool) ? null : "Fill in the details"
}

/** The name a person reads. The name the model reads stays with developers. */
export const toolName = (tool: AssistantTool) => {
  const { app, job } = resolveTool(tool)
  const { base, isCopy, index } = splitToolName(tool.name)

  // A custom tool is known by the name its developer gave it.
  const isRenamed =
    !job || (app.id === CUSTOM_APP_ID && job.draft?.().name !== base)
  const words = base.replace(/[_-]+/g, " ").trim()

  return {
    title: isRenamed
      ? words.charAt(0).toUpperCase() + words.slice(1) || "Untitled tool"
      : job.title,
    /** Written by the owner, so the page must not translate it. */
    isOwn: isRenamed,
    suffix: isCopy || index ? `(${index ?? 2})` : null,
  }
}
