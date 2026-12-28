import type { ComponentType } from "react"

import type {
  AssistantTool,
  BuiltinToolType,
  IntegrationToolType,
} from "../constants"

/**
 * The catalog has two levels, the way an owner thinks about it: an app they
 * already use (Shopify), and the jobs the assistant can do there ("Check an
 * order"). A job compiles down to one of the tool types the runtime already
 * executes; an app holds what every one of its jobs needs to connect.
 *
 * Nothing here fakes a capability: an app marked `soon` has no jobs and cannot
 * be connected. Adding one is a data change, plus its strings in
 * `lib/i18n/features/tools.ts` and its logo in `public/tools`.
 */

export type CatalogIcon = ComponentType<{ className?: string }>

export type AppGroupId =
  | "shop"
  | "customers"
  | "team"
  | "write"
  | "bookings"
  | "lists"
  | "tasks"
  | "automation"
  | "developers"

/** One thing the owner fills in, used in the request as `[[id]]`. */
export type SetupField = {
  id: string
  label: string
  hint?: string
  placeholder?: string
  /** Hidden while typing, and shown afterwards only by its last characters. */
  secret?: boolean
  /** Fixed text around the value, such as `.myshopify.com`. */
  suffix?: string
  /** Finds the value inside whatever was pasted, usually a whole link. */
  extract?: RegExp
  /** For a link holding several values, each used as `[[id.part]]`. */
  parts?: Record<string, RegExp>
  /** Puts the parts back into a link when an existing tool is opened. */
  join?: (parts: Record<string, string>) => string
  /** Shown when the pasted text has no such value in it. */
  invalid?: string
  initial?: () => string
}

export type ToolApp = {
  id: string
  name: string
  /** File in `public/tools`, or a path from the site's root. */
  logo?: string
  icon?: CatalogIcon
  group: AppGroupId
  /** What it is good for, in one short sentence. */
  line: string
  popular?: boolean
  /** On the roadmap: listed, never connectable. */
  soon?: boolean
  /** Extra words people search by. */
  keywords?: string
  google?: "sheets" | "calendar"
  fields?: SetupField[]
  /** How to get what the fields ask for, one step a line. */
  guide?: string[]
  guideUrl?: string
}

/**
 * The HTTP request a job makes, with `[[field]]` where the owner's values go
 * and `{{value}}` where the assistant's do. `[[#field]]` is sent as a number.
 */
export type RequestTemplate = {
  transport: "api_request" | "custom_webhook"
  method: "GET" | "POST"
  url: string
  headers?: Record<string, string>
  /** `user:password` for basic auth. It is encoded for the owner. */
  basic?: string
  /** An object is sent as JSON; a string is a form body, used as written. */
  body?: unknown
}

export type ToolDraft = {
  type: IntegrationToolType
  name: string
  description: string
  parameters: AssistantTool["parameters"]
  config: NonNullable<AssistantTool["config"]>
  enabledForVoice: boolean
}

export type ToolJob = {
  id: string
  app: string
  title: string
  /** What a customer might write that makes the assistant do this. */
  say: string
  /** Something to know before switching it on. */
  note?: string
  /** Another job of the same app that this one can't do without. */
  needs?: string
  /** Added switched off, because it needs the owner's rules first. */
  startsOff?: boolean
  /** No longer offered, still recognised and editable where it was added. */
  retired?: boolean
  /** `send` jobs do something real, which a test run would too. */
  effect: "read" | "send"
  request?: RequestTemplate
  /** Substrings that recognise an installed tool as this app's. */
  hosts?: string[]
  builtin?: BuiltinToolType
  /** What the assistant fills in, named for people. */
  labels: Record<string, string>
  draft?: () => ToolDraft
}

export type ToolPresentation = { app: ToolApp; job?: ToolJob }
