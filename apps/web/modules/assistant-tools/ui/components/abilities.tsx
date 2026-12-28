"use client"

import type { Id } from "@workspace/backend/_generated/dataModel"
import { Switch } from "@workspace/ui/components/switch"

import { resolveTool } from "../../catalog"
import type { AssistantTool } from "../../constants"
import {
  missingSetup,
  toolName,
  type ToolConnections,
} from "../../lib/tool-status"
import type { ToolActions } from "../../lib/use-tool-actions"
import { AppLogo } from "./app-logo"

/** One thing the assistant can do: open it for its settings, or switch it. */
export const AbilityRow = ({
  tool,
  connections,
  actions,
  showApp = true,
  onOpen,
}: {
  tool: AssistantTool
  connections: ToolConnections
  actions: ToolActions
  /** Inside an app's own panel its name and logo are already on screen. */
  showApp?: boolean
  onOpen: () => void
}) => {
  const { app } = resolveTool(tool)
  const { title, isOwn, suffix } = toolName(tool)
  const missing = missingSetup(tool, connections)

  return (
    <div className="tools-ability" data-off={tool.isEnabled ? undefined : ""}>
      {showApp ? <AppLogo app={app} /> : null}
      <button className="tools-ability-open" onClick={onOpen} type="button">
        <span className="tools-ability-title">
          <span translate={isOwn ? "no" : undefined}>{title}</span>
          {suffix ? <span translate="no"> {suffix}</span> : null}
        </span>
        {missing ? (
          <span className="tools-ability-missing">
            <span>{missing}</span>
          </span>
        ) : showApp ? (
          <span
            className="tools-ability-app"
            translate={app.id === "custom" ? undefined : "no"}
          >
            {app.name}
          </span>
        ) : null}
      </button>
      <Switch
        aria-label={title}
        checked={tool.isEnabled}
        onCheckedChange={(isEnabled) =>
          void actions.update(tool, { isEnabled })
        }
      />
    </div>
  )
}

/** Everything the assistant can do today, each with its switch in reach. */
export const Abilities = ({
  tools,
  connections,
  actions,
  onOpen,
}: {
  tools: AssistantTool[]
  connections: ToolConnections
  actions: ToolActions
  onOpen: (id: Id<"assistantTools">) => void
}) => (
  <section className="report-panel px-5 pt-5 pb-2 sm:px-7 sm:pt-6 sm:pb-3">
    <h2 className="report-section-title">What your assistant can do</h2>
    <div className="tools-abilities mt-3">
      {/* What the owner added comes first; the three basics never change. */}
      {[...tools]
        .sort((a, b) => Number(a.isBuiltin) - Number(b.isBuiltin))
        .map((tool) => (
          <AbilityRow
            actions={actions}
            connections={connections}
            key={tool._id}
            onOpen={() => onOpen(tool._id)}
            tool={tool}
          />
        ))}
    </div>
  </section>
)
