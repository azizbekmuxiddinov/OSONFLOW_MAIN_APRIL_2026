"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMutation, useQuery } from "convex/react"
import { formatDistanceToNow } from "date-fns"
import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { Input } from "@workspace/ui/components/input"
import {
  ArrowUpRightIcon,
  CopyIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  PowerOffIcon,
  SparklesIcon,
  TrashIcon,
  WorkflowIcon,
} from "lucide-react"
import { toast } from "sonner"
import {
  ConsolePage,
  ConsoleSearch,
} from "@/modules/dashboard/ui/components/console"
import {
  PageBar,
  ReportFilter,
  ReportQuiet,
} from "@/modules/dashboard/ui/components/report"
import { SkeletonRows } from "@/modules/dashboard/ui/components/report-skeleton"
import "@/modules/dashboard/ui/styles/report.css"
import { readableError } from "../lib/readable-error"
import { Object3D } from "@/modules/dashboard/ui/components/object-3d"
import "../styles/workflows-list.css"
import { CreateWithAiDialog } from "./create-with-ai-dialog"

type WorkflowRow = {
  id: Id<"workflows">
  name: string
  description: string | null
  updatedAt: number
  isActive: boolean
  publishedAt: number | null
}

type WorkflowStatus = "live" | "published" | "draft"

type StatusFilter = "all" | WorkflowStatus

const STATUS_LABEL: Record<WorkflowStatus, string> = {
  live: "Live",
  published: "Published",
  draft: "Draft",
}

/** What each status means for a visitor, in the owner's terms. */
const STATUS_HINT: Record<WorkflowStatus, string> = {
  live: "Answering new conversations",
  published: "Ready, not answering",
  draft: "Not published yet",
}

const FILTERS: Array<{ id: StatusFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "live", label: "Live" },
  { id: "published", label: "Published" },
  { id: "draft", label: "Drafts" },
]

const statusOf = (workflow: WorkflowRow): WorkflowStatus =>
  workflow.isActive ? "live" : workflow.publishedAt ? "published" : "draft"

