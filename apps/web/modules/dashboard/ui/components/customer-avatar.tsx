import { cn } from "@workspace/ui/lib/utils"

/** Up to two letters: first and last word of a name, or a handle's start. */
const initialsOf = (name: string) => {
  const parts = name.replace(/^@/, "").split(/[\s@._-]+/).filter(Boolean)
  const letters =
    parts.length >= 2
      ? [parts[0]!, parts[1]!].map((part) => Array.from(part)[0]).join("")
      : Array.from(parts[0] ?? "?").slice(0, 2).join("")

  return letters.toUpperCase()
}

/**
 * A customer, wherever one appears in the dashboard: their picture when the
 * channel gives us one, otherwise their initials on the customer pink.
 */
export const CustomerAvatar = ({
  name,
  size = 32,
  imageUrl,
  badgeImageUrl,
  className,
}: {
  name: string | undefined
  size?: number
  imageUrl?: string
  /** A small flag in the corner. */
  badgeImageUrl?: string
  className?: string
}) => {
  const badgeSize = Math.round(size * 0.44)

  return (
    <span
      aria-hidden
      className={cn("relative inline-flex shrink-0", className)}
      style={{ width: size, height: size }}
      translate="no"
    >
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote, unknown hosts
        <img
          alt=""
          className="size-full rounded-full object-cover"
          height={size}
          src={imageUrl}
          width={size}
        />
      ) : (
        <span
          className="flex size-full items-center justify-center rounded-full bg-[var(--ask)] leading-none font-semibold text-[#15122b]"
          style={{ fontSize: Math.max(9, Math.round(size * 0.36)) }}
        >
          {initialsOf(name?.trim() || "?")}
        </span>
      )}
      {badgeImageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- small static flag
        <img
          alt=""
          className="absolute -right-0.5 -bottom-0.5 rounded-full border-2 border-background bg-background object-cover"
          height={badgeSize}
          src={badgeImageUrl}
          style={{ width: badgeSize, height: badgeSize }}
          width={badgeSize}
        />
      ) : null}
    </span>
  )
}
