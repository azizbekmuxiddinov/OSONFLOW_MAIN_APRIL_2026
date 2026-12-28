"use client"

import { useMutation, useQuery } from "convex/react"
import { api } from "@workspace/backend/_generated/api"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { useEffect, useRef, useState } from "react"

import { ConsolePage } from "@/modules/dashboard/ui/components/console"
import { PageBar } from "@/modules/dashboard/ui/components/report"
import { resolveTool, TOOL_APPS } from "../../catalog"
import { missingSetup } from "../../lib/tool-status"
import { useGoogleAccounts } from "../../lib/use-google"
import { useToolActions } from "../../lib/use-tool-actions"
import { Abilities } from "../components/abilities"
import { AppLibrary } from "../components/app-library"
import { AppPanel, type PanelTarget } from "../components/app-panel"
import { Disclosure } from "../components/tools-primitives"
import "@/modules/dashboard/ui/styles/report.css"
import "../styles/tools.css"

/** What really happens to a key and an answer, said plainly. */
const SAFEGUARDS = [
  "Only the app you connected ever gets its key. Your assistant never sees it.",
  "A tool belongs to your business alone, and works only where you switch it on.",
  "Requests only go to public web addresses, never into a private network.",
  "Your assistant reads just the start of a long answer, so nothing floods the chat.",
]

const TITLE = "Tools"
const LEDE =
  "Connect the apps you already use. Your assistant can then look things up and get things done while it talks to customers."

/** Laid out like the loaded page, so nothing moves when the tools arrive. */
export const ToolsSkeleton = () => (
  <ConsolePage>
    <div aria-busy="true" className="report tools flex flex-col" role="status">
      <span className="sr-only">Loading your tools</span>
      <PageBar hint={LEDE} title={TITLE} />
      <div className="report-panel px-5 pt-5 pb-2 sm:px-7 sm:pt-6 sm:pb-3">
        <Skeleton className="h-4 w-52 rounded-full" />
        <div className="tools-abilities mt-3">
          {["w-40", "w-32", "w-44", "w-36"].map((width) => (
            <div className="tools-ability" key={width}>
              <Skeleton className="size-10 rounded-[11px]" />
              <div className="flex-1 space-y-2">
                <Skeleton className={`h-3 rounded-full ${width}`} />
                <Skeleton className="h-2.5 w-20 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <Skeleton className="mt-6 h-12 w-full rounded-full" />
    </div>
  </ConsolePage>
)

/** Coming back from Google lands on the app that was being connected. */
const appFromAddress = (): PanelTarget | null => {
  if (typeof window === "undefined") return null

  const appId = new URLSearchParams(window.location.search).get("app")
  const app = TOOL_APPS.find(({ id, soon }) => id === appId && !soon)
  return app ? { kind: "app", appId: app.id } : null
}

export const AssistantToolsView = () => {
  const tools = useQuery(api.private.assistantTools.list)
  const bootstrap = useMutation(
    api.private.assistantTools.bootstrapBuiltinTools
  )
  const accounts = useGoogleAccounts()
  const actions = useToolActions(tools ?? [])
  const [target, setTarget] = useState(appFromAddress)
  const hasBootstrapped = useRef(false)

  useEffect(() => {
    if (hasBootstrapped.current) return

    hasBootstrapped.current = true
    void bootstrap().catch(() => {
      hasBootstrapped.current = false
    })
  }, [bootstrap])

  // Read once, so a reload doesn't open the panel again.
  useEffect(() => {
    const url = new URL(window.location.href)
    if (!url.searchParams.has("app")) return

    url.searchParams.delete("app")
    window.history.replaceState(window.history.state, "", url)
  }, [])

  if (!tools) return <ToolsSkeleton />

  const connections = {
    // Until Google answers, an existing tool gets the benefit of the doubt.
    google_sheets: accounts.sheets.isLoading || accounts.sheets.isConnected,
    google_calendar:
      accounts.calendar.isLoading || accounts.calendar.isConnected,
  }

  const connected = new Set(
    tools
      .filter((tool) => !tool.isBuiltin && !missingSetup(tool, connections))
      .map((tool) => resolveTool(tool).app.id)
  )

  return (
    <ConsolePage>
      <div className="report tools flex flex-col">
        <PageBar hint={LEDE} title={TITLE} />

        <Abilities
          actions={actions}
          connections={connections}
          onOpen={(toolId) => setTarget({ kind: "tool", toolId })}
          tools={tools}
        />

        <AppLibrary
          connected={connected}
          onOpen={(appId) => setTarget({ kind: "app", appId })}
        />

        <Disclosure className="mt-6" summary="How your data stays safe">
          <ul className="tools-safe">
            {SAFEGUARDS.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Disclosure>
      </div>

      <AppPanel
        accounts={accounts}
        actions={actions}
        connections={connections}
        onTarget={setTarget}
        target={target}
        tools={tools}
      />
    </ConsolePage>
  )
}