export const WorkflowsListView = () => {
  const router = useRouter()
  const workflows = useQuery(api.private.workflows.list) as
    | WorkflowRow[]
    | undefined
  const renameWorkflow = useMutation(api.private.workflows.rename)
  const duplicateWorkflow = useMutation(api.private.workflows.duplicate)
  const removeWorkflow = useMutation(api.private.workflows.remove)
  const deactivateWorkflow = useMutation(api.private.workflows.deactivate)

  const [filter, setFilter] = useState<StatusFilter>("all")
  const [search, setSearch] = useState("")
  const [renaming, setRenaming] = useState<WorkflowRow | null>(null)
  const [renameValue, setRenameValue] = useState("")
  const [deleting, setDeleting] = useState<WorkflowRow | null>(null)
  const [busy, setBusy] = useState(false)

  const rows = useMemo(() => workflows ?? [], [workflows])
  const live = rows.find((workflow) => workflow.isActive) ?? null
  const counts = useMemo(() => {
    const next: Record<StatusFilter, number> = {
      all: rows.length,
      live: 0,
      published: 0,
      draft: 0,
    }

    for (const workflow of rows) {
      next[statusOf(workflow)] += 1
    }

    return next
  }, [rows])

  const query = search.trim().toLowerCase()
  const visible = rows.filter(
    (workflow) =>
      (filter === "all" || statusOf(workflow) === filter) &&
      (!query ||
        workflow.name.toLowerCase().includes(query) ||
        workflow.description?.toLowerCase().includes(query))
  )

  const handleRename = async () => {
    if (!renaming || busy || !renameValue.trim()) return

    setBusy(true)
    try {
      await renameWorkflow({ workflowId: renaming.id, name: renameValue })
      toast.success("Workflow renamed")
      setRenaming(null)
    } catch (error) {
      toast.error(readableError(error, "Could not rename that workflow."))
    } finally {
      setBusy(false)
    }
  }

  const handleDuplicate = async (workflow: WorkflowRow) => {
    if (busy) return

    setBusy(true)
    try {
      const copy = await duplicateWorkflow({ workflowId: workflow.id })
      toast.success(`${workflow.name} duplicated`)
      router.push(`/workflows/${copy.id as Id<"workflows">}`)
    } catch (error) {
      toast.error(readableError(error, "Could not duplicate that workflow."))
    } finally {
      setBusy(false)
    }
  }

  const handleTakeOffline = async (workflow: WorkflowRow) => {
    if (busy) return

    setBusy(true)
    try {
      await deactivateWorkflow({ workflowId: workflow.id })
      toast.success(`${workflow.name} is no longer answering conversations`)
    } catch (error) {
      toast.error(readableError(error, "Could not take that workflow offline."))
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async () => {
    if (!deleting || busy) return

    setBusy(true)
    try {
      await removeWorkflow({ workflowId: deleting.id })
      toast.success(`${deleting.name} deleted`)
      setDeleting(null)
    } catch (error) {
      toast.error(readableError(error, "Could not delete that workflow."))
    } finally {
      setBusy(false)
    }
  }

  const newWorkflowButton = (
    <Button asChild size="sm">
      <Link href="/workflows/new">
        <PlusIcon data-icon="inline-start" />
        New workflow
      </Link>
    </Button>
  )

  return (
    <ConsolePage width="wide">
      <div className="report flex flex-col gap-5">
        <PageBar
          actions={
            rows.length ? (
              <>
                <CreateWithAiDialog
                  trigger={
                    <Button size="sm" variant="outline">
                      <SparklesIcon data-icon="inline-start" />
                      Draft with AI
                    </Button>
                  }
                />
                {newWorkflowButton}
              </>
            ) : null
          }
          hint="Conversations you plan step by step: greet the visitor, offer buttons, collect details, hand over to your team. The published one answers every new chat in your widget."
          title="Workflows"
        />

        {workflows === undefined ? (
          <SkeletonRows count={4} />
        ) : rows.length === 0 ? (
          <section className="report-panel flex flex-col items-start gap-4 px-5 py-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <span className="workflows-medallion size-9" aria-hidden>
                <WorkflowIcon className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold">
                  Answer common questions with a flow you design
                </p>
                <p className="mt-1 max-w-[62ch] text-[0.8125rem] leading-relaxed text-muted-foreground">
                  Describe what should happen and the AI drafts the steps, or
                  start from a blank canvas.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Button asChild size="sm" variant="outline">
                <Link href="/workflows/new">
                  <PlusIcon data-icon="inline-start" />
                  Blank canvas
                </Link>
              </Button>
              <CreateWithAiDialog
                trigger={
                  <Button size="sm">
                    <SparklesIcon data-icon="inline-start" />
                    Describe it, AI drafts it
                  </Button>
                }
              />
            </div>
          </section>
        ) : (
          <section className="report-panel overflow-hidden">
            {/* What visitors get right now, before the list of everything. */}
            <div className="flex items-center gap-2.5 border-b border-[var(--console-hairline-soft)] bg-[color-mix(in_srgb,var(--muted)_35%,transparent)] px-4 py-2.5 text-[0.8125rem] sm:px-5">
              <span
                className="workflows-status-dot"
                data-status={live ? "live" : "draft"}
              />
              {live ? (
                <p className="min-w-0 truncate">
                  <span className="font-medium">{live.name}</span>{" "}
                  <span className="text-muted-foreground">
                    is answering new conversations.
                  </span>
                </p>
              ) : (
                <p className="min-w-0 truncate text-muted-foreground">
                  None of your workflows is answering yet. Your assistant
                  handles every chat on its own until you publish one.
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2 border-b border-[var(--console-hairline-soft)] px-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div
                aria-label="Filter workflows"
                className="report-filters"
                role="group"
              >
                {FILTERS.map(({ id, label }) => (
                  <ReportFilter
                    active={filter === id}
                    count={counts[id]}
                    key={id}
                    onClick={() => setFilter(id)}
                  >
                    {label}
                  </ReportFilter>
                ))}
              </div>
              <ConsoleSearch
                aria-label="Search workflows"
                className="mb-2 w-full sm:my-1.5 sm:w-64"
                onChange={setSearch}
                placeholder="Search workflows"
                value={search}
              />
            </div>

            <div className="hidden grid-cols-[2rem_minmax(0,1.6fr)_minmax(0,1fr)_9rem_6.5rem] items-center gap-x-4 border-b border-[var(--console-hairline-soft)] px-4 py-2 sm:px-5 lg:grid">
              <span />
              <span className="console-label">Name</span>
              <span className="console-label">Status</span>
              <span className="console-label">Last edited</span>
              <span />
            </div>

            {visible.length ? (
              <ul>
                {visible.map((workflow) => {
                  const status = statusOf(workflow)

                  return (
                    <li
                      className="workflows-row grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-2.5 sm:px-5 lg:grid-cols-[2rem_minmax(0,1.6fr)_minmax(0,1fr)_9rem_6.5rem]"
                      key={workflow.id}
                    >
                      {/* Live workflows are in colour; drafts stay clay until the
                          row is hovered, when the branch lights up node by node. */}
                      <Object3D
                        className="size-7"
                        muted={status !== "live"}
                        name="workflows"
                      />

                      <Link
                        className="workflows-row-link min-w-0"
                        href={`/workflows/${workflow.id}`}
                      >
                        <span className="block truncate text-[0.8125rem] font-medium text-foreground">
                          {workflow.name}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                          {workflow.description || "No description"}
                        </span>
                      </Link>

                      <p className="col-span-2 col-start-2 flex min-w-0 items-center gap-2 text-xs lg:col-span-1 lg:col-start-auto">
                        <span className="workflows-status-dot" data-status={status} />
                        <span
                          className={
                            status === "live"
                              ? "font-medium text-foreground"
                              : "text-muted-foreground"
                          }
                        >
                          {STATUS_LABEL[status]}
                        </span>
                        <span className="hidden truncate text-muted-foreground xl:inline">
                          · {STATUS_HINT[status]}
                        </span>
                      </p>

                      <p className="hidden text-xs text-muted-foreground lg:block">
                        {formatDistanceToNow(workflow.updatedAt, {
                          addSuffix: true,
                        })}
                      </p>

                      <div className="col-start-3 row-start-1 flex items-center justify-end gap-1 lg:col-start-auto lg:row-start-auto">
                        <Button asChild size="sm" variant="ghost">
                          <Link href={`/workflows/${workflow.id}`}>
                            <span className="hidden sm:inline">Open</span>
                            <span className="sr-only sm:hidden">
                              Open {workflow.name}
                            </span>
                            <ArrowUpRightIcon data-icon="inline-end" />
                          </Link>
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              aria-label={`More actions for ${workflow.name}`}
                              size="icon"
                              variant="ghost"
                            >
                              <MoreHorizontalIcon className="size-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => {
                                setRenaming(workflow)
                                setRenameValue(workflow.name)
                              }}
                            >
                              <PencilIcon className="size-4" />
                              Rename
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={busy}
                              onClick={() => void handleDuplicate(workflow)}
                            >
                              <CopyIcon className="size-4" />
                              Duplicate
                            </DropdownMenuItem>
                            {workflow.isActive ? (
                              <DropdownMenuItem
                                disabled={busy}
                                onClick={() => void handleTakeOffline(workflow)}
                              >
                                <PowerOffIcon className="size-4" />
                                Take offline
                              </DropdownMenuItem>
                            ) : null}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              disabled={workflow.isActive}
                              onClick={() => setDeleting(workflow)}
                              variant="destructive"
                            >
                              <TrashIcon className="size-4" />
                              {workflow.isActive
                                ? "Take offline to delete"
                                : "Delete"}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <ReportQuiet className="m-4 sm:m-5">
                {query
                  ? `No workflow matches “${search.trim()}”.`
                  : filter === "live"
                    ? "No workflow is live right now."
                    : filter === "published"
                      ? "No published workflow is waiting on the side."
                      : "No drafts. Everything here has been published."}{" "}
                <button
                  className="text-foreground underline underline-offset-4"
                  onClick={() => {
                    setFilter("all")
                    setSearch("")
                  }}
                  type="button"
                >
                  Show all
                </button>
              </ReportQuiet>
            )}
          </section>
        )}
      </div>

      <Dialog
        onOpenChange={(open) => !open && setRenaming(null)}
        open={renaming !== null}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename workflow</DialogTitle>
            <DialogDescription>
              Only your team sees this name. Visitors never do.
            </DialogDescription>
          </DialogHeader>
          <Input
            autoFocus
            onChange={(event) => setRenameValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void handleRename()
            }}
            placeholder="Workflow name"
            value={renameValue}
          />
          <DialogFooter>
            <Button onClick={() => setRenaming(null)} variant="outline">
              Cancel
            </Button>
            <Button
              disabled={busy || !renameValue.trim()}
              onClick={() => void handleRename()}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        onOpenChange={(open) => !open && setDeleting(null)}
        open={deleting !== null}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {deleting?.name}?</DialogTitle>
            <DialogDescription>
              This removes the workflow with its replays and traffic numbers.
              Conversations it already had stay in your inbox. It cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setDeleting(null)} variant="outline">
              Cancel
            </Button>
            <Button
              disabled={busy}
              onClick={() => void handleDelete()}
              variant="destructive"
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ConsolePage>
  )
}
