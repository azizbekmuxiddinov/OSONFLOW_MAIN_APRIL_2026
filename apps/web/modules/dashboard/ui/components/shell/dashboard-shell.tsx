"use client"

import {
  OrganizationSwitcher,
  UserButton,
  useAuth,
  useOrganization,
} from "@clerk/nextjs"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import { AnimatePresence, MotionConfig, motion } from "framer-motion"
import { useMutation, useQuery } from "convex/react"
import { api } from "@workspace/backend/_generated/api"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsUpDownIcon,
  MenuIcon,
  PanelLeftCloseIcon,
  PanelLeftOpenIcon,
} from "lucide-react"

import { Hint } from "@workspace/ui/components/hint"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { cn } from "@workspace/ui/lib/utils"

import { LanguageSwitcher } from "@/components/i18n/language-switcher"
import {
  LANGUAGE_LABELS,
  SUPPORTED_LANGUAGES,
  useLanguage,
} from "@/lib/i18n/language-provider"
import type { Language } from "@/lib/i18n/translations"
import { useConversationView } from "../../hooks/use-conversation-view"
import { DashboardThemeToggle } from "../dashboard-theme-toggle"
import { DashIcon, Object3D } from "../object-3d"
import { AttentionMenu } from "./attention-menu"
import { CommandMenu } from "./command-menu"
import { ShortcutsDialog } from "./shortcuts-dialog"
import {
  GO_TO_SHORTCUTS,
  NAV_AREAS,
  areaForPath,
  type NavArea,
  type NavItem,
} from "./navigation"
import { recordRecentPage } from "./recent-pages"

/** How long after "G" the second key still counts as a go-to shortcut. */
const GO_TO_WINDOW_MS = 1200

/** One easing and one spring for everything the shell moves. */
const EASE_OUT = [0.16, 1, 0.3, 1] as const
const PILL_SPRING = {
  type: "spring",
  stiffness: 520,
  damping: 42,
  mass: 0.8,
} as const

/**
 * The dashboard frame: a sidebar that names every area (Vercel-style, opening
 * an area slides to its pages) on the warm canvas, and the page itself in a
 * panel floating beside it. Collapsed, the sidebar is a narrow icon rail.
 */

const NAV_EVENT = "osonflow-nav-change"

const subscribeToNav = (onChange: () => void) => {
  window.addEventListener(NAV_EVENT, onChange)
  window.addEventListener("storage", onChange)
  return () => {
    window.removeEventListener(NAV_EVENT, onChange)
    window.removeEventListener("storage", onChange)
  }
}

// Whether the full sidebar (every area named, the current one's pages nested
// under it) is shown instead of the icon rail. On unless the owner collapses it.
const EXPANDED_STORAGE_KEY = "osonflow-nav-expanded"
let expandedFallback = true

const readNavExpanded = () => {
  try {
    const stored = window.localStorage.getItem(EXPANDED_STORAGE_KEY)
    return stored === null ? expandedFallback : stored === "true"
  } catch {
    return expandedFallback
  }
}

const writeNavExpanded = (expanded: boolean) => {
  expandedFallback = expanded
  try {
    window.localStorage.setItem(EXPANDED_STORAGE_KEY, String(expanded))
  } catch {
    // Storage can be blocked; the choice then lasts until the page reloads.
  }
  window.dispatchEvent(new Event(NAV_EVENT))
}


const organizationSwitcherAppearance = {
  elements: {
    rootBox: "flex! justify-center!",
    organizationSwitcherTrigger:
      "p-1! rounded-lg! hover:bg-[var(--canvas-strong)]! focus:shadow-none!",
    organizationPreview: "gap-0!",
    organizationPreviewTextContainer: "hidden!",
    organizationSwitcherTriggerIcon: "hidden!",
    avatarBox: "size-7! rounded-lg!",
  },
}

const sheetOrganizationSwitcherAppearance = {
  elements: {
    rootBox: "w-full!",
    organizationSwitcherTrigger: "w-full! justify-start! px-2! py-1.5!",
    avatarBox: "size-6! rounded-md!",
  },
}

const userButtonAppearance = {
  elements: {
    avatarBox: "size-7!",
  },
}

