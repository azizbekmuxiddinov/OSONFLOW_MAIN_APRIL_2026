import type { RequestTemplate, SetupField, ToolApp, ToolJob } from "../catalog"
import type { AssistantTool } from "../constants"

/**
 * Turns what an owner types ("my-store" and a key) into the request the runtime
 * sends, and reads an installed tool back into those same fields.
 *
 * Templates mark the owner's values with `[[field]]` (see `RequestTemplate`).
 * Encoding is decided by where a value lands, so nobody has to know that an
 * address needs percent-encoding or that basic auth needs base64.
 */

export type SetupValues = Record<string, string>

type Config = NonNullable<AssistantTool["config"]>

const TOKEN = /\[\[(#?)(\w+)(?:\.(\w+))?\]\]/g
const hasToken = (value: string) => value.includes("[[")

/* ── the owner's values ────────────────────────────────────────────────── */

/** The value inside whatever was pasted, or null when it isn't there. */
export const readField = (
  field: SetupField,
  raw: string | undefined
): Record<string, string> | null => {
  const text = raw?.trim() ?? ""
  if (!text) return null

  if (field.parts) {
    const parts: Record<string, string> = {}

    for (const [part, pattern] of Object.entries(field.parts)) {
      const found = pattern.exec(text)?.[1]
      if (!found) return null
      parts[`${field.id}.${part}`] = found
    }

    return parts
  }

  if (!field.extract) return { [field.id]: text }

  const found = field.extract.exec(text)?.[1]
  return found ? { [field.id]: found } : null
}

export type FieldProblem = "missing" | "invalid"

export const fieldProblem = (
  field: SetupField,
  raw: string | undefined
): FieldProblem | null => {
  if (!raw?.trim()) return "missing"
  return readField(field, raw) ? null : "invalid"
}

const flatten = (fields: SetupField[], values: SetupValues) =>
  Object.assign(
    {},
    ...fields.map((field) => readField(field, values[field.id]) ?? {})
  ) as Record<string, string>

/** Every `[[token]]` a job's request uses. */
const tokensIn = (template: RequestTemplate) =>
  new Set(
    [...JSON.stringify(template).matchAll(TOKEN)].map((match) => match[2]!)
  )

/** The app's fields these jobs need, so nothing is asked for in vain. */
export const fieldsFor = (app: ToolApp, jobs: ToolJob[]) => {
  const used = new Set(
    jobs.flatMap((job) => (job.request ? [...tokensIn(job.request)] : []))
  )

  return (app.fields ?? []).filter((field) => used.has(field.id))
}

export const initialValues = (app: ToolApp): SetupValues =>
  Object.fromEntries(
    (app.fields ?? []).flatMap((field) =>
      field.initial ? [[field.id, field.initial()]] : []
    )
  )

/* ── writing ───────────────────────────────────────────────────────────── */

type Encode = (value: string) => string

const raw: Encode = (value) => value

/** Telegram's token keeps its colon, which is legal in a path. */
const inUrl: Encode = (value) =>
  encodeURIComponent(value).replaceAll("%3A", ":")

const inForm: Encode = (value) => encodeURIComponent(value)

/** Fills the tokens in. Null when a value it needs is missing. */
const fill = (
  template: string,
  values: Record<string, string>,
  encode: Encode
) => {
  let isComplete = true

  const text = template.replace(TOKEN, (_match, _number, id, part) => {
    const value = values[part ? `${id}.${part}` : id]
    if (value === undefined) isComplete = false
    return encode(value ?? "")
  })

  return isComplete ? text : null
}

/** A whole address is used as it was pasted; a value inside one is encoded. */
const urlEncoding = (template: string) =>
  template.startsWith("[[") ? raw : inUrl

const toBase64 = (value: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(value)))

const fromBase64 = (value: string) => {
  try {
    return new TextDecoder().decode(
      Uint8Array.from(atob(value), (character) => character.charCodeAt(0))
    )
  } catch {
    return null
  }
}

export const parseHeaders = (value?: string): Record<string, string> => {
  try {
    const parsed = JSON.parse(value?.trim() || "{}") as unknown

    if (typeof parsed !== "object" || !parsed || Array.isArray(parsed)) {
      return {}
    }

    return Object.fromEntries(
      Object.entries(parsed).map(([key, entry]) => [key, String(entry ?? "")])
    )
  } catch {
    return {}
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null

/** Writes each token's value into the body, keeping a developer's own edits. */
const fillBody = (
  template: unknown,
  current: unknown,
  values: Record<string, string>
): unknown => {
  if (typeof template === "string") {
    if (!hasToken(template)) return current ?? template

    const text = fill(template, values, raw)
    if (text === null) return current ?? template
    return template.startsWith("[[#") ? Number(text) : text
  }

  if (Array.isArray(template)) {
    const items = Array.isArray(current) ? current : template
    return items.map((item, index) =>
      index < template.length ? fillBody(template[index], item, values) : item
    )
  }

  if (isRecord(template)) {
    const base = isRecord(current) ? current : template

    return Object.fromEntries(
      Object.entries(base).map(([key, value]) => [
        key,
        key in template ? fillBody(template[key], value, values) : value,
      ])
    )
  }

  return current ?? template
}

const parseJson = (value: string | undefined): unknown => {
  try {
    return JSON.parse(value ?? "")
  } catch {
    return undefined
  }
}

/**
 * The config for this job with these values. Given the config of a tool that
 * already exists, only the owner's values change; anything a developer adjusted
 * in the headers or the body stays.
 */
export const applySetup = (
  template: RequestTemplate,
  fields: SetupField[],
  input: SetupValues,
  current?: Config
): Config => {
  const values = flatten(fields, input)
  const isWebhook = template.transport === "custom_webhook"
  const currentUrl = isWebhook ? current?.webhookUrl : current?.url
  const isUrlOurs =
    !currentUrl?.trim() || match(template.url, currentUrl) !== null
  const url =
    (isUrlOurs || !hasToken(template.url)
      ? fill(template.url, values, urlEncoding(template.url))
      : null) ??
    currentUrl ??
    ""

  if (isWebhook) {
    return {
      ...current,
      webhookUrl: url,
      webhookMethod: current?.webhookMethod ?? template.method,
    }
  }

  const headers = parseHeaders(current?.headersJson)

  for (const [name, value] of Object.entries(template.headers ?? {})) {
    if (current && !hasToken(value)) continue
    const text = fill(value, values, raw)
    if (text !== null) headers[name] = text
  }

  if (template.basic) {
    const text = fill(template.basic, values, raw)
    if (text !== null) headers.Authorization = `Basic ${toBase64(text)}`
  }

  const next: Config = {
    ...current,
    url,
    method: current?.method ?? template.method,
    headersJson: JSON.stringify(headers, null, 2),
  }

  if (template.method !== "POST" || template.body === undefined) return next

  if (typeof template.body === "string") {
    const existing = current?.bodyTemplate
    const isBodyOurs =
      !existing?.trim() || match(template.body, existing) !== null

    return {
      ...next,
      bodyTemplate:
        (isBodyOurs ? fill(template.body, values, inForm) : null) ??
        existing ??
        template.body,
    }
  }

  const existing = current?.bodyTemplate?.trim()
    ? parseJson(current.bodyTemplate)
    : undefined

  // A body that was rewritten as something else is not ours to touch.
  if (current?.bodyTemplate?.trim() && existing === undefined) return next

  return {
    ...next,
    bodyTemplate: JSON.stringify(
      fillBody(template.body, existing, values),
      null,
      2
    ),
  }
}

/* ── reading ───────────────────────────────────────────────────────────── */

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** Matches a filled-in string against its template, token by token. */
function match(template: string, text: string): Record<string, string> | null {
  const names: string[] = []
  let pattern = ""
  let last = 0

  for (const token of template.matchAll(TOKEN)) {
    pattern += escape(template.slice(last, token.index))
    names.push(token[3] ? `${token[2]}.${token[3]}` : token[2]!)
    pattern += "(.*?)"
    last = token.index + token[0].length
  }

  pattern += escape(template.slice(last))

  const found = new RegExp(`^${pattern}$`, "s").exec(text.trim())
  if (!found) return null

  return Object.fromEntries(
    names.map((name, index) => [name, found[index + 1]!])
  )
}

const decode = (value: string) => {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

const decodeAll = (values: Record<string, string> | null) =>
  values &&
  Object.fromEntries(
    Object.entries(values).map(([key, value]) => [key, decode(value)])
  )

/** The example values old templates were installed with are not real ones. */
const isExample = (value: string) =>
  /(^|[-_/ @.])your([-_]|domain|company|$)/i.test(value) ||
  /x{4,}|base64_of|…|[<>]/i.test(value) ||
  /^[A-Z+]*[01]?0{6,}$/i.test(value) ||
  /^(\+15550000000|1234567(890)?|SUP|Europe\/London)$/.test(value)

const readBody = (template: unknown, current: unknown, found: Found) => {
  if (typeof template === "string") {
    if (!hasToken(template)) return
    if (typeof current !== "string" && typeof current !== "number") return
    collect(found, match(template, String(current)))
    return
  }

  if (!isRecord(template) || !isRecord(current)) return

  for (const key of Object.keys(template)) {
    readBody(template[key], (current as Record<string, unknown>)[key], found)
  }
}

type Found = Record<string, string>

const collect = (found: Found, values: Record<string, string> | null) => {
  for (const [key, value] of Object.entries(values ?? {})) {
    // The first place a value turns up wins, unless it was only an example.
    if (!found[key] || isExample(found[key])) found[key] = value
  }
}

/**
 * What an installed tool has in each field: its value, an empty string when it
 * is still missing, or nothing at all when a developer reshaped the request so
 * far that the field can't be found in it.
 */
export const readSetup = (
  template: RequestTemplate,
  fields: SetupField[],
  config: Config
): SetupValues => {
  const found: Found = {}
  const isWebhook = template.transport === "custom_webhook"
  const url = (isWebhook ? config.webhookUrl : config.url)?.trim() ?? ""

  if (!url) {
    // Never set up: every value its address needs is missing.
    collect(found, blank(template.url))
  } else if (hasToken(template.url)) {
    const values = match(template.url, url)
    collect(
      found,
      urlEncoding(template.url) === raw ? values : decodeAll(values)
    )
  }

  if (!isWebhook) {
    const headers = parseHeaders(config.headersJson)
    const header = (name: string) =>
      Object.entries(headers).find(
        ([key]) => key.toLowerCase() === name.toLowerCase()
      )?.[1]

    for (const [name, value] of Object.entries(template.headers ?? {})) {
      if (!hasToken(value)) continue
      const current = header(name)
      collect(
        found,
        current === undefined ? blank(value) : match(value, current)
      )
    }

    if (template.basic) {
      const encoded = /^Basic\s+(.+)$/i.exec(header("Authorization") ?? "")?.[1]
      const text = encoded && !isExample(encoded) ? fromBase64(encoded) : null
      collect(
        found,
        text === null ? blank(template.basic) : match(template.basic, text)
      )
    }

    if (typeof template.body === "string") {
      collect(found, decodeAll(match(template.body, config.bodyTemplate ?? "")))
    } else {
      readBody(template.body, parseJson(config.bodyTemplate), found)
    }
  }

  const values: SetupValues = {}

  for (const field of fields) {
    if (field.parts) {
      const parts = Object.keys(field.parts).map((part) => [
        part,
        found[`${field.id}.${part}`],
      ])

      if (parts.some(([, value]) => value === undefined)) continue

      values[field.id] = parts.every(([, value]) => value && !isExample(value))
        ? (field.join?.(Object.fromEntries(parts)) ?? "")
        : ""
      continue
    }

    const value = found[field.id]
    if (value === undefined) continue
    values[field.id] = isExample(value) ? "" : value
  }

  return values
}

/** Every token of a template, with nothing in it yet. */
function blank(template: string) {
  return Object.fromEntries(
    [...template.matchAll(TOKEN)].map((token) => [
      token[3] ? `${token[2]}.${token[3]}` : token[2]!,
      "",
    ])
  )
}

/** Enough of a key to recognise it, never enough to use it. */
export const maskSecret = (value: string) =>
  value.length > 12 ? `••••${value.slice(-4)}` : "••••••••"
