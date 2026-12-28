"use client"

import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { Switch } from "@workspace/ui/components/switch"
import { Textarea } from "@workspace/ui/components/textarea"
import type * as React from "react"

import {
  CHAT_MODEL_OPTIONS,
  GOOGLE_SHEETS_MATCH_MODE_OPTIONS,
  GOOGLE_SHEETS_QUERY_STRATEGY_OPTIONS,
  type AssistantTool,
} from "../../constants"
import { RequestHeadersEditor } from "./request-headers-editor"
import { RequestPreview } from "./request-preview"
import { SwitchRow } from "./tools-primitives"
import { ToolParametersEditor } from "./tool-parameters-editor"

type Config = NonNullable<AssistantTool["config"]>

export type TechnicalDraft = Pick<AssistantTool, "name" | "parameters"> & {
  config: Config
  /** What the model is told about when and how to use it. */
  instruction: string
}

/** Mirrors the server, so the name shown is the name that gets saved. */
const savedName = (raw: string) =>
  raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "")

const Field = ({
  id,
  label,
  hint,
  children,
}: {
  id: string
  label: string
  hint?: string
  children: React.ReactNode
}) => (
  <div className="space-y-1.5">
    <Label htmlFor={id}>{label}</Label>
    {children}
    {hint ? <p className="tools-hint">{hint}</p> : null}
  </div>
)

