import { CheckIcon } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"

const OWNER = {
  escalated: { label: "Waiting for you", className: "bg-[var(--wait)]" },
  unresolved: { label: "Open", className: "bg-[var(--brand)]" },
} as const

/**
 * Who has the conversation, in a list row: yellow when it waits for your team,
 * ultramarine while the assistant is on it, a plain check once it is closed.
 */
export const ConversationOwnerMark = ({
  status,
  className,
}: {
  status: "unresolved" | "escalated" | "resolved"
  className?: string
}) => {
  const owner = status === "resolved" ? null : OWNER[status]

  return (
    <span
      className={cn(
        "flex size-4 shrink-0 items-center justify-center",
        className
      )}
      title={owner?.label ?? "Resolved"}
    >
      {owner ? (
        <span className={cn("size-2.5 rounded-full", owner.className)} />
      ) : (
        <CheckIcon
          className="size-3.5 text-muted-foreground/70"
          strokeWidth={2.4}
        />
      )}
      <span className="sr-only">{owner?.label ?? "Resolved"}</span>
    </span>
  )
}
