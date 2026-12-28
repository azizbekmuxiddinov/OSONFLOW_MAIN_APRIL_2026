"use client"

import type { Id } from "@workspace/backend/_generated/dataModel"
import { Button } from "@workspace/ui/components/button"
import { SheetFooter } from "@workspace/ui/components/sheet"
import { ArrowRightIcon, Loader2Icon, PlusIcon } from "lucide-react"
import { useState } from "react"
import { flushSync } from "react-dom"

import {
  jobsOf,
  resolveTool,
  type ToolApp,
  type ToolDraft,
  type ToolJob,
} from "../../catalog"
import type { AssistantTool } from "../../constants"
import {
  applySetup,
  fieldProblem,
  fieldsFor,
  initialValues,
  readSetup,
  type SetupValues,
} from "../../lib/setup-fields"
import {
  sheetParameters,
  sheetProblem,
  type SheetOperation,
} from "../../lib/sheet-config"
import type { ToolConnections } from "../../lib/tool-status"
import type { GoogleAccounts } from "../../lib/use-google"
import type { ToolActions } from "../../lib/use-tool-actions"
import { useWords } from "../../lib/use-words"
import { AbilityRow } from "./abilities"
import { AppLogo } from "./app-logo"
import { DeveloperSetup } from "./developer-setup"
import { GoogleAccountLine, GoogleConnectNote } from "./google-account"
import { JobPicker } from "./job-picker"
import { SetupForm, SetupGuide } from "./setup-form"
import { SheetFields } from "./sheet-fields"
import { CustomerSays, PanelPart } from "./tools-primitives"
import { TryIt } from "./try-it"

type Config = NonNullable<AssistantTool["config"]>

/** The connection this app's tools already use, so it is only entered once. */
const savedConnection = (app: ToolApp, tools: AssistantTool[]): SetupValues =>
  Object.assign(
    {},
    ...tools.map((tool) => {
      const { job } = resolveTool(tool)
      if (!job?.request) return {}

      return Object.fromEntries(
        Object.entries(
          readSetup(job.request, fieldsFor(app, [job]), tool.config ?? {})
        ).filter(([, value]) => value)
      )
    })
  ) as SetupValues

/** Ticks what a job can't do without, and unticks what can't do without it. */
const withNeeds = (jobs: ToolJob[], before: string[], next: string[]) => {
  const dropped = before.find((id) => !next.includes(id))
  const kept = jobs.filter(
    (job) => next.includes(job.id) && (!dropped || job.needs !== dropped)
  )

  return [
    ...new Set(
      kept.flatMap((job) => (job.needs ? [job.needs, job.id] : job.id))
    ),
  ]
}

/** Jobs without a ready-made form: the developer describes the request. */
const isHandmade = (app: ToolApp) => !app.google && !app.fields?.length

/**
 * One app, start to finish: what the assistant should do in it, the connection,
 * and a first try. An app that is already connected opens on what it does now.
 */