const Choice = <T extends string>({
  id,
  value,
  options,
  onChange,
}: {
  id: string
  value: T
  options: ReadonlyArray<{ value: T; label: string }>
  onChange: (value: T) => void
}) => (
  <Select onValueChange={(next) => onChange(next as T)} value={value}>
    <SelectTrigger className="w-full" id={id}>
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      {options.map((option) => (
        <SelectItem key={option.value} value={option.value}>
          {option.label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
)

const SheetLimits = ({
  config,
  patch,
}: {
  config: Config
  patch: (patch: Partial<Config>) => void
}) => {
  const operation = config.operation ?? "lookup"
  const matchMode = config.matchMode ?? "exact"
  const strategy = config.queryStrategy ?? "gviz"
  const number = (
    id: string,
    label: string,
    key: "maxLookupRows" | "maxScanRows" | "headerRow",
    [min, max, fallback]: [number, number, number]
  ) => (
    <Field id={id} label={label}>
      <Input
        id={id}
        max={max}
        min={min}
        onChange={(event) => patch({ [key]: Number(event.target.value) })}
        type="number"
        value={config[key] ?? fallback}
      />
    </Field>
  )

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          hint={
            GOOGLE_SHEETS_MATCH_MODE_OPTIONS.find(
              (option) => option.value === matchMode
            )?.description
          }
          id="sheet-match"
          label="How values are matched"
        >
          <Choice
            id="sheet-match"
            onChange={(value) => patch({ matchMode: value })}
            options={GOOGLE_SHEETS_MATCH_MODE_OPTIONS}
            value={matchMode}
          />
        </Field>
        <Field
          hint={
            GOOGLE_SHEETS_QUERY_STRATEGY_OPTIONS.find(
              (option) => option.value === strategy
            )?.description
          }
          id="sheet-strategy"
          label="Search method"
        >
          <Choice
            id="sheet-strategy"
            onChange={(value) => patch({ queryStrategy: value })}
            options={GOOGLE_SHEETS_QUERY_STRATEGY_OPTIONS}
            value={strategy}
          />
        </Field>
        {number(
          "sheet-rows",
          "Most rows returned",
          "maxLookupRows",
          [1, 200, 25]
        )}
        {number(
          "sheet-scan",
          "Most rows scanned",
          "maxScanRows",
          [100, 50000, 5000]
        )}
        {number(
          "sheet-header",
          "Row with column names",
          "headerRow",
          [1, 100, 1]
        )}
        <Field
          hint="Limits large scans. Leave empty for the automatic limit."
          id="sheet-range"
          label="Cell range (optional)"
        >
          <Input
            id="sheet-range"
            onChange={(event) => patch({ dataRange: event.target.value })}
            placeholder="A1:Z5000"
            value={config.dataRange ?? ""}
          />
        </Field>
      </div>
      {operation === "update" || operation === "delete" ? (
        <SwitchRow
          control={
            <Switch
              checked={config.requireUniqueMatch ?? true}
              id="sheet-unique"
              onCheckedChange={(checked) =>
                patch({ requireUniqueMatch: checked })
              }
            />
          }
          hint="Stops the change when more than one row matches, so the wrong row is never touched."
          htmlFor="sheet-unique"
          label="Only change a single, exact match"
        />
      ) : null}
    </div>
  )
}

/**
 * The request itself, for whoever looks after the business's systems. Owners
 * never need this: everything here is written for them from the simple form.
 */
export const DeveloperSetup = <T extends TechnicalDraft>({
  type,
  isBuiltin = false,
  showInstruction = true,
  draft,
  onChange,
}: {
  type: AssistantTool["type"]
  isBuiltin?: boolean
  /** Off where the panel already shows it further up. */
  showInstruction?: boolean
  draft: T
  onChange: (draft: T) => void
}) => {
  const { config } = draft
  const patch = (next: Partial<Config>) =>
    onChange({ ...draft, config: { ...config, ...next } })
  const isWebhook = type === "custom_webhook"
  const isRequest = type === "api_request" || isWebhook
  const method = (isWebhook ? config.webhookMethod : config.method) ?? "POST"

  const instruction = showInstruction ? (
    <Field
      hint="The AI reads this to decide when to use it. Say when, and what for."
      id="tool-instruction"
      label="Instruction for the AI"
    >
      <Textarea
        id="tool-instruction"
        onChange={(event) =>
          onChange({ ...draft, instruction: event.target.value })
        }
        rows={3}
        translate="no"
        value={draft.instruction}
      />
    </Field>
  ) : null

  if (isBuiltin) {
    return (
      <div className="space-y-6">
        {instruction}
        {type === "query" ? (
          <Field
            hint="Turns what it finds in your knowledge base into an answer."
            id="tool-model"
            label="AI model"
          >
            <Choice
              id="tool-model"
              onChange={(value) => patch({ knowledgeBaseModel: value })}
              options={CHAT_MODEL_OPTIONS}
              value={config.knowledgeBaseModel ?? CHAT_MODEL_OPTIONS[0]!.value}
            />
          </Field>
        ) : null}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {instruction}
      {isRequest ? (
        <div className="grid gap-3 sm:grid-cols-[7rem_minmax(0,1fr)]">
          <Field id="tool-method" label="Method">
            <Choice
              id="tool-method"
              onChange={(value) =>
                patch(isWebhook ? { webhookMethod: value } : { method: value })
              }
              options={[
                { value: "GET", label: "GET" },
                { value: "POST", label: "POST" },
              ]}
              value={method}
            />
          </Field>
          <Field id="tool-url" label="Web address">
            <Input
              autoComplete="off"
              className="font-mono text-xs"
              id="tool-url"
              onChange={(event) =>
                patch(
                  isWebhook
                    ? { webhookUrl: event.target.value }
                    : { url: event.target.value }
                )
              }
              placeholder="https://api.mycompany.uz/customers"
              translate="no"
              value={(isWebhook ? config.webhookUrl : config.url) ?? ""}
            />
          </Field>
        </div>
      ) : null}

      {type === "api_request" ? (
        <RequestHeadersEditor
          onChange={(headersJson) => patch({ headersJson })}
          value={config.headersJson ?? "{}"}
        />
      ) : null}

      {type === "google_calendar" ? (
        <Field
          hint="“primary” is the account's own calendar. Others are listed under Integrate calendar in Google Calendar's settings."
          id="tool-calendar"
          label="Calendar ID"
        >
          <Input
            id="tool-calendar"
            onChange={(event) => patch({ calendarId: event.target.value })}
            placeholder="primary"
            translate="no"
            value={config.calendarId ?? ""}
          />
        </Field>
      ) : null}

      {type === "google_sheets" ? (
        <SheetLimits config={config} patch={patch} />
      ) : (
        <div>
          <p className="mb-2 text-sm font-medium text-foreground">
            Values your assistant fills in
          </p>
          <ToolParametersEditor
            onChange={(parameters) => onChange({ ...draft, parameters })}
            parameters={draft.parameters}
          />
        </div>
      )}

      {type === "api_request" && method === "POST" ? (
        <Field
          hint="Write {{name}} where a value goes. Leave empty to send the values as plain JSON."
          id="tool-body"
          label="Request body"
        >
          <Textarea
            className="font-mono text-xs"
            id="tool-body"
            onChange={(event) => patch({ bodyTemplate: event.target.value })}
            rows={8}
            spellCheck={false}
            translate="no"
            value={config.bodyTemplate ?? ""}
          />
        </Field>
      ) : null}

      <Field
        hint="Lowercase letters, numbers and underscores."
        id="tool-name"
        label="Name your assistant calls it by"
      >
        <Input
          autoComplete="off"
          className="font-mono text-xs"
          id="tool-name"
          onBlur={() =>
            onChange({ ...draft, name: savedName(draft.name) || draft.name })
          }
          onChange={(event) => onChange({ ...draft, name: event.target.value })}
          translate="no"
          value={draft.name}
        />
      </Field>

      {isRequest ? (
        <div>
          <p className="mb-2 text-sm font-medium text-foreground">
            The exact request
          </p>
          <RequestPreview
            config={config}
            parameters={draft.parameters}
            type={type}
          />
        </div>
      ) : null}
    </div>
  )
}
