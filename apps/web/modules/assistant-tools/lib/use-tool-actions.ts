import { useAction, useMutation } from "convex/react"
import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import { toast } from "sonner"

import { getConvexErrorMessage } from "@/lib/convex-error"
import type { ToolDraft } from "../catalog"
import type { AssistantTool, IntegrationToolType } from "../constants"

export type ToolPatch = Partial<
  Pick<
    AssistantTool,
    | "name"
    | "description"
    | "isEnabled"
    | "enabledForChat"
    | "enabledForVoice"
    | "parameters"
    | "config"
  >
>

/** Everything the page can do to a tool. Failures are reported here, once. */
export const useToolActions = (tools: AssistantTool[]) => {
  const createTool = useMutation(api.private.assistantTools.create)
  const removeTool = useMutation(api.private.assistantTools.remove)
  const testTool = useAction(api.private.assistantTools.testExecute)
  // A switch has to move under the finger, not a round trip later.
  const updateTool = useMutation(
    api.private.assistantTools.update
  ).withOptimisticUpdate((store, { toolId, ...patch }) => {
    const current = store.getQuery(api.private.assistantTools.list, {})
    if (!current) return

    store.setQuery(
      api.private.assistantTools.list,
      {},
      current.map((tool) =>
        tool._id === toolId ? { ...tool, ...patch } : tool
      )
    )
  })

  const uniqueName = (base: string, taken: string[] = []) => {
    const names = new Set([...tools.map((tool) => tool.name), ...taken])
    if (!names.has(base)) return base

    let index = 2
    while (names.has(`${base}_${index}`)) index += 1
    return `${base}_${index}`
  }

  return {
    /** Adds several at once, and says which ones made it. */
    add: async (drafts: Array<ToolDraft & { isEnabled?: boolean }>) => {
      const added: Id<"assistantTools">[] = []
      const names: string[] = []

      try {
        for (const draft of drafts) {
          const name = uniqueName(draft.name, names)
          names.push(name)
          added.push(
            await createTool({
              ...draft,
              name,
              isEnabled: draft.isEnabled ?? true,
              enabledForChat: true,
            })
          )
        }
      } catch (error) {
        toast.error(getConvexErrorMessage(error, "This couldn't be added."))
      }

      return added
    },

    update: async (tool: AssistantTool, patch: ToolPatch) => {
      try {
        await updateTool({ toolId: tool._id, ...patch })
        return true
      } catch (error) {
        toast.error(getConvexErrorMessage(error, "This couldn't be saved."))
        return false
      }
    },

    duplicate: async (tool: AssistantTool) => {
      try {
        return await createTool({
          type: tool.type as IntegrationToolType,
          name: uniqueName(`${tool.name}_copy`),
          description: tool.description,
          enabledForChat: tool.enabledForChat,
          enabledForVoice: tool.enabledForVoice,
          // A copy starts off, so a half-edited one never answers a customer.
          isEnabled: false,
          parameters: tool.parameters,
          config: tool.config ?? {},
        })
      } catch (error) {
        toast.error(getConvexErrorMessage(error, "This couldn't be copied."))
        return null
      }
    },

    remove: async (tool: AssistantTool) => {
      try {
        await removeTool({ toolId: tool._id })
        return true
      } catch (error) {
        toast.error(getConvexErrorMessage(error, "This couldn't be removed."))
        return false
      }
    },

    test: (tool: AssistantTool, args: Record<string, unknown>) =>
      testTool({ toolId: tool._id, args }),
  }
}

export type ToolActions = ReturnType<typeof useToolActions>
