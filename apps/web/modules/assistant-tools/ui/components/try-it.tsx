"use client"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Switch } from "@workspace/ui/components/switch"
import { CheckIcon, Loader2Icon } from "lucide-react"
import { useState } from "react"

import { getConvexErrorMessage } from "@/lib/convex-error"
import { resolveTool } from "../../catalog"
import type { AssistantTool } from "../../constants"
import {
  readableLines,
  TEST_PROBLEMS,
  testProblem,
  type TestProblem,
} from "../../lib/test-result"
import type { ToolActions } from "../../lib/use-tool-actions"
import { useWords } from "../../lib/use-words"
import { Callout, Disclosure } from "./tools-primitives"

type Parameter = AssistantTool["parameters"][number]
type Values = Record<string, string | boolean>

/** Moments are picked, not typed as 2026-09-01T14:00:00+05:00. */
const MOMENTS = new Set([
  "start",
  "start_time",
  "end_time",
  "time_min",
  "time_max",
])

const toArgs = (parameters: Parameter[], values: Values) => {
  const args: Record<string, unknown> = {}

  for (const { name, type } of parameters) {
    const value = values[name]

    if (type === "boolean") {
      args[name] = Boolean(value)
      continue
    }

    const text = typeof value === "string" ? value.trim() : ""
    if (!text) continue

    args[name] =
      type === "number"
        ? Number(text)
        : MOMENTS.has(name)
          ? new Date(text).toISOString()
          : text
  }

  return args
}

const humanize = (name: string) => {
  const words = name.replace(/[_-]+/g, " ").trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

type Run =
  | { state: "running" }
  | { state: "worked"; output: string }
  | { state: "failed"; problem: TestProblem | null; output: string }

/**
 * Does the job once for real, with values the owner types in place of a
 * customer. Mount with a `key` per tool, so one tool's answer never shows
 * under another.
 */
export const TryIt = ({
  tool,
  blocked,
  test,
}: {
  tool: AssistantTool
  /** Why it can't be tried yet. */
  blocked?: string | null
  test: ToolActions["test"]
}) => {
  const { t, say } = useWords()
  const { app, job } = resolveTool(tool)
  const [values, setValues] = useState<Values>({})
  const [run, setRun] = useState<Run | null>(null)
  const named = tool.parameters.filter(({ name }) => name.trim())
  // A lookup is tried with just what it can't do without.
  const needed = named.filter(({ required }) => required)
  const parameters =
    job?.effect === "read" && needed.length > 0 ? needed : named
  const isMissing = parameters.some(
    ({ name, required, type }) =>
      required && type !== "boolean" && !String(values[name] ?? "").trim()
  )
  const isRunning = run?.state === "running"

  const start = async () => {
    setRun({ state: "running" })

    try {
      const output = await test(tool, toArgs(parameters, values))
      const problem = testProblem(output)
      setRun(
        problem
          ? { state: "failed", problem, output }
          : { state: "worked", output }
      )
    } catch (error) {
      setRun({
        state: "failed",
        problem: null,
        output: getConvexErrorMessage(error, "This couldn't be tried."),
      })
    }
  }

  const set = (name: string, value: string | boolean) =>
    setValues((current) => ({ ...current, [name]: value }))

  if (blocked) return <p className="tools-hint">{blocked}</p>

  const lines = run?.state === "worked" ? readableLines(run.output) : null

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (!isMissing && !isRunning) void start()
      }}
    >
      {job?.effect !== "read" ? (
        <Callout>
          This does it for real, so use your own details instead of a
          customer&apos;s.
        </Callout>
      ) : null}

      {parameters.map(({ name, type, required }) => {
        const id = `try-${name}`
        const label = job?.labels[name]

        return (
          <div
            className={
              type === "boolean"
                ? "flex items-center justify-between gap-4"
                : undefined
            }
            key={name}
          >
            <label
              className="mb-1.5 flex items-baseline gap-1.5 text-sm font-medium text-foreground"
              htmlFor={id}
            >
              <span translate={label ? undefined : "no"}>
                {label ?? humanize(name)}
              </span>
              {required ? null : (
                <span className="tools-hint font-normal">optional</span>
              )}
            </label>
            {type === "boolean" ? (
              <Switch
                checked={Boolean(values[name])}
                id={id}
                onCheckedChange={(checked) => set(name, checked)}
              />
            ) : (
              <Input
                className="h-10"
                id={id}
                onChange={(event) => set(name, event.target.value)}
                type={
                  type === "number"
                    ? "number"
                    : MOMENTS.has(name)
                      ? "datetime-local"
                      : "text"
                }
                value={String(values[name] ?? "")}
              />
            )}
          </div>
        )
      })}

      <Button disabled={isMissing || isRunning} type="submit" variant="outline">
        {isRunning ? (
          <Loader2Icon className="animate-spin" data-icon="inline-start" />
        ) : null}
        <span>{isRunning ? "Trying…" : "Try it"}</span>
      </Button>

      <div aria-live="polite">
        {run?.state === "worked" ? (
          <Callout tone="good">
            <p className="flex items-center gap-2 font-medium">
              <CheckIcon aria-hidden className="size-4" />
              <span>It works. Your assistant gets this back:</span>
            </p>
            {lines ? (
              <dl className="tools-answer" translate="no">
                {lines.map((line, index) => (
                  <div key={`${line.label}-${index}`}>
                    <dt>{line.label}</dt>
                    <dd>{line.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="tools-output" translate="no">
                {run.output.trim() || "OK"}
              </p>
            )}
          </Callout>
        ) : null}

        {run?.state === "failed" ? (
          <Callout tone="error">
            <p className="font-medium">
              {run.problem
                ? say(TEST_PROBLEMS[run.problem], { app: t(app.name) })
                : run.output}
            </p>
            {run.problem ? (
              <Disclosure className="mt-1" summary="What it answered">
                <p className="tools-output" translate="no">
                  {run.output}
                </p>
              </Disclosure>
            ) : null}
          </Callout>
        ) : null}
      </div>
    </form>
  )
}
