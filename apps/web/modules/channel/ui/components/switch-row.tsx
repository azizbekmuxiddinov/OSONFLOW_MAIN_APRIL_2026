import type { ReactNode } from "react"

/** A thing that works by itself once it is on, and what it does. */
export const SwitchRow = ({
  title,
  hint,
  children,
}: {
  title: string
  hint: string
  /** The switch itself. */
  children: ReactNode
}) => (
  <div className="flex items-start justify-between gap-5 border-t border-[var(--console-hairline-soft)] px-5 py-4 sm:px-6">
    <div className="min-w-0">
      <h3 className="text-[0.9375rem] leading-snug font-semibold">{title}</h3>
      <p className="mt-0.5 max-w-[56ch] text-[0.8125rem] leading-relaxed text-muted-foreground">
        {hint}
      </p>
    </div>
    <span className="mt-0.5 shrink-0">{children}</span>
  </div>
)
