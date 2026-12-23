"use client"

import * as React from "react"
import {
  ArrowLeftRightIcon,
  ArrowRightIcon,
  AtSignIcon,
  AudioLinesIcon,
  BellIcon,
  BellRingIcon,
  BookOpenIcon,
  BotIcon,
  BracesIcon,
  BrainCircuitIcon,
  BrainIcon,
  Building2Icon,
  CompassIcon,
  CalendarClockIcon,
  CalendarIcon,
  ChartColumnBigIcon,
  CircleCheckIcon,
  CircleDotIcon,
  CircleHelpIcon,
  CircleUserIcon,
  CreditCardIcon,
  FileTextIcon,
  FileUpIcon,
  FlagIcon,
  GitBranchIcon,
  GlobeIcon,
  GraduationCapIcon,
  HandIcon,
  HouseIcon,
  InboxIcon,
  KeyRoundIcon,
  LayoutGridIcon,
  LibraryIcon,
  LightbulbIcon,
  MailIcon,
  MegaphoneIcon,
  MessageCircleIcon,
  MessagesSquareIcon,
  MicIcon,
  MonitorSmartphoneIcon,
  MoonIcon,
  MousePointerClickIcon,
  PaletteIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
  PenLineIcon,
  PhoneIcon,
  PlayIcon,
  SearchIcon,
  SendIcon,
  SettingsIcon,
  ShieldCheckIcon,
  SparklesIcon,
  SunIcon,
  TypeIcon,
  UserPlusIcon,
  UserRoundXIcon,
  UsersIcon,
  WandSparklesIcon,
  WorkflowIcon,
  WrenchIcon,
} from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"

/**
 * The dashboard's 3D objects. Each one is modelled and lit in Blender (one
 * studio, one palette: the logo's ultramarine, linen, slate ink) and exported
 * as a 16-frame strip of its hover motion — the gear turns, the bell rings,
 * the letter rises out of the tray. `public/dashboard-3d/<name>.webp` is the
 * strip (128px frames), `public/dashboard-3d/hero/<name>.webp` a 384px still
 * for empty states. The Blender source is in `scripts/dashboard-3d/`.
 */
export const OBJECT_NAMES = [
  "account",
  "analytics",
  "answers",
  "arrow",
  "bell",
  "billing",
  "bot",
  "bulb",
  "calendar",
  "channels",
  "contacts",
  "cursor",
  "developers",
  "doc",
  "followups",
  "home",
  "inbox",
  "integrations",
  "key",
  "knowledge",
  "language",
  "leads",
  "magic",
  "mail",
  "memory",
  "mic",
  "mine",
  "moon",
  "open",
  "organization",
  "palette",
  "panel",
  "phone",
  "priority",
  "resolved",
  "search",
  "send",
  "settings",
  "shield",
  "sparkles",
  "sun",
  "text",
  "tools",
  "transfer",
  "unassigned",
  "waiting",
  "widget",
  "workflows",
] as const

export type ObjectName = (typeof OBJECT_NAMES)[number]

const FRAMES = 16
const IN_MS = 460
const OUT_MS = 340

