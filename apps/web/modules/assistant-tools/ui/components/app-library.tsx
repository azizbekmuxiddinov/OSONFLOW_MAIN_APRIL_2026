"use client"

import { cn } from "@workspace/ui/lib/utils"
import { SearchIcon, XIcon } from "lucide-react"
import { useMemo, useState } from "react"

import {
  APP_GROUPS,
  CUSTOM_APP_ID,
  jobsOf,
  TOOL_APPS,
  type AppGroupId,
  type ToolApp,
} from "../../catalog"
import { inEveryLanguage, isAbout, plainText } from "../../lib/search-words"
import { useWords } from "../../lib/use-words"
import { AppLogo } from "./app-logo"

const POPULAR = TOOL_APPS.filter((app) => app.popular)
const AVAILABLE = TOOL_APPS.filter((app) => !app.soon)
const SOON = TOOL_APPS.filter((app) => app.soon)

const AppRow = ({
  app,
  isConnected,
  isLarge = false,
  onOpen,
}: {
  app: ToolApp
  isConnected: boolean
  isLarge?: boolean
  onOpen: () => void
}) => (
  <button
    className="tools-app"
    data-large={isLarge || undefined}
    disabled={app.soon}
    onClick={onOpen}
    type="button"
  >
    <AppLogo app={app} size={isLarge ? "lg" : "md"} />
    <span className="min-w-0 flex-1">
      <span className="tools-app-name">
        <span translate={app.id === CUSTOM_APP_ID ? undefined : "no"}>
          {app.name}
        </span>
        {isConnected ? <span className="tools-tag">Connected</span> : null}
        {app.soon ? <span className="tools-tag">Coming soon</span> : null}
      </span>
      <span className="tools-app-line">{app.line}</span>
    </span>
  </button>
)

/** Everything someone might type to find an app, in their own language too. */
const searchText = (app: ToolApp, t: (text: string) => string) =>
  plainText(
    [
      app.name,
      app.line,
      t(app.line),
      ...inEveryLanguage(app.keywords),
      ...jobsOf(app.id).flatMap(({ title, say }) => [
        title,
        t(title),
        say,
        t(say),
      ]),
    ].join(" ")
  )

/** Every app that can be connected, found by its name or by the job. */
export const AppLibrary = ({
  connected,
  onOpen,
}: {
  /** Apps with at least one tool. */
  connected: Set<string>
  onOpen: (appId: string) => void
}) => {
  const { t, say } = useWords()
  const [query, setQuery] = useState("")
  const [group, setGroup] = useState<AppGroupId | "all">("all")
  const words = plainText(query).split(/\s+/).filter(Boolean)

  const index = useMemo(
    () =>
      TOOL_APPS.map((app) => ({
        app,
        text: searchText(app, t),
        stems: inEveryLanguage(app.keywords),
      })),
    [t]
  )

  const found =
    words.length > 0
      ? index
          .filter((entry) => words.every((word) => isAbout(word, entry)))
          .map(({ app }) => app)
          // An app called what was typed comes before one that mentions it.
          .sort(
            (a, b) =>
              Number(b.name.toLowerCase().startsWith(words[0]!)) -
              Number(a.name.toLowerCase().startsWith(words[0]!))
          )
      : null

  const row = (app: ToolApp, isLarge = false) => (
    <AppRow
      app={app}
      isConnected={connected.has(app.id)}
      isLarge={isLarge}
      key={app.id}
      onOpen={() => onOpen(app.id)}
    />
  )

  return (
    <section aria-labelledby="tools-library" className="mt-6">
      <h2 className="tools-heading" id="tools-library">
        Connect an app
      </h2>

      <div className="tools-find">
        <SearchIcon aria-hidden />
        <input
          aria-label="Search apps"
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Find an app, or try “refund”"
          value={query}
        />
        {query ? (
          <button
            aria-label="Clear search"
            onClick={() => setQuery("")}
            type="button"
          >
            <XIcon />
          </button>
        ) : null}
      </div>

      {found ? (
        <div aria-live="polite" className="mt-6">
          {found.length > 0 ? (
            <div className="tools-apps">{found.map((app) => row(app))}</div>
          ) : (
            <div className="max-w-xl">
              <p className="text-sm font-medium text-foreground">
                {say("We don't have “{query}” yet.", { query: query.trim() })}
              </p>
              <p className="tools-hint mt-1">
                These two can still reach almost anything:
              </p>
              <div className="mt-3">
                {AVAILABLE.filter(
                  (app) => app.id === "zapier" || app.id === CUSTOM_APP_ID
                ).map((app) => row(app))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          <div aria-label="Kinds of apps" className="tools-kinds" role="group">
            {[{ id: "all" as const, label: "Everything" }, ...APP_GROUPS].map(
              ({ id, label }) => (
                <button
                  aria-pressed={group === id}
                  className="tools-pill"
                  key={id}
                  onClick={() => setGroup(id)}
                  type="button"
                >
                  {label}
                </button>
              )
            )}
          </div>

          {group === "all" ? (
            <div className="report-panel tools-popular">
              {POPULAR.map((app) => row(app, true))}
            </div>
          ) : null}

          {APP_GROUPS.filter(({ id }) => group === "all" || group === id).map(
            ({ id, label }) => (
              <div className={cn(group === "all" ? "mt-9" : "mt-7")} key={id}>
                {group === "all" ? (
                  <h3 className="tools-shelf">{label}</h3>
                ) : null}
                <div className="tools-apps">
                  {AVAILABLE.filter((app) => app.group === id).map((app) =>
                    row(app)
                  )}
                  {group === id
                    ? SOON.filter((app) => app.group === id).map((app) =>
                        row(app)
                      )
                    : null}
                </div>
              </div>
            )
          )}

          {group === "all" ? (
            <div className="mt-9">
              <h3 className="tools-shelf">Coming soon</h3>
              <ul className="tools-soon">
                {SOON.map((app) => (
                  <li key={app.id}>
                    <AppLogo app={app} size="xs" />
                    <span>{app.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      )}
    </section>
  )
}
