import { cn } from "@workspace/ui/lib/utils"
import Image from "next/image"

import type { ToolApp } from "../../catalog"

/**
 * An app's own logo on a white tile. The tile stays white in dark mode, since
 * several of the marks are black.
 */
export const AppLogo = ({
  app,
  size = "md",
  className,
}: {
  app: ToolApp
  size?: "xs" | "md" | "lg" | "xl"
  className?: string
}) => {
  const Icon = app.icon

  return (
    <span aria-hidden className={cn("app-logo", className)} data-size={size}>
      {app.logo ? (
        <Image
          alt=""
          height={40}
          src={app.logo.startsWith("/") ? app.logo : `/tools/${app.logo}`}
          unoptimized
          width={40}
        />
      ) : Icon ? (
        <Icon />
      ) : null}
    </span>
  )
}