/** The lucide glyph each object stands in for, so callers keep passing icons. */
const FROM_LUCIDE = new Map<unknown, ObjectName>([
  [HouseIcon, "home"],
  [InboxIcon, "inbox"],
  [SparklesIcon, "sparkles"],
  [UsersIcon, "contacts"],
  [ChartColumnBigIcon, "analytics"],
  [MonitorSmartphoneIcon, "channels"],
  [SettingsIcon, "settings"],
  [SearchIcon, "search"],
  [CircleDotIcon, "open"],
  [HandIcon, "waiting"],
  [AtSignIcon, "mine"],
  [UserRoundXIcon, "unassigned"],
  [CircleCheckIcon, "resolved"],
  [GitBranchIcon, "workflows"],
  [WorkflowIcon, "workflows"],
  [FlagIcon, "priority"],
  [PhoneIcon, "phone"],
  [MegaphoneIcon, "followups"],
  [BookOpenIcon, "knowledge"],
  [LibraryIcon, "knowledge"],
  [GraduationCapIcon, "answers"],
  [WandSparklesIcon, "magic"],
  [CompassIcon, "magic"],
  [WrenchIcon, "tools"],
  [UserPlusIcon, "leads"],
  [BrainIcon, "memory"],
  [PaletteIcon, "palette"],
  [MessagesSquareIcon, "widget"],
  [MessageCircleIcon, "widget"],
  [LayoutGridIcon, "integrations"],
  [BellRingIcon, "bell"],
  [BellIcon, "bell"],
  [Building2Icon, "organization"],
  [CreditCardIcon, "billing"],
  [ArrowLeftRightIcon, "transfer"],
  [BracesIcon, "developers"],
  [CircleUserIcon, "account"],
  [SunIcon, "sun"],
  [MoonIcon, "moon"],
  [PanelLeftOpenIcon, "panel"],
  [PanelLeftCloseIcon, "panel"],
  [ArrowRightIcon, "arrow"],
  [GlobeIcon, "language"],
  [ShieldCheckIcon, "shield"],
  [SendIcon, "send"],
  [MailIcon, "mail"],
  [CalendarIcon, "calendar"],
  [CalendarClockIcon, "calendar"],
  [KeyRoundIcon, "key"],
  [MicIcon, "mic"],
  [LightbulbIcon, "bulb"],
  [BotIcon, "bot"],
  [BrainCircuitIcon, "bot"],
  [AudioLinesIcon, "mic"],
  [TypeIcon, "text"],
  [MousePointerClickIcon, "cursor"],
  [FileTextIcon, "doc"],
  [FileUpIcon, "doc"],
  [PenLineIcon, "text"],
  [PlayIcon, "bot"],
  [CircleHelpIcon, "bulb"],
])

export const objectForIcon = (icon: unknown): ObjectName | undefined =>
  FROM_LUCIDE.get(icon)

const HOST_SELECTOR =
  "a,button,[role=menuitem],[role=option],[cmdk-item],[data-object-host]"

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches

/**
 * One object at icon size. It plays its motion while the link, button or menu
 * row it sits in is hovered, focused or keyboard-selected, and plays it back
 * when that ends — interruptible, from whatever frame it is on.
 */
export const Object3D = ({
  name,
  className,
  muted = false,
  playing,
  greet = false,
  label,
}: {
  name: ObjectName
  className?: string
  /** Clay grey until its host is hovered — for inactive navigation. */
  muted?: boolean
  /** Drive the motion from outside instead of from the host's hover. */
  playing?: boolean
  /** Play the motion once when it first appears, then settle. */
  greet?: boolean
  label?: string
}) => {
  const ref = React.useRef<HTMLSpanElement>(null)
  const goRef = React.useRef<(target: number) => void>(() => {})
  // Whether the motion is driven by `playing` or by the host; the value of
  // `playing` itself must not restart the effect, or progress would reset.
  const controlled = playing !== undefined

  React.useEffect(() => {
    const el = ref.current
    if (!el) return

    let progress = 0
    let target = 0
    let frame = 0
    let last = 0

    const draw = () => {
      const index = Math.round(progress * (FRAMES - 1))
      el.style.backgroundPositionX = `${(index / (FRAMES - 1)) * 100}%`
    }

    const tick = (now: number) => {
      const dt = last ? Math.min(now - last, 48) : 16
      last = now
      const forward = target > progress
      const step = dt / (forward ? IN_MS : OUT_MS)
      progress = forward
        ? Math.min(target, progress + step)
        : Math.max(target, progress - step)
      draw()
      if (progress !== target) {
        frame = requestAnimationFrame(tick)
      } else {
        frame = 0
        last = 0
      }
    }

    const go = (next: number) => {
      el.toggleAttribute("data-hot", next > 0)
      if (prefersReducedMotion()) return
      target = next
      if (!frame) {
        last = 0
        frame = requestAnimationFrame(tick)
      }
    }
    goRef.current = go

    let greetTimer: ReturnType<typeof setTimeout> | undefined
    if (greet) {
      greetTimer = setTimeout(() => {
        go(1)
        greetTimer = setTimeout(() => {
          if (!el.parentElement?.matches(":hover")) go(0)
        }, IN_MS + 260)
      }, 240)
    }

    if (controlled) {
      return () => {
        clearTimeout(greetTimer)
        cancelAnimationFrame(frame)
      }
    }

    const host = (el.parentElement?.closest(HOST_SELECTOR) ??
      el.parentElement) as HTMLElement | null
    if (!host) return

    const on = () => go(1)
    const off = () => {
      if (!host.matches(":focus-visible") && host.dataset.selected !== "true") {
        go(0)
      }
    }
    const offFocus = () => {
      if (!host.matches(":hover")) go(0)
    }

    host.addEventListener("pointerenter", on)
    host.addEventListener("pointerleave", off)
    host.addEventListener("focusin", on)
    host.addEventListener("focusout", offFocus)

    // ⌘K and menus move a highlight with the keyboard rather than the pointer.
    const observer = new MutationObserver(() => {
      const selected =
        host.dataset.selected === "true" || host.hasAttribute("data-highlighted")
      if (selected) go(1)
      else if (!host.matches(":hover")) go(0)
    })
    observer.observe(host, {
      attributes: true,
      attributeFilter: ["data-selected", "data-highlighted"],
    })

    return () => {
      clearTimeout(greetTimer)
      cancelAnimationFrame(frame)
      observer.disconnect()
      host.removeEventListener("pointerenter", on)
      host.removeEventListener("pointerleave", off)
      host.removeEventListener("focusin", on)
      host.removeEventListener("focusout", offFocus)
    }
  }, [controlled, greet])

  React.useEffect(() => {
    if (playing !== undefined) goRef.current(playing ? 1 : 0)
  }, [playing])

  return (
    <span
      aria-hidden={label ? undefined : true}
      aria-label={label}
      className={cn("object-3d size-5", className)}
      data-muted={muted ? "" : undefined}
      ref={ref}
      role={label ? "img" : undefined}
      style={{ backgroundImage: `url(/dashboard-3d/${name}.webp)` }}
    />
  )
}

