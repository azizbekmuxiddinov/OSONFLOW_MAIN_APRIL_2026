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
  AlertDialogTrigger,
} from "@workspace/ui/components/alert-dialog"
import { Button } from "@workspace/ui/components/button"
import { SheetFooter } from "@workspace/ui/components/sheet"
import { Switch } from "@workspace/ui/components/switch"
import { Textarea } from "@workspace/ui/components/textarea"
import { CopyIcon, Loader2Icon, Trash2Icon } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { endpointOf, resolveTool } from "../../catalog"
import type { AssistantTool } from "../../constants"
import {
  applySetup,
  fieldProblem,
  fieldsFor,
  readSetup,
} from "../../lib/setup-fields"
import {
  hasOwnInstruction,
  joinDescription,
  splitDescription,
} from "../../lib/owner-rules"
import { sheetParameters, sheetProblem } from "../../lib/sheet-config"
import { missingSetup, type ToolConnections } from "../../lib/tool-status"
import type { GoogleAccounts } from "../../lib/use-google"
import type { ToolActions } from "../../lib/use-tool-actions"
import { DeveloperSetup } from "./developer-setup"
import { GoogleAccountLine, GoogleConnectNote } from "./google-account"
import { SetupForm, SetupGuide } from "./setup-form"
import { SheetFields } from "./sheet-fields"
import {
  Callout,
  CustomerSays,
  Disclosure,
  PanelPart,
  SwitchRow,
} from "./tools-primitives"
import { TryIt } from "./try-it"

/** These act on a chat thread, which a voice call doesn't have. */
const CHAT_ONLY = new Set<AssistantTool["type"]>(["handoff", "resolve"])

const draftFrom = (tool: AssistantTool) => ({
  ...splitDescription(tool.description),
  name: tool.name,
  parameters: tool.parameters,
  config: tool.config ?? {},
})

/**
 * One ability's settings. Switches save themselves; anything typed waits for
 * Save, so a half-written rule never reaches a customer.
 */