/** Pages that need the whole width: the workflow canvas. */
const isFullBleed = (pathname: string) =>
  /^\/workflows\/(?!$)[^/]+/.test(pathname)

export const DashboardShell = ({ children }: { children: React.ReactNode }) => {
  const pathname = usePathname()
  const router = useRouter()
  const { setView } = useConversationView()
  const area = areaForPath(pathname)
  const { isLoaded, orgId } = useAuth()
  const hasOrganization = isLoaded && Boolean(orgId)

  const isNavExpanded = useSyncExternalStore(
    subscribeToNav,
    readNavExpanded,
    () => true
  )
  const expandNav = useCallback(() => writeNavExpanded(true), [])
  const collapseNav = useCallback(() => writeNavExpanded(false), [])

  // ⌘K / Ctrl+K opens search and actions from anywhere in the dashboard.
  // "?" shows every shortcut. "G" then a letter jumps to a page.
  const [isCommandOpen, setIsCommandOpen] = useState(false)
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false)
  const goToArmedAt = useRef(0)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setIsCommandOpen((open) => !open)
        return
      }

      const target = event.target as HTMLElement | null
      const isTyping =
        target?.isContentEditable ||
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT"

      if (isTyping || event.metaKey || event.ctrlKey || event.altKey) {
        goToArmedAt.current = 0
        return
      }

      if (event.key === "?") {
        event.preventDefault()
        setIsShortcutsOpen(true)
        return
      }

      // With a dialog or menu open, letters belong to it, not to navigation.
      if (document.querySelector('[role="dialog"], [role="menu"]')) {
        goToArmedAt.current = 0
        return
      }

      const key = event.key.toLowerCase()
      const isArmed = Date.now() - goToArmedAt.current < GO_TO_WINDOW_MS
      goToArmedAt.current = 0

      if (isArmed) {
        const destination = GO_TO_SHORTCUTS.find((item) => item.key === key)
        if (destination) {
          // The page's own single-key shortcuts (J/K in the inbox) must not
          // also fire for the second key of this one.
          event.preventDefault()
          event.stopPropagation()
          if (destination.view) {
            setView(destination.view)
          }
          router.push(destination.url)
        }
        return
      }

      if (key === "g" && !event.shiftKey) {
        goToArmedAt.current = Date.now()
      }
    }

    // Capture, so this runs before any page-level key handlers.
    window.addEventListener("keydown", onKeyDown, true)
    return () => window.removeEventListener("keydown", onKeyDown, true)
    // `setView` only wraps stable atom setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router])

  // Remember the pages this browser visits, for "Recent" in the command menu.
  useEffect(() => {
    recordRecentPage(pathname)
  }, [pathname])

  // The phone menu closes whenever the page changes.
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false)
  const [menuPathname, setMenuPathname] = useState(pathname)
  if (menuPathname !== pathname) {
    setMenuPathname(pathname)
    setIsMobileNavOpen(false)
  }

  // ── counts shown on the rail and in the area sidebars ──────────────────
  const conversationUnread = useQuery(
    api.private.conversations.getUnreadSummary,
    hasOrganization ? {} : "skip"
  )
  const voiceUnread = useQuery(
    api.private.aiConversations.getUnreadSummary,
    hasOrganization ? {} : "skip"
  )
  const onboarding = useQuery(
    api.private.onboarding.getStatus,
    hasOrganization ? {} : "skip"
  )
  const learning = useQuery(
    api.private.learning.counts,
    hasOrganization ? {} : "skip"
  )
  const markConversationsRead = useMutation(
    api.private.conversations.markAllAsRead
  )
  const markVoiceRead = useMutation(api.private.aiConversations.markAllAsRead)

  const conversationUnreadCount =
    conversationUnread?.unreadConversationCount ?? 0
  const voiceUnreadCount = voiceUnread?.unreadConversationCount ?? 0
  const answersWaiting =
    (learning?.suggested ?? 0) + (learning?.needsAnswer ?? 0)

  // Opening a list counts as having seen what was new in it.
  useEffect(() => {
    if (!hasOrganization) {
      return
    }

    if (pathname.startsWith("/conversations") && conversationUnreadCount > 0) {
      void markConversationsRead({})
    }

    if (pathname.startsWith("/ai-conversations") && voiceUnreadCount > 0) {
      void markVoiceRead({})
    }
  }, [
    conversationUnreadCount,
    hasOrganization,
    markConversationsRead,
    markVoiceRead,
    pathname,
    voiceUnreadCount,
  ])

  // Unread messages show in the browser tab too — "(3) Home | Osonflow" — so
  // they are noticed while the owner is working in another tab. The page
  // title changes on every navigation, so the count is re-applied whenever
  // the title does.
  const unreadTotal = conversationUnreadCount + voiceUnreadCount
  useEffect(() => {
    const withoutCount = (title: string) => title.replace(/^\(\d+\+?\) /, "")
    const apply = () => {
      const base = withoutCount(document.title)
      const next =
        unreadTotal > 0
          ? `(${unreadTotal > 99 ? "99+" : unreadTotal}) ${base}`
          : base
      if (document.title !== next) {
        document.title = next
      }
    }

    apply()
    const observer = new MutationObserver(apply)
    observer.observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true,
    })

    return () => {
      observer.disconnect()
      document.title = withoutCount(document.title)
    }
  }, [unreadTotal])

  const counts: Record<string, number> = {
    "/conversations": pathname.startsWith("/conversations")
      ? 0
      : conversationUnreadCount,
    "/ai-conversations": pathname.startsWith("/ai-conversations")
      ? 0
      : voiceUnreadCount,
    "/teach": answersWaiting,
  }

  const setup =
    onboarding && !onboarding.isSetupComplete
      ? {
          done: onboarding.completedCount,
          total: onboarding.totalCount,
        }
      : null

  const isCanvas = isFullBleed(pathname)
  // The workflow canvas keeps the narrow rail: it needs the whole width.
  const showExpanded = isNavExpanded && !isCanvas

  const areaDot = (id: string) =>
    id === "inbox"
      ? conversationUnreadCount + voiceUnreadCount > 0
      : id === "assistant"
        ? answersWaiting > 0
        : false

  // A new page settles in rather than snapping: a short fade and a 4px rise
  // each time the top-level page changes. Moving inside a page (opening a
  // conversation, a workflow) does not replay it.
  const pageRef = useRef<HTMLElement>(null)
  const pageKey = pathname.split("/")[1] ?? ""
  useEffect(() => {
    const node = pageRef.current
    if (
      !node ||
      typeof node.animate !== "function" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return
    }

    node.animate(
      [
        { opacity: 0, transform: "translateY(4px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { duration: 240, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
    )
  }, [pageKey])

  return (
    <>
      <MotionConfig reducedMotion="user">
        <div className="dash-shell flex h-svh w-full overflow-hidden bg-[var(--canvas)] text-foreground">
          {/* ── full sidebar (default) ───────────────────────────────────── */}
          {showExpanded ? (
            <ExpandedNav
              area={area}
              areaDot={areaDot}
              attention={
                hasOrganization ? (
                  <AttentionMenu
                    counts={{
                      unreadConversations: conversationUnreadCount,
                      unreadCalls: voiceUnreadCount,
                      answersWaiting,
                      setup,
                    }}
                    expanded
                  />
                ) : null
              }
              counts={counts}
              onCollapse={collapseNav}
              onSearch={() => setIsCommandOpen(true)}
              setup={setup}
            />
          ) : null}

          {/* ── rail (collapsed) ─────────────────────────────────────────── */}
          <nav
            aria-label="Areas"
            className={cn(
              "hidden w-[52px] shrink-0 flex-col items-center gap-1 py-2.5",
              !showExpanded && "md:flex"
            )}
          >
            <div className="relative">
              <OrganizationSwitcher
                afterCreateOrganizationUrl="/organization-created"
                appearance={organizationSwitcherAppearance}
                createOrganizationMode="navigation"
                createOrganizationUrl="/create-organization"
                hidePersonal
                organizationProfileMode="navigation"
                organizationProfileUrl="/organization-settings"
                skipInvitationScreen
              />
              <OrgMonogram className="inset-1 rounded-lg text-xs" />
            </div>
            <div className="my-1.5 h-px w-6 bg-[var(--console-hairline)]" />
            {/* The way back to the full sidebar with names. */}
            {!isCanvas ? (
              <Hint align="center" side="right" text="Expand sidebar">
                <button
                  aria-label="Expand sidebar"
                  className="dash-rail-item flex size-9 items-center justify-center rounded-[10px] text-muted-foreground hover:bg-[var(--canvas-strong)] hover:text-foreground"
                  onClick={expandNav}
                  type="button"
                >
                  <PanelLeftOpenIcon className="size-[18px]" strokeWidth={1.8} />
                </button>
              </Hint>
            ) : null}
            {NAV_AREAS.filter((item) => !item.bottom).map((item) => (
              <RailLink
                active={item.id === area.id}
                area={item}
                dot={areaDot(item.id)}
                key={item.id}
              />
            ))}

            <div className="mt-auto flex flex-col items-center gap-1">
              {hasOrganization ? (
                <AttentionMenu
                  counts={{
                    unreadConversations: conversationUnreadCount,
                    unreadCalls: voiceUnreadCount,
                    answersWaiting,
                    setup,
                  }}
                />
              ) : null}
              <Hint align="center" keys={["⌘", "K"]} side="right" text="Search">
                <button
                  aria-label="Search and actions"
                  className="dash-rail-item flex size-9 items-center justify-center rounded-[10px] text-muted-foreground hover:bg-[var(--canvas-strong)] hover:text-foreground"
                  onClick={() => setIsCommandOpen(true)}
                  type="button"
                >
                  <Object3D className="size-5" muted name="search" />
                </button>
              </Hint>
              <LanguageSwitcher
                className="size-8 min-w-8 rounded-lg border-0 bg-transparent px-0 text-[10px] text-muted-foreground hover:bg-[var(--canvas-strong)]"
                compact
                display="code"
              />
              <DashboardThemeToggle />
              {NAV_AREAS.filter((item) => item.bottom).map((item) => (
                <RailLink
                  active={item.id === area.id}
                  area={item}
                  key={item.id}
                />
              ))}
              <div className="mt-1.5">
                <UserButton
                  appearance={userButtonAppearance}
                  userProfileMode="navigation"
                  userProfileUrl="/account"
                />
              </div>
            </div>
          </nav>


          {/* ── page ─────────────────────────────────────────────────────── */}
          <div className="flex min-w-0 flex-1 flex-col md:py-2 md:pr-2">
            <header className="flex h-12 shrink-0 items-center gap-2 border-b border-[var(--console-hairline-soft)] bg-background px-3 md:hidden">
              <button
                aria-label="Open menu"
                className="flex size-8 items-center justify-center rounded-md hover:bg-muted"
                onClick={() => setIsMobileNavOpen(true)}
                type="button"
              >
                <MenuIcon className="size-4" />
              </button>
              <span className="truncate text-sm font-medium">{area.label}</span>
              <div className="ml-auto flex items-center gap-1">
                <DashboardThemeToggle />
                <UserButton appearance={userButtonAppearance} />
              </div>
            </header>

            <main
              className="dash-page relative flex min-h-0 flex-1 flex-col overflow-hidden bg-background md:rounded-[18px]"
              id="main"
              ref={pageRef}
            >
              {children}
            </main>
          </div>
        </div>
      </MotionConfig>

      <CommandMenu
        onOpenChange={setIsCommandOpen}
        onShowShortcuts={() => setIsShortcutsOpen(true)}
        open={isCommandOpen}
      />
      <ShortcutsDialog
        onOpenChange={setIsShortcutsOpen}
        open={isShortcutsOpen}
      />

      {/* ── phone menu: every area at once ─────────────────────────────── */}
      <Sheet onOpenChange={setIsMobileNavOpen} open={isMobileNavOpen}>
        <SheetContent
          className="w-[min(86vw,320px)] gap-0 overflow-y-auto bg-[var(--canvas)] p-3"
          side="left"
        >
          <SheetHeader className="p-0 pb-2">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <div className="relative">
              <OrganizationSwitcher
                afterCreateOrganizationUrl="/organization-created"
                appearance={sheetOrganizationSwitcherAppearance}
                createOrganizationMode="navigation"
                createOrganizationUrl="/create-organization"
                hidePersonal
                organizationProfileMode="navigation"
                organizationProfileUrl="/organization-settings"
                skipInvitationScreen
              />
              <OrgMonogram className="top-1/2 left-2 size-6 -translate-y-1/2 rounded-md text-[11px]" />
            </div>
          </SheetHeader>
          <div className="flex flex-col gap-4">
            {NAV_AREAS.map((item) =>
              item.sections.length ? (
                <AreaNav area={item} counts={counts} key={item.id} />
              ) : (
                <NavLink
                  active={pathname.startsWith(item.href)}
                  count={0}
                  item={{ title: item.label, url: item.href, icon: item.icon }}
                  key={item.id}
                />
              )
            )}
            <LanguageSwitcher compact display="name" />
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}

/* ── full sidebar ───────────────────────────────────────────────────────── */

const expandedOrganizationSwitcherAppearance = {
  elements: {
    rootBox: "w-full!",
    organizationSwitcherTrigger:
      "w-full! justify-start! rounded-lg! px-2! py-1.5! hover:bg-[var(--canvas-strong)]! focus:shadow-none!",
    organizationPreviewMainIdentifier: "text-[13.5px]! font-semibold!",
    avatarBox: "size-7! rounded-lg!",
  },
}

const expandedUserButtonAppearance = {
  elements: {
    rootBox: "w-full!",
    userButtonTrigger:
      "w-full! justify-start! rounded-lg! px-2! py-1.5! hover:bg-[var(--canvas-strong)]! focus:shadow-none!",
    userButtonBox: "flex-row-reverse! justify-end! gap-2.5!",
    userButtonOuterIdentifier:
      "ps-0! text-[13px]! font-medium! text-foreground/80!",
    avatarBox: "size-6!",
  },
}

/** An area worth opening: more than one page of its own (Reports has one). */
const hasOwnPages = (area: NavArea) =>
  area.sections.reduce((total, section) => total + section.items.length, 0) > 1

const sidebarRowClass =
  "dash-nav-item group/nav relative flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[13.5px]"

/**
 * The default frame, Vercel-style: one sidebar that names every area. An area
 * with pages of its own shows a chevron; pressing it opens the area and the
 * list slides over to that area's pages, with a back arrow to every area.
 * Collapsing the sidebar gives the icon rail.
 */
const ExpandedNav = ({
  area,
  areaDot,
  attention,
  counts,
  onCollapse,
  onSearch,
  setup,
}: {
  area: NavArea
  areaDot: (id: string) => boolean
  attention: React.ReactNode
  counts: Record<string, number>
  onCollapse: () => void
  onSearch: () => void
  setup: { done: number; total: number } | null
}) => {
  const pathname = usePathname()
  // The area whose pages are showing, or null for the list of every area.
  // Moving to another area opens that one's pages.
  const [drillId, setDrillId] = useState<string | null>(
    hasOwnPages(area) ? area.id : null
  )
  const [drillFor, setDrillFor] = useState(area.id)
  if (drillFor !== area.id) {
    setDrillFor(area.id)
    setDrillId(hasOwnPages(area) ? area.id : null)
  }
  const drilled = NAV_AREAS.find((item) => item.id === drillId)

  return (
    <nav
      aria-label="Areas"
      className="hidden w-[248px] shrink-0 flex-col py-2.5 pr-1 pl-2.5 md:flex"
    >
      <div className="flex items-center gap-1 pb-2">
        <div className="relative min-w-0 flex-1">
          <OrganizationSwitcher
            afterCreateOrganizationUrl="/organization-created"
            appearance={expandedOrganizationSwitcherAppearance}
            createOrganizationMode="navigation"
            createOrganizationUrl="/create-organization"
            hidePersonal
            organizationProfileMode="navigation"
            organizationProfileUrl="/organization-settings"
            skipInvitationScreen
          />
          <OrgMonogram className="top-1/2 left-2 size-7 -translate-y-1/2 rounded-lg text-xs" />
        </div>
        <Hint side="bottom" text="Collapse sidebar">
          <button
            aria-label="Collapse sidebar"
            className="dash-rail-item flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-[var(--canvas-strong)] hover:text-foreground"
            onClick={onCollapse}
            type="button"
          >
            <PanelLeftCloseIcon className="size-4" strokeWidth={1.8} />
          </button>
        </Hint>
      </div>

      <div className="pr-1.5 pb-2">
        <button
          className="dash-nav-item flex h-9 w-full items-center gap-2.5 rounded-lg bg-background/70 px-2.5 text-left text-[13.5px] text-muted-foreground shadow-[0_0_0_1px_var(--console-hairline)] hover:text-foreground dark:bg-white/[0.04]"
          onClick={onSearch}
          type="button"
        >
          <Object3D className="relative size-[18px]" muted name="search" />
          <span className="flex-1 truncate">Find</span>
          <kbd className="rounded-[5px] px-1.5 text-[10.5px] font-medium text-muted-foreground shadow-[0_0_0_1px_var(--console-hairline)]">
            ⌘K
          </kbd>
        </button>
      </div>

      <div className="relative -mr-1 flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto pr-2.5">
        <AnimatePresence initial={false} mode="wait">
          {drilled ? (
            <motion.div
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 18 }}
              initial={{ opacity: 0, x: 18 }}
              key={`area-${drilled.id}`}
              transition={{ duration: 0.18, ease: EASE_OUT }}
            >
              <div className="relative flex h-9 items-center justify-center">
                <Hint side="bottom" text="All areas">
                  <button
                    aria-label="All areas"
                    className="absolute left-0 flex size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-[var(--canvas-strong)] hover:text-foreground"
                    onClick={() => setDrillId(null)}
                    type="button"
                  >
                    <ChevronLeftIcon className="size-4" />
                  </button>
                </Hint>
                <span className="truncate px-9 text-[13.5px] font-medium text-foreground/80">
                  {drilled.label}
                </span>
              </div>
              <div className="pt-1">
                <AreaSections area={drilled} counts={counts} pillId="tree-pill" />
              </div>
            </motion.div>
          ) : (
            <motion.div
              animate={{ opacity: 1, x: 0 }}
              className="flex flex-col gap-0.5"
              exit={{ opacity: 0, x: -18 }}
              initial={{ opacity: 0, x: -18 }}
              key="areas"
              transition={{ duration: 0.18, ease: EASE_OUT }}
            >
              {NAV_AREAS.map((item) => (
                <AreaRow
                  active={item.id === area.id}
                  area={item}
                  dot={areaDot(item.id)}
                  key={item.id}
                  onOpen={() => setDrillId(item.id)}
                  pathname={pathname}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
        {setup ? <SetupCard setup={setup} /> : null}
      </div>

      <div className="mt-2 flex flex-col gap-0.5 border-t border-[var(--console-hairline)] pt-2 pr-1.5">
        {attention}
        <LanguageRow />
        <DashboardThemeToggle labelled />
        <UserButton
          appearance={expandedUserButtonAppearance}
          showName
          userProfileMode="navigation"
          userProfileUrl="/account"
        />
      </div>
    </nav>
  )
}

/** An area in the full sidebar's list. One with pages opens them in place. */
const AreaRow = ({
  area,
  active,
  dot,
  onOpen,
  pathname,
}: {
  area: NavArea
  active: boolean
  dot: boolean
  onOpen: () => void
  pathname: string
}) => {
  const hasPages = hasOwnPages(area)
  const isHere = area.match.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )

  return (
    <>
      {area.bottom ? (
        <div className="my-2 h-px bg-[var(--console-hairline)]" />
      ) : null}
      <Link
        aria-current={isHere && !hasPages ? "page" : undefined}
        className={cn(
          sidebarRowClass,
          active
            ? "font-medium text-foreground"
            : "text-foreground/75 hover:bg-[var(--canvas-strong)] hover:text-foreground"
        )}
        href={area.href}
        onClick={hasPages ? onOpen : undefined}
      >
        {active ? (
          <motion.span
            className="dash-pill absolute inset-0 rounded-lg"
            layoutId="tree-pill"
            transition={PILL_SPRING}
          />
        ) : null}
        <DashIcon
          className="relative size-5 shrink-0"
          icon={area.icon}
          muted={!active}
        />
        <span className="relative min-w-0 flex-1 truncate">{area.label}</span>
        {dot ? (
          <span className="dash-dot relative size-2 shrink-0 rounded-full bg-[var(--console-critical)]" />
        ) : null}
        {hasPages ? (
          <ChevronRightIcon className="relative size-3.5 shrink-0 text-muted-foreground/70" />
        ) : null}
      </Link>
    </>
  )
}

/** The language select as a named row, the globe standing in for flags. */
const LanguageRow = () => {
  const { language, setLanguage } = useLanguage()

  return (
    <label
      className={cn(
        sidebarRowClass,
        "cursor-pointer text-foreground/75 hover:bg-[var(--canvas-strong)] hover:text-foreground"
      )}
      data-object-host=""
    >
      <Object3D className="relative size-5" muted name="language" />
      <span className="flex-1 truncate">{LANGUAGE_LABELS[language]}</span>
      <ChevronsUpDownIcon className="size-3.5 text-muted-foreground/70" />
      <select
        aria-label="Language"
        className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0 outline-none"
        onChange={(event) => setLanguage(event.target.value as Language)}
        value={language}
      >
        {SUPPORTED_LANGUAGES.map((item) => (
          <option className="text-[#101828]" key={item} value={item}>
            {LANGUAGE_LABELS[item]}
          </option>
        ))}
      </select>
    </label>
  )
}

/* ── rail item ──────────────────────────────────────────────────────────── */

/**
 * The organization's initial on a plain dark tile, laid over the switcher when
 * the organization has no logo of its own. Without it the tile shows the
 * sign-in provider's stock picture, a purple gradient that belongs to nobody.
 */
const OrgMonogram = ({ className }: { className: string }) => {
  const { organization } = useOrganization()

  if (!organization || organization.hasImage) {
    return null
  }

  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute flex items-center justify-center bg-foreground font-semibold text-background uppercase",
        className
      )}
    >
      {organization.name.trim().charAt(0) || "·"}
    </span>
  )
}

const RailLink = ({
  area,
  active,
  dot = false,
}: {
  area: NavArea
  active: boolean
  dot?: boolean
}) => (
  <Hint align="center" side="right" text={area.label}>
    <Link
      aria-current={active ? "page" : undefined}
      aria-label={area.label}
      className={cn(
        "dash-rail-item relative flex size-9 items-center justify-center rounded-[10px]",
        active
          ? "text-[var(--brand-ink)]"
          : "text-muted-foreground hover:bg-[var(--canvas-strong)] hover:text-foreground"
      )}
      href={area.href}
    >
      {/* One white tile that glides between areas instead of blinking. */}
      {active ? (
        <motion.span
          className="dash-pill absolute inset-0 rounded-[10px]"
          layoutId="rail-pill"
          transition={PILL_SPRING}
        />
      ) : null}
      <DashIcon
        className="relative size-[22px]"
        icon={area.icon}
        muted={!active}
        strokeWidth={active ? 2.1 : 1.8}
      />
      {dot ? (
        <span className="dash-dot absolute top-1.5 right-1.5 size-2 rounded-full bg-[var(--console-critical)] ring-2 ring-[var(--canvas)]" />
      ) : null}
    </Link>
  </Hint>
)

/* ── phone menu area ────────────────────────────────────────────────────── */

/** An area's name and its pages, as listed in the phone menu. */
const AreaNav = ({
  area,
  counts,
}: {
  area: NavArea
  counts: Record<string, number>
}) => (
  <div className="flex min-h-0 flex-col">
    <p className="truncate px-2.5 pb-1 text-sm font-semibold">{area.label}</p>
    <AreaSections area={area} counts={counts} />
  </div>
)

/** An area's pages, grouped under their section labels. */
const AreaSections = ({
  area,
  counts,
  pillId,
}: {
  area: NavArea
  counts: Record<string, number>
  pillId?: string
}) => {
  const pathname = usePathname()
  const { view, setView } = useConversationView()

  const isItemActive = (item: NavItem) => {
    if (item.view) {
      return pathname.startsWith("/conversations") && view === item.view
    }

    return pathname === item.url || pathname.startsWith(`${item.url}/`)
  }

  return (
    <div className="flex flex-col gap-3">
      {area.sections.map((section, index) => (
        <div className="flex flex-col gap-px" key={section.label ?? index}>
          {section.label ? (
            <p className="px-2.5 pt-1.5 pb-1 text-[11px] font-medium tracking-[0.01em] text-muted-foreground/90">
              {section.label}
            </p>
          ) : null}
          {section.items.map((item) => (
            <NavLink
              active={isItemActive(item)}
              count={
                item.view
                  ? item.view === "all"
                    ? (counts["/conversations"] ?? 0)
                    : 0
                  : (counts[item.url] ?? 0)
              }
              item={item}
              key={`${item.url}-${item.view ?? item.title}`}
              pillId={pillId}
              onSelect={item.view ? () => setView(item.view!) : undefined}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

const NavLink = ({
  item,
  active,
  count,
  onSelect,
  pillId,
}: {
  item: NavItem
  active: boolean
  count: number
  onSelect?: () => void
  pillId?: string
}) => (
  <Link
    aria-current={active ? "page" : undefined}
    className={cn(
      "dash-nav-item group/nav relative flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-[13px]",
      active
        ? "font-medium text-foreground"
        : "text-foreground/75 hover:bg-[var(--canvas-strong)] hover:text-foreground",
      active && !pillId && "dash-pill"
    )}
    href={item.url}
    onClick={onSelect}
  >
    {active && pillId ? (
      <motion.span
        className="dash-pill absolute inset-0 rounded-lg"
        layoutId={pillId}
        transition={PILL_SPRING}
      />
    ) : null}
    <DashIcon
      className={cn(
        "relative size-[18px] shrink-0 transition-colors",
        active
          ? "text-[var(--brand-ink)]"
          : "text-muted-foreground group-hover/nav:text-foreground/80"
      )}
      icon={item.icon}
      muted={!active}
      strokeWidth={1.8}
    />
    <span className="relative min-w-0 flex-1 truncate">{item.title}</span>
    {count > 0 ? (
      <span className="relative inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-[var(--accent-blue)] px-1.5 text-[10.5px] leading-none font-semibold text-white tabular-nums">
        {count > 99 ? "99+" : count}
      </span>
    ) : null}
  </Link>
)

/* ── setup card, Intercom's "Get set up" ────────────────────────────────── */

const SetupCard = ({ setup }: { setup: { done: number; total: number } }) => (
  <Link
    className="dash-setup group/setup mt-3 block rounded-xl px-3.5 py-3 text-white"
    href="/start"
  >
    <span className="flex items-center gap-2.5">
      <SetupRing done={setup.done} total={setup.total} />
      <span className="text-[13px] font-semibold">Get set up</span>
      <span className="ml-auto text-[11px] font-medium text-white/55 tabular-nums">
        {setup.done}/{setup.total}
      </span>
      <Object3D className="size-4" name="arrow" />
    </span>
    <span className="mt-1.5 block text-xs leading-snug text-white/65">
      Finish the last steps so your assistant can answer customers.
    </span>
  </Link>
)

const SetupRing = ({ done, total }: { done: number; total: number }) => {
  const radius = 7
  const circumference = 2 * Math.PI * radius
  const progress = total ? done / total : 0

  return (
    <svg aria-hidden className="size-[18px] -rotate-90" viewBox="0 0 18 18">
      <circle
        cx="9"
        cy="9"
        fill="none"
        r={radius}
        stroke="rgb(255 255 255 / 0.2)"
        strokeWidth="2.5"
      />
      <circle
        cx="9"
        cy="9"
        fill="none"
        r={radius}
        stroke="#4ade80"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - progress)}
        strokeLinecap="round"
        style={{
          transition: "stroke-dashoffset 700ms cubic-bezier(0.16, 1, 0.3, 1)",
        }}
        strokeWidth="2.5"
      />
    </svg>
  )
}