/**
 * A lucide icon, or its 3D object when there is one. Drop-in for places that
 * receive an icon component from their caller.
 */
export const DashIcon = ({
  icon: Icon,
  className,
  muted,
  playing,
  strokeWidth,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>
  className?: string
  muted?: boolean
  playing?: boolean
  strokeWidth?: number
}) => {
  const name = objectForIcon(Icon)
  if (name) {
    return (
      <Object3D className={className} muted={muted} name={name} playing={playing} />
    )
  }
  return <Icon className={className} strokeWidth={strokeWidth} />
}

/**
 * A large still of an object, for empty states and intro sheets. It rises in
 * once and then leans toward the pointer while it is over the surrounding
 * panel, so the object reads as something in the room rather than a picture.
 */
export const Object3DHero = ({
  name,
  className,
}: {
  name: ObjectName
  className?: string
}) => {
  const ref = React.useRef<HTMLSpanElement>(null)

  React.useEffect(() => {
    const el = ref.current
    const stage = el?.parentElement?.parentElement
    if (!el || !stage || prefersReducedMotion()) return

    let frame = 0
    const move = (event: PointerEvent) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const box = el.getBoundingClientRect()
        const dx = (event.clientX - (box.left + box.width / 2)) / window.innerWidth
        const dy = (event.clientY - (box.top + box.height / 2)) / window.innerHeight
        el.style.setProperty("--tilt-x", `${(-dy * 14).toFixed(2)}deg`)
        el.style.setProperty("--tilt-y", `${(dx * 18).toFixed(2)}deg`)
      })
    }
    const leave = () => {
      cancelAnimationFrame(frame)
      el.style.setProperty("--tilt-x", "0deg")
      el.style.setProperty("--tilt-y", "0deg")
    }
    stage.addEventListener("pointermove", move)
    stage.addEventListener("pointerleave", leave)
    return () => {
      cancelAnimationFrame(frame)
      stage.removeEventListener("pointermove", move)
      stage.removeEventListener("pointerleave", leave)
    }
  }, [])

  return (
    <span aria-hidden className={cn("object-3d-hero size-24", className)} ref={ref}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static, pre-sized art */}
      <img alt="" decoding="async" draggable={false} src={`/dashboard-3d/hero/${name}.webp`} />
    </span>
  )
}

/** The hero for a lucide icon, or nothing when it has no object. */
export const heroForIcon = (icon: unknown, className?: string) => {
  const name = objectForIcon(icon)
  return name ? <Object3DHero className={className} name={name} /> : null
}
