"use client"

import { cn } from "@workspace/ui/lib/utils"
import { ChevronRightIcon } from "lucide-react"
import type * as React from "react"

/** The small layout pieces the Tools tab is put together from. */

/** What a customer might write, in the pink that means "customer" everywhere. */
export const CustomerSays = ({
  children,
  className,
}: {
  children: string
  className?: string
}) => (
  <span className={cn("tools-says", className)}>
    <span className="sr-only">For example, a customer writes:</span>
    <span>{children}</span>
  </span>
)

export const Callout = ({
  tone = "attention",
  children,
  className,
}: {
  tone?: "attention" | "error" | "good"
  children: React.ReactNode
  className?: string
}) => (
  <div
    className={cn("tools-callout", className)}
    data-tone={tone}
    role={tone === "error" ? "alert" : undefined}
  >
    {children}
  </div>
)

/** Keeps the technical and the rarely needed out of sight until asked for. */
export const Disclosure = ({
  summary,
  children,
  defaultOpen = false,
  className,
}: {
  summary: React.ReactNode
  children: React.ReactNode
  defaultOpen?: boolean
  className?: string
}) => (
  <details className={cn("tools-disclosure", className)} open={defaultOpen}>
    <summary>
      <ChevronRightIcon aria-hidden />
      <span>{summary}</span>
    </summary>
    <div className="pt-1 pb-4">{children}</div>
  </details>
)

/** A titled part of the side panel. */
export const PanelPart = ({
  title,
  hint,
  aside,
  children,
  className,
}: {
  title: string
  hint?: string
  aside?: React.ReactNode
  children?: React.ReactNode
  className?: string
}) => (
  <section className={cn("tools-part", className)}>
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h3 className="tools-part-title">{title}</h3>
        {hint ? <p className="tools-hint mt-0.5">{hint}</p> : null}
      </div>
      {aside}
    </div>
    {children ? <div className="mt-4">{children}</div> : null}
  </section>
)

/** A label on the left, its switch on the right. */
export const SwitchRow = ({
  label,
  hint,
  htmlFor,
  control,
}: {
  label: string
  hint?: string
  htmlFor: string
  control: React.ReactNode
}) => (
  <div className="tools-switch-row">
    <label className="min-w-0 flex-1 cursor-pointer" htmlFor={htmlFor}>
      <span className="block text-sm font-medium text-foreground">{label}</span>
      {hint ? <span className="tools-hint block">{hint}</span> : null}
    </label>
    {control}
  </div>
)
