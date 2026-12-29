"use client"

import Link from "next/link"
import { Button } from "@workspace/ui/components/button"
import { PlusIcon, SparklesIcon } from "lucide-react"

import { ConsolePage } from "@/modules/dashboard/ui/components/console"
import { PageBar } from "@/modules/dashboard/ui/components/report"
import "@/modules/dashboard/ui/styles/report.css"
import { CreateWithAiDialog } from "./create-with-ai-dialog"
import { ReadyMadeFlows } from "./ready-made-flows"

/** The two other ways to begin, next to the ready-made flows. */
export const OtherWaysToStart = () => (
  <>
    <CreateWithAiDialog
      trigger={
        <Button size="sm" variant="outline">
          <SparklesIcon data-icon="inline-start" />
          Draft with AI
        </Button>
      }
    />
    <Button asChild size="sm" variant="outline">
      <Link href="/workflows/new/blank">
        <PlusIcon data-icon="inline-start" />
        Blank canvas
      </Link>
    </Button>
  </>
)

export const NewWorkflowView = () => (
  <ConsolePage width="wide">
    <div className="report flex flex-col gap-5">
      <PageBar
        actions={<OtherWaysToStart />}
        hint="Pick a ready-made flow and change anything you like. Customers see nothing until you publish it."
        title="New workflow"
      />
      <section className="report-panel overflow-hidden">
        <ReadyMadeFlows />
      </section>
    </div>
  </ConsolePage>
)
