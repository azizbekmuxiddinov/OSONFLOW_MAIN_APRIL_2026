import type { AssistantTool } from "../constants"
import { CUSTOM_APP_ID, OSONFLOW_APP, TOOL_APPS } from "./apps"
import { automationJobs } from "./automation"
import { builtinJobs } from "./builtin"
import { developerJobs } from "./developer"
import { googleCalendarJobs, googleSheetsJobs } from "./google"
import { messagingJobs } from "./messaging"
import { recordJobs } from "./records"
import { shopJobs } from "./shop"
import { taskJobs } from "./tasks"
import type { ToolApp, ToolJob, ToolPresentation } from "./types"

export { CUSTOM_APP_ID, TOOL_APPS } from "./apps"
export { APP_GROUPS } from "./groups"
export type {
  AppGroupId,
  CatalogIcon,
  RequestTemplate,
  SetupField,
  ToolApp,
  ToolDraft,
  ToolJob,
  ToolPresentation,
} from "./types"

const TOOL_JOBS: ToolJob[] = [
  ...builtinJobs,
  ...googleSheetsJobs,
  ...googleCalendarJobs,
  ...shopJobs,
  ...messagingJobs,
  ...recordJobs,
  ...taskJobs,
  ...automationJobs,
  ...developerJobs,
]

const APPS_BY_ID = new Map(
  [OSONFLOW_APP, ...TOOL_APPS].map((app) => [app.id, app])
)
const JOBS_BY_ID = new Map(TOOL_JOBS.map((job) => [job.id, job]))

export const appById = (id: string): ToolApp =>
  APPS_BY_ID.get(id) ?? APPS_BY_ID.get(CUSTOM_APP_ID)!

/** What can be added from an app today. */
export const jobsOf = (appId: string) =>
  TOOL_JOBS.filter((job) => job.app === appId && !job.retired)

/* ── recognising installed tools ───────────────────────────────────────── */

const JOBS_BY_TOOL_NAME = new Map(
  TOOL_JOBS.flatMap((job) => {
    const name = job.draft?.().name
    return name ? [[name, job] as const] : []
  })
)

/** Copies and second installs carry a `_2` or `_copy` suffix. */
export const splitToolName = (name: string) => {
  const match = /^(.*?)(_copy)?(?:_(\d+))?$/.exec(name)

  return {
    base: match?.[1] ?? name,
    isCopy: Boolean(match?.[2]),
    index: match?.[3],
  }
}

export const endpointOf = (tool: Pick<AssistantTool, "type" | "config">) =>
  (tool.type === "custom_webhook"
    ? tool.config?.webhookUrl
    : tool.config?.url
  )?.trim() ?? ""

/**
 * Works out which app and job an installed tool is, so it can be shown with the
 * app's own logo and words. The address decides the app, because that is where
 * the request really goes; the name only picks between that app's jobs.
 */
export const resolveTool = (
  tool: Pick<AssistantTool, "type" | "config" | "isBuiltin" | "name">
): ToolPresentation => {
  const present = (job: ToolJob | undefined, fallbackApp: string) => ({
    app: appById(job?.app ?? fallbackApp),
    job,
  })

  if (tool.isBuiltin) {
    return present(JOBS_BY_ID.get(`builtin_${tool.type}`), OSONFLOW_APP.id)
  }

  if (tool.type === "google_sheets" || tool.type === "google_calendar") {
    return present(
      JOBS_BY_ID.get(`${tool.type}_${tool.config?.operation ?? "lookup"}`),
      tool.type
    )
  }

  const endpoint = endpointOf(tool).toLowerCase()
  const named = JOBS_BY_TOOL_NAME.get(splitToolName(tool.name).base)
  const isNamedTransport = named?.request?.transport === tool.type
  const matches = (job: ToolJob) =>
    job.hosts?.some((host) => endpoint.includes(host)) ?? false

  if (named && isNamedTransport) {
    // An empty address has nothing to contradict the name, and a self-hosted
    // app can live at any address.
    if (!endpoint || !named.hosts || matches(named)) {
      return present(named, CUSTOM_APP_ID)
    }
  }

  const matched = endpoint
    ? TOOL_JOBS.find(
        (job) => job.request?.transport === tool.type && matches(job)
      )
    : undefined

  if (matched) {
    return present(matched, CUSTOM_APP_ID)
  }

  // Self-hosted n8n, Elasticsearch and status pages have no fixed address.
  if (named && isNamedTransport && named.request?.url.startsWith("[[")) {
    return present(named, CUSTOM_APP_ID)
  }

  return {
    app: appById(tool.type === "custom_webhook" ? "webhook" : CUSTOM_APP_ID),
  }
}
