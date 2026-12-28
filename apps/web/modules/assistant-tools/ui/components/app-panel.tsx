"use client"

import type { Id } from "@workspace/backend/_generated/dataModel"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog"
import { Button } from "@workspace/ui/components/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { Switch } from "@workspace/ui/components/switch"
import { ArrowLeftIcon } from "lucide-react"
import { useState } from "react"

import { appById, CUSTOM_APP_ID, resolveTool } from "../../catalog"
import type { AssistantTool } from "../../constants"
import { toolName, type ToolConnections } from "../../lib/tool-status"
import type { GoogleAccounts } from "../../lib/use-google"
import type { ToolActions } from "../../lib/use-tool-actions"
import { AppLogo } from "./app-logo"
import { ConnectApp } from "./connect-app"
import { ToolSettings } from "./tool-settings"

export type PanelTarget =
  | { kind: "app"; appId: string }
  | { kind: "tool"; toolId: Id<"assistantTools">; from?: string }

/**
 * The side panel for one app or one ability. It asks before anything typed is
 * lost, whichever way the owner leaves.
 */
export const AppPanel = ({
  target,
  tools,
  accounts,
  connections,
  actions,
  onTarget,
}: {
  target: PanelTarget | null
  tools: AssistantTool[]
  accounts: GoogleAccounts
  connections: ToolConnections
  actions: ToolActions
  onTarget: (target: PanelTarget | null) => void
}) => {
  const [isDirty, setIsDirty] = useState(false)
  const [leaveTo, setLeaveTo] = useState<{ target: PanelTarget | null } | null>(
    null
  )

  // The panel keeps its content while it slides away.
  const [shown, setShown] = useState(target)
  if (target && target !== shown) setShown(target)

  const go = (next: PanelTarget | null) => {
    if (isDirty) {
      setLeaveTo({ target: next })
      return
    }

    onTarget(next)
  }

  const tool =
    shown?.kind === "tool"
      ? tools.find((entry) => entry._id === shown.toolId)
      : undefined
  const app = tool
    ? resolveTool(tool).app
    : shown?.kind === "app"
      ? appById(shown.appId)
      : null
  const name = tool ? toolName(tool) : null
  const backTo = shown?.kind === "tool" ? shown.from : undefined
  const isNameFixed = app?.id !== CUSTOM_APP_ID

  return (
    <>
      <Sheet onOpenChange={(open) => !open && go(null)} open={target !== null}>
        <SheetContent className="report tools tools-panel">
          {app ? (
            <>
              <SheetHeader className="tools-panel-header">
                {backTo ? (
                  <Button
                    aria-label="Back"
                    className="-ml-2"
                    onClick={() => go({ kind: "app", appId: backTo })}
                    size="icon-sm"
                    type="button"
                    variant="ghost"
                  >
                    <ArrowLeftIcon />
                  </Button>
                ) : null}
                <AppLogo app={app} size="lg" />
                <div className="min-w-0 flex-1">
                  {name ? (
                    <>
                      <SheetTitle className="tools-panel-title">
                        <span translate={name.isOwn ? "no" : undefined}>
                          {name.title}
                        </span>
                        {name.suffix ? (
                          <span translate="no"> {name.suffix}</span>
                        ) : null}
                      </SheetTitle>
                      <SheetDescription
                        translate={isNameFixed ? "no" : undefined}
                      >
                        {app.name}
                      </SheetDescription>
                    </>
                  ) : (
                    <>
                      <SheetTitle
                        className="tools-panel-title"
                        translate={isNameFixed ? "no" : undefined}
                      >
                        {app.name}
                      </SheetTitle>
                      <SheetDescription>{app.line}</SheetDescription>
                    </>
                  )}
                </div>
                {tool ? (
                  <Switch
                    aria-label="On"
                    checked={tool.isEnabled}
                    onCheckedChange={(isEnabled) =>
                      void actions.update(tool, { isEnabled })
                    }
                  />
                ) : null}
              </SheetHeader>

              {tool ? (
                <ToolSettings
                  accounts={accounts}
                  actions={actions}
                  connections={connections}
                  key={tool._id}
                  onClose={() => onTarget(null)}
                  onDirtyChange={setIsDirty}
                  onOpenTool={(toolId) => go({ kind: "tool", toolId })}
                  tool={tool}
                />
              ) : shown?.kind === "app" ? (
                <ConnectApp
                  accounts={accounts}
                  actions={actions}
                  app={app}
                  connections={connections}
                  key={app.id}
                  onClose={() => onTarget(null)}
                  onDirtyChange={setIsDirty}
                  onOpenTool={(toolId) =>
                    go({ kind: "tool", toolId, from: app.id })
                  }
                  tools={tools.filter(
                    (entry) =>
                      !entry.isBuiltin && resolveTool(entry).app.id === app.id
                  )}
                />
              ) : null}
            </>
          ) : (
            <SheetHeader className="tools-panel-header">
              <SheetTitle className="tools-panel-title">Tools</SheetTitle>
              <SheetDescription>This was removed.</SheetDescription>
            </SheetHeader>
          )}
        </SheetContent>
      </Sheet>

      <AlertDialog
        onOpenChange={(open) => !open && setLeaveTo(null)}
        open={leaveTo !== null}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave without saving?</AlertDialogTitle>
            <AlertDialogDescription>
              What you typed here will be lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Stay</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setIsDirty(false)
                onTarget(leaveTo?.target ?? null)
                setLeaveTo(null)
              }}
            >
              Leave
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
