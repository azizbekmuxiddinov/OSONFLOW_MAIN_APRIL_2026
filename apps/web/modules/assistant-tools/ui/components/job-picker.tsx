"use client"

import { Checkbox } from "@workspace/ui/components/checkbox"

import type { ToolJob } from "../../catalog"
import { CustomerSays } from "./tools-primitives"

/**
 * What the assistant could do in an app. Each line shows the kind of message
 * that sets it off, which explains it better than a description would.
 */
export const JobPicker = ({
  jobs,
  selected,
  added,
  single = false,
  onChange,
}: {
  jobs: ToolJob[]
  selected: string[]
  /** Jobs this app already does. They can be added again. */
  added: Set<string>
  /** Only one at a time, for jobs that share no setup. */
  single?: boolean
  onChange: (selected: string[]) => void
}) => {
  if (jobs.length === 1) {
    const job = jobs[0]!

    return (
      <div className="tools-job" data-only>
        <span className="min-w-0 flex-1">
          <span className="tools-job-title">{job.title}</span>
          <CustomerSays>{job.say}</CustomerSays>
          {job.note ? <span className="tools-job-note">{job.note}</span> : null}
        </span>
      </div>
    )
  }

  return (
    <div className="tools-jobs">
      {jobs.map((job) => {
        const isSelected = selected.includes(job.id)

        return (
          <label
            className="tools-job"
            data-selected={isSelected || undefined}
            key={job.id}
          >
            <Checkbox
              checked={isSelected}
              className={single ? "rounded-full" : undefined}
              onCheckedChange={() =>
                onChange(
                  single
                    ? [job.id]
                    : isSelected
                      ? selected.filter((id) => id !== job.id)
                      : [...selected, job.id]
                )
              }
            />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className="tools-job-title">{job.title}</span>
                {added.has(job.id) ? (
                  <span className="tools-tag">Added</span>
                ) : null}
              </span>
              <CustomerSays>{job.say}</CustomerSays>
              {job.note ? (
                <span className="tools-job-note">{job.note}</span>
              ) : null}
            </span>
          </label>
        )
      })}
    </div>
  )
}