export const ToolSettings = ({
  tool,
  accounts,
  connections,
  actions,
  onOpenTool,
  onDirtyChange,
  onClose,
}: {
  tool: AssistantTool
  accounts: GoogleAccounts
  connections: ToolConnections
  actions: ToolActions
  onOpenTool: (id: Id<"assistantTools">) => void
  onDirtyChange: (isDirty: boolean) => void
  onClose: () => void
}) => {
  const { app, job } = resolveTool(tool)
  const [draft, setDraft] = useState(() => draftFrom(tool))
  const [isOwn] = useState(() => hasOwnInstruction(tool))
  const [isDirty, setIsDirty] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [showProblems, setShowProblems] = useState(false)
  // The headers editor keeps its own rows, so it starts over when the simple
  // form above it writes a new key.
  const [formEdits, setFormEdits] = useState(0)

  const fields = job?.request ? fieldsFor(app, [job]) : []
  const [stored, setStored] = useState(() =>
    job?.request ? readSetup(job.request, fields, tool.config ?? {}) : {}
  )
  const [values, setValues] = useState(stored)
  // A field a developer reshaped out of the request can't be edited here.
  const editable = fields.filter((field) => stored[field.id] !== undefined)

  const account =
    app.google === "sheets"
      ? accounts.sheets
      : app.google === "calendar"
        ? accounts.calendar
        : null
  const missing = missingSetup(tool, connections)
  const isSheet = tool.type === "google_sheets"
  const operation = draft.config.operation ?? "lookup"

  const edit = (next: typeof draft) => {
    setDraft(next)
    setIsDirty(true)
    onDirtyChange(true)
  }

  const problem = (() => {
    if (!draft.instruction.trim() || !draft.name.trim()) {
      return "Write when your assistant should use it."
    }
    if (isSheet && account?.isConnected) {
      return sheetProblem(draft.config, [operation])
    }
    if (editable.some((field) => fieldProblem(field, values[field.id]))) {
      return "Fill in what's marked above."
    }
    if (tool.type === "api_request" || tool.type === "custom_webhook") {
      return endpointOf({ type: tool.type, config: draft.config })
        ? null
        : "Add the web address."
    }
    return null
  })()

  const save = async () => {
    if (problem) {
      setShowProblems(true)
      return
    }

    setIsSaving(true)
    const { instruction, rules, ...rest } = draft
    const isSaved = await actions.update(tool, {
      ...rest,
      description: joinDescription(instruction, rules),
      parameters: isSheet
        ? sheetParameters(draft.config)
        : draft.parameters.filter(({ name }) => name.trim()),
    })
    setIsSaving(false)

    if (!isSaved) return

    if (job?.request) {
      const next = readSetup(job.request, fields, draft.config)
      setStored(next)
      setValues(next)
      setFormEdits((current) => current + 1)
    }

    setIsDirty(false)
    setShowProblems(false)
    onDirtyChange(false)
    toast.success("Saved")
  }

  const saveRef = useRef(save)

  useEffect(() => {
    saveRef.current = save
  })

  useEffect(() => {
    if (!isDirty) return

    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault()
        void saveRef.current()
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [isDirty])

  const blocked = isDirty
    ? "Save your changes, then try it."
    : missing
      ? "Finish the connection first."
      : !tool.isEnabled
        ? "Switch it on to try it."
        : !tool.enabledForChat
          ? "Switch on Chat to try it."
          : null

  return (
    <>
      <div className="tools-panel-body">
        {job ? (
          <PanelPart title="Used when a customer writes something like">
            <CustomerSays>{job.say}</CustomerSays>
            {job.note ? <p className="tools-hint mt-3">{job.note}</p> : null}
          </PanelPart>
        ) : null}

        {account ? (
          <PanelPart
            title={
              isSheet && account.isConnected ? "Spreadsheet" : "Connection"
            }
          >
            {account.isConnected ? (
              <div className="space-y-6">
                {isSheet ? (
                  <SheetFields
                    account={accounts.sheets}
                    config={draft.config}
                    onChange={(config, isAutomatic) =>
                      isAutomatic
                        ? setDraft((current) => ({ ...current, config }))
                        : edit({ ...draft, config })
                    }
                    operations={[operation]}
                  />
                ) : null}
                <GoogleAccountLine account={account} app={app} />
              </div>
            ) : (
              <div className="space-y-4">
                <GoogleConnectNote accounts={accounts} app={app} />
                <Button
                  disabled={account.isUnavailable}
                  onClick={() => void account.connect()}
                  type="button"
                >
                  Continue with Google
                </Button>
              </div>
            )}
          </PanelPart>
        ) : null}

        {editable.length > 0 && job?.request ? (
          <PanelPart title="Connection">
            <div className="space-y-6">
              {missing ? <SetupGuide app={app} /> : null}
              <SetupForm
                fields={editable}
                key={formEdits}
                onChange={(next) => {
                  setValues(next)
                  edit({
                    ...draft,
                    config: applySetup(
                      job.request!,
                      fields,
                      next,
                      draft.config
                    ),
                  })
                }}
                saved={stored}
                showProblems={showProblems}
                values={values}
              />
            </div>
          </PanelPart>
        ) : null}

        {isOwn ? (
          <PanelPart
            hint="Write it like you'd tell a new colleague."
            title="When should it be used?"
          >
            <Textarea
              aria-label="When should it be used?"
              className="min-h-28"
              onChange={(event) =>
                edit({ ...draft, instruction: event.target.value })
              }
              translate="no"
              value={draft.instruction}
            />
          </PanelPart>
        ) : null}

        {!isOwn || draft.rules ? (
          <PanelPart
            hint="Anything your assistant should keep in mind when it does this."
            title="Your own rules"
          >
            <Textarea
              aria-label="Your own rules"
              className="min-h-20"
              onChange={(event) =>
                edit({ ...draft, rules: event.target.value })
              }
              placeholder={
                job?.effect === "read"
                  ? "For example: never promise an exact date."
                  : "For example: always ask before you do it."
              }
              value={draft.rules}
            />
          </PanelPart>
        ) : null}

        <PanelPart title="Where it works">
          <div className="tools-switches">
            <SwitchRow
              control={
                <Switch
                  checked={tool.enabledForChat}
                  id="tool-chat"
                  onCheckedChange={(enabledForChat) =>
                    void actions.update(tool, { enabledForChat })
                  }
                />
              }
              htmlFor="tool-chat"
              label="Chat"
            />
            {CHAT_ONLY.has(tool.type) ? null : (
              <SwitchRow
                control={
                  <Switch
                    checked={tool.enabledForVoice}
                    id="tool-voice"
                    onCheckedChange={(enabledForVoice) =>
                      void actions.update(tool, { enabledForVoice })
                    }
                  />
                }
                htmlFor="tool-voice"
                label="Voice calls"
              />
            )}
          </div>
          {!tool.enabledForChat && !tool.enabledForVoice ? (
            <Callout className="mt-4">
              It&apos;s off in both places, so your assistant can&apos;t use it.
            </Callout>
          ) : null}
        </PanelPart>

        {CHAT_ONLY.has(tool.type) ? null : (
          <PanelPart title="Try it">
            <TryIt blocked={blocked} test={actions.test} tool={tool} />
          </PanelPart>
        )}

        {tool.isBuiltin && tool.type !== "query" ? null : (
          <Disclosure
            defaultOpen={!tool.isBuiltin && !account && editable.length === 0}
            summary="For developers"
          >
            <DeveloperSetup
              draft={draft}
              isBuiltin={tool.isBuiltin}
              key={formEdits}
              showInstruction={!isOwn}
              onChange={(next) => {
                edit(next)
                if (job?.request) {
                  setValues(readSetup(job.request, fields, next.config))
                }
              }}
              type={tool.type}
            />
          </Disclosure>
        )}

        {tool.isBuiltin ? null : (
          <div className="flex flex-wrap gap-2 pt-2">
            <Button
              disabled={isDirty}
              onClick={async () => {
                const id = await actions.duplicate(tool)
                if (!id) return
                toast.success("Copied. The copy is off until you switch it on.")
                onOpenTool(id)
              }}
              size="sm"
              type="button"
              variant="ghost"
            >
              <CopyIcon data-icon="inline-start" />
              <span>Duplicate</span>
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  className="text-muted-foreground hover:text-destructive"
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  <Trash2Icon data-icon="inline-start" />
                  <span>Remove</span>
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Remove this?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Your assistant stops doing it, and its settings are deleted.
                    To pause it instead, switch it off.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep it</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={async () => {
                      if (!(await actions.remove(tool))) return
                      onDirtyChange(false)
                      onClose()
                    }}
                  >
                    Remove
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
      </div>

      {isDirty ? (
        <SheetFooter className="tools-panel-footer">
          {showProblems && problem ? (
            <p className="tools-hint text-center text-destructive" role="alert">
              {problem}
            </p>
          ) : null}
          <Button
            className="h-11 w-full"
            disabled={isSaving}
            onClick={() => void save()}
            type="button"
          >
            {isSaving ? (
              <Loader2Icon className="animate-spin" data-icon="inline-start" />
            ) : null}
            <span>Save</span>
          </Button>
        </SheetFooter>
      ) : null}
    </>
  )
}
