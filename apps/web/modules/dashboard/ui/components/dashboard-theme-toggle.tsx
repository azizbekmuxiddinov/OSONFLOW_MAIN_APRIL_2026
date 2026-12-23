"use client"

import * as React from "react"
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react"
import { useTheme } from "next-themes"

import { Hint } from "@workspace/ui/components/hint"
import { SidebarMenuButton } from "@workspace/ui/components/sidebar"

import { Object3D } from "./object-3d"

type DashboardThemeToggleProps = {
  sidebar?: boolean
  /** A named row for the dashboard's full sidebar. */
  labelled?: boolean
}

export const DashboardThemeToggle = ({
  sidebar = false,
  labelled = false,
}: DashboardThemeToggleProps) => {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)

  React.useEffect(() => {
    setMounted(true)
  }, [])

  const nextTheme = resolvedTheme === "dark" ? "light" : "dark"
  const label = mounted
    ? nextTheme === "dark"
      ? "Dark mode"
      : "Light mode"
    : "Theme"

  const icon = sidebar ? (
    !mounted ? (
      <MonitorIcon className="size-[18px]" strokeWidth={1.8} />
    ) : nextTheme === "dark" ? (
      <MoonIcon className="size-[18px]" strokeWidth={1.8} />
    ) : (
      <SunIcon className="size-[18px]" strokeWidth={1.8} />
    )
  ) : (
    <Object3D
      className="size-5"
      muted
      name={mounted && nextTheme === "light" ? "sun" : "moon"}
    />
  )

  const handleToggle = () => {
    if (!mounted) return
    setTheme(nextTheme)
  }

  if (labelled) {
    return (
      <button
        aria-label={`Switch to ${label.toLowerCase()}`}
        className="dash-nav-item relative flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[13.5px] text-foreground/75 hover:bg-[var(--canvas-strong)] hover:text-foreground"
        onClick={handleToggle}
        type="button"
      >
        <span className="dash-theme-icon" key={mounted ? nextTheme : "idle"}>
          {icon}
        </span>
        <span className="flex-1 truncate">{label}</span>
      </button>
    )
  }

  if (sidebar) {
    return (
      <SidebarMenuButton
        type="button"
        tooltip={label}
        onClick={handleToggle}
        className="h-8 rounded-md border-0 bg-transparent px-2 text-[13px] text-sidebar-foreground/80 group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0 hover:bg-sidebar-accent/70 group-data-[collapsible=icon]:[&>span]:hidden"
        aria-label={`Switch to ${label.toLowerCase()}`}
        title={`Switch to ${label.toLowerCase()}`}
      >
        {icon}
        <span>{label}</span>
      </SidebarMenuButton>
    )
  }

  return (
    <Hint side="right" text={label}>
      <button
        aria-label={`Switch to ${label.toLowerCase()}`}
        className="dash-rail-item flex size-9 items-center justify-center rounded-[10px] text-muted-foreground hover:bg-[var(--canvas-strong)] hover:text-foreground"
        onClick={handleToggle}
        type="button"
      >
        {/* The icon turns as it swaps, so the change reads as one gesture. */}
        <span className="dash-theme-icon" key={mounted ? nextTheme : "idle"}>
          {icon}
        </span>
      </button>
    </Hint>
  )
}
