"use client"

import { Button } from "@workspace/ui/components/button"
import { TriangleAlertIcon } from "lucide-react"
import { useEffect } from "react"

const DashboardError = ({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) => {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    // Drawn like every other empty pane in the dashboard: no card, just the
    // mark, two lines and the way out, on the page panel itself.
    <div className="flex h-full w-full items-center justify-center bg-background p-6">
      <div className="flex max-w-[26rem] flex-col items-center text-center">
        <span className="dash-empty-mark">
          <TriangleAlertIcon className="size-5" />
        </span>
        <p className="mt-5 text-[0.9375rem] font-semibold tracking-[-0.01em] text-foreground">
          This page couldn’t load
        </p>
        <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-muted-foreground">
          Reload to try again, or go back.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Button onClick={reset} size="sm">
            Reload
          </Button>
          <Button
            onClick={() => window.history.back()}
            size="sm"
            variant="outline"
          >
            Back
          </Button>
        </div>
      </div>
    </div>
  )
}

export default DashboardError
