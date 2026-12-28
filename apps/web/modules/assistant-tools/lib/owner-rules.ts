import { BUILTIN_ASSISTANT_TOOLS } from "@workspace/backend/lib/assistantTools"

import { resolveTool } from "../catalog"
import type { AssistantTool } from "../constants"

/**
 * A tool's description is an instruction to the model, and the catalog's are
 * tested in English. Owners add their own rules after it, in any language, and
 * only ever see their own words.
 */

const MARKER = "\n\nRules from the business:\n"

export const splitDescription = (description: string) => {
  const at = description.indexOf(MARKER)

  return at === -1
    ? { instruction: description, rules: "" }
    : {
        instruction: description.slice(0, at),
        rules: description.slice(at + MARKER.length),
      }
}

export const joinDescription = (instruction: string, rules: string) =>
  rules.trim() ? `${instruction.trim()}${MARKER}${rules.trim()}` : instruction

/**
 * Whether the instruction is still the one it came with. Once somebody has
 * rewritten it, those are their words, and they are shown in full.
 */
export const hasOwnInstruction = (tool: AssistantTool) => {
  const { instruction } = splitDescription(tool.description)
  const original = tool.isBuiltin
    ? BUILTIN_ASSISTANT_TOOLS.find((entry) => entry.type === tool.type)
        ?.description
    : resolveTool(tool).job?.draft?.().description

  return original?.trim() !== instruction.trim()
}