export const ConnectApp = ({
  app,
  tools,
  accounts,
  connections,
  actions,
  onOpenTool,
  onDirtyChange,
  onClose,
}: {
  app: ToolApp
  /** This app's tools. */
  tools: AssistantTool[]
  accounts: GoogleAccounts
  connections: ToolConnections
  actions: ToolActions
  onOpenTool: (id: Id<"assistantTools">) => void
  onDirtyChange: (isDirty: boolean) => void
  onClose: () => void
}) => {
  const { t, say } = useWords()
  const jobs = jobsOf(app.id)
  const [added] = useState(
    () => new Set(tools.flatMap((tool) => resolveTool(tool).job?.id ?? []))
  )
  const [saved] = useState(() => savedConnection(app, tools))
  const [isAdding, setIsAdding] = useState(tools.length === 0)
  const [selected, setSelected] = useState<string[]>(() => {
    const next = jobs.find((job) => !added.has(job.id)) ?? jobs[0]
    return next ? [next.id] : []
  })
  const [values, setValues] = useState<SetupValues>(() => ({
    ...initialValues(app),
    ...saved,
  }))
  const [sheet, setSheet] = useState<Config>({})
  const [handmade, setHandmade] = useState<{
    jobId: string
    draft: ToolDraft
  } | null>(null)
  const [showProblems, setShowProblems] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const [addedIds, setAddedIds] = useState<Id<"assistantTools">[] | null>(null)

  const chosen = jobs.filter((job) => selected.includes(job.id))
  const fields = fieldsFor(app, chosen)
  const account =
    app.google === "sheets"
      ? accounts.sheets
      : app.google === "calendar"
        ? accounts.calendar
        : null
  const needsGoogle = account !== null && !account.isConnected
  const operations = chosen.flatMap<SheetOperation>(
    (job) => job.draft?.().config.operation ?? []
  )

  // The template of the chosen job, until the developer changes it.
  const handmadeJob = isHandmade(app) ? chosen[0] : undefined
  const handmadeDraft =
    handmadeJob &&
    (handmade?.jobId === handmadeJob.id
      ? handmade.draft
      : {
          ...handmadeJob.draft!(),
          config: applySetup(handmadeJob.request!, [], {}),
        })

  const problem = (() => {
    if (chosen.length === 0) return "Choose at least one thing first."
    if (needsGoogle) return null
    if (app.google === "sheets") return sheetProblem(sheet, operations)
    if (handmadeDraft) {
      if (!handmadeDraft.config.url?.trim()) return "Add the web address."
      return handmadeDraft.description.trim()
        ? null
        : "Write when your assistant should use it."
    }
    return fields.some((field) => fieldProblem(field, values[field.id]))
      ? "Fill in what's marked above."
      : null
  })()

  const change = () => onDirtyChange(true)

  const draftOf = (job: ToolJob) => {
    const draft = handmadeDraft ?? job.draft!()

    if (app.google === "sheets") {
      const config = { ...draft.config, ...sheet }
      return { ...draft, config, parameters: sheetParameters(config) }
    }

    if (job.request && !handmadeDraft) {
      return {
        ...draft,
        config: applySetup(job.request, fieldsFor(app, [job]), values),
      }
    }

    return {
      ...draft,
      parameters: draft.parameters.filter(({ name }) => name.trim()),
    }
  }

  const submit = async (form: HTMLFormElement) => {
    if (problem) {
      // Drawn at once, so the first marked field can be brought into view.
      flushSync(() => setShowProblems(true))
      form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
      return
    }

    setIsBusy(true)

    if (needsGoogle) {
      // On success the browser is already on its way to Google.
      if (!(await account.connect())) setIsBusy(false)
      return
    }

    const ids = await actions.add(
      chosen.map((job) => ({ ...draftOf(job), isEnabled: !job.startsOff }))
    )
    setIsBusy(false)

    if (ids.length > 0) {
      onDirtyChange(false)
      setAddedIds(ids)
    }
  }

  /* ── done ──────────────────────────────────────────────────────────── */

  if (addedIds) {
    const fresh = addedIds.flatMap(
      (id) => tools.find((tool) => tool._id === id) ?? []
    )
    const first = fresh.find((tool) => tool.isEnabled)

    return (
      <>
        <div className="tools-panel-body">
          <div className="tools-done">
            <AppLogo app={app} size="xl" />
            <h3>{say("{app} is ready", { app: t(app.name) })}</h3>
            <p>
              Your assistant does this when a customer writes something like:
            </p>
            <div className="flex flex-col items-center gap-2">
              {chosen.map((job) => (
                <CustomerSays key={job.id}>{job.say}</CustomerSays>
              ))}
            </div>
          </div>
          {fresh.some((tool) => !tool.isEnabled) ? (
            <PanelPart
              hint="Open it, write your rules, then switch it on."
              title="One of them is still off"
            >
              {fresh
                .filter((tool) => !tool.isEnabled)
                .map((tool) => (
                  <AbilityRow
                    actions={actions}
                    connections={connections}
                    key={tool._id}
                    onOpen={() => onOpenTool(tool._id)}
                    showApp={false}
                    tool={tool}
                  />
                ))}
            </PanelPart>
          ) : null}
          {first ? (
            <PanelPart
              hint="See that it works before a customer needs it."
              title="Try it once"
            >
              <TryIt key={first._id} test={actions.test} tool={first} />
            </PanelPart>
          ) : null}
        </div>
        <SheetFooter className="tools-panel-footer">
          <Button className="h-11 w-full" onClick={onClose} type="button">
            Done
          </Button>
        </SheetFooter>
      </>
    )
  }

  /* ── already connected ─────────────────────────────────────────────── */

  if (!isAdding) {
    return (
      <div className="tools-panel-body">
        <PanelPart title="What your assistant does here">
          <div className="tools-abilities" data-plain>
            {tools.map((tool) => (
              <AbilityRow
                actions={actions}
                connections={connections}
                key={tool._id}
                onOpen={() => onOpenTool(tool._id)}
                showApp={false}
                tool={tool}
              />
            ))}
          </div>
          {jobs.length > 0 ? (
            <Button
              className="mt-4"
              onClick={() => setIsAdding(true)}
              type="button"
              variant="outline"
            >
              <PlusIcon data-icon="inline-start" />
              <span>Add something else</span>
            </Button>
          ) : null}
        </PanelPart>
        {account?.isConnected ? (
          <PanelPart title="Connection">
            <GoogleAccountLine account={account} app={app} />
          </PanelPart>
        ) : null}
      </div>
    )
  }

  /* ── connecting ────────────────────────────────────────────────────── */

  const isReused =
    fields.length > 0 && fields.every((field) => Boolean(saved[field.id]))

  return (
    <form
      className="contents"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        if (!isBusy) void submit(event.currentTarget)
      }}
    >
      <div className="tools-panel-body">
        <PanelPart
          title={
            jobs.length === 1
              ? "What your assistant will do"
              : "What should your assistant do?"
          }
        >
          <JobPicker
            added={added}
            jobs={jobs}
            onChange={(next) => {
              setSelected(
                isHandmade(app) ? next : withNeeds(jobs, selected, next)
              )
              change()
            }}
            selected={selected}
            single={isHandmade(app)}
          />
        </PanelPart>

        {account ? (
          <PanelPart
            title={
              account.isConnected
                ? app.google === "sheets"
                  ? "Which spreadsheet?"
                  : "Connection"
                : say("Connect {app}", { app: app.name })
            }
          >
            {account.isConnected ? (
              <div className="space-y-6">
                {app.google === "sheets" ? (
                  <SheetFields
                    account={accounts.sheets}
                    config={sheet}
                    onChange={(config, isAutomatic) => {
                      setSheet(config)
                      if (!isAutomatic) change()
                    }}
                    operations={operations}
                  />
                ) : null}
                <GoogleAccountLine account={account} app={app} />
              </div>
            ) : (
              <GoogleConnectNote accounts={accounts} app={app} />
            )}
          </PanelPart>
        ) : handmadeJob && handmadeDraft ? (
          <PanelPart
            hint="This part is for whoever looks after your system."
            title="The request"
          >
            <DeveloperSetup
              draft={{
                ...handmadeDraft,
                instruction: handmadeDraft.description,
              }}
              key={handmadeJob.id}
              onChange={({ instruction, ...draft }) => {
                setHandmade({
                  jobId: handmadeJob.id,
                  draft: { ...draft, description: instruction },
                })
                change()
              }}
              type={handmadeDraft.type}
            />
          </PanelPart>
        ) : fields.length > 0 ? (
          <PanelPart
            title={
              isReused
                ? "Your connection"
                : say("Connect {app}", { app: app.name })
            }
          >
            <div className="space-y-6">
              {isReused ? null : <SetupGuide app={app} />}
              <SetupForm
                fields={fields}
                onChange={(next) => {
                  setValues(next)
                  change()
                }}
                saved={saved}
                showProblems={showProblems}
                values={values}
              />
            </div>
          </PanelPart>
        ) : null}
      </div>

      <SheetFooter className="tools-panel-footer">
        {showProblems && problem ? (
          <p className="tools-hint text-center text-destructive" role="alert">
            {problem}
          </p>
        ) : null}
        <Button
          className="h-11 w-full"
          disabled={isBusy || (needsGoogle && account.isUnavailable)}
          type="submit"
        >
          {isBusy ? (
            <Loader2Icon className="animate-spin" data-icon="inline-start" />
          ) : null}
          <span>
            {needsGoogle
              ? "Continue with Google"
              : tools.length > 0 || account || isHandmade(app)
                ? "Add to your assistant"
                : say("Connect {app}", { app: app.name })}
          </span>
          {needsGoogle ? <ArrowRightIcon data-icon="inline-end" /> : null}
        </Button>
      </SheetFooter>
    </form>
  )
}
