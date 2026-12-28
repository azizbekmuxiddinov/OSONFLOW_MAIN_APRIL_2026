"use client"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { CheckIcon, FileSpreadsheetIcon, SearchIcon } from "lucide-react"
import { useEffect, useState } from "react"

import type { AssistantTool } from "../../constants"
import {
  matchColumns,
  usesColumns,
  type SheetColumnRole,
  type SheetOperation,
} from "../../lib/sheet-config"
import { useSpreadsheets, type GoogleAccounts } from "../../lib/use-google"
import { Callout } from "./tools-primitives"

type Config = NonNullable<AssistantTool["config"]>

const ROLES: Array<{ role: SheetColumnRole; label: string; hint: string }> = [
  {
    role: "searchColumns",
    label: "Find the row by",
    hint: "Your assistant asks the customer for these.",
  },
  {
    role: "valueColumns",
    label: "Fill in",
    hint: "Your assistant asks for these before adding a row.",
  },
  {
    role: "updateColumns",
    label: "It may change",
    hint: "Everything else in the row stays as it is.",
  },
  {
    role: "returnColumns",
    label: "It may read",
    hint: "Leave empty to let it read the whole row.",
  },
]

const Pills = ({
  options,
  selected,
  label,
  single = false,
  onChange,
}: {
  options: string[]
  selected: string[]
  label: string
  single?: boolean
  onChange: (selected: string[]) => void
}) => (
  <div
    aria-label={label}
    className="flex flex-wrap gap-2"
    role={single ? "radiogroup" : "group"}
  >
    {options.map((option) => {
      const isSelected = selected.includes(option)

      return (
        <button
          aria-checked={isSelected}
          className="tools-pill"
          key={option}
          onClick={() =>
            onChange(
              single
                ? [option]
                : isSelected
                  ? selected.filter((entry) => entry !== option)
                  : [...selected, option]
            )
          }
          role={single ? "radio" : "checkbox"}
          type="button"
        >
          {isSelected ? <CheckIcon aria-hidden /> : null}
          <span translate="no">{option}</span>
        </button>
      )
    })}
  </div>
)

const PillsLoading = () => (
  <div className="flex flex-wrap gap-2" role="status">
    <span className="sr-only">Loading</span>
    {["w-20", "w-28", "w-16"].map((width) => (
      <Skeleton className={`h-9 rounded-full ${width}`} key={width} />
    ))}
  </div>
)

/** A spreadsheet's own link has its ID in it. */
const idFromLink = (text: string) =>
  /\/d\/([\w-]{20,})/.exec(text)?.[1] ??
  /^([\w-]{20,})$/.exec(text.trim())?.[1] ??
  null

/**
 * Which spreadsheet, which tab, which columns. Each question appears once the
 * one before it is answered, with the likely answer already chosen.
 */
export const SheetFields = ({
  account,
  config,
  operations,
  onChange,
}: {
  account: GoogleAccounts["sheets"]
  config: Config
  operations: SheetOperation[]
  /** `isAutomatic` when a default was filled in rather than chosen. */
  onChange: (config: Config, isAutomatic?: boolean) => void
}) => {
  const spreadsheetId = config.spreadsheetId?.trim() ?? ""
  const tab = config.range?.trim() ?? ""
  const { files, tabs, columns } = useSpreadsheets(account, spreadsheetId, tab)
  const [query, setQuery] = useState("")
  const [link, setLink] = useState("")
  const [isChoosing, setIsChoosing] = useState(false)
  const chosen = files.items.find((file) => file.id === spreadsheetId)
  const matches = files.items.filter((file) =>
    file.name.toLowerCase().includes(query.trim().toLowerCase())
  )

  // The first tab is right for most people, and a template's "Sheet1" often
  // isn't there at all.
  useEffect(() => {
    if (tabs.items.length > 0 && !tabs.items.includes(tab)) {
      onChange({ ...config, range: tabs.items[0] }, !tab)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabs.items])

  useEffect(() => {
    if (columns.items.length === 0) return
    const next = matchColumns(config, columns.items)
    if (JSON.stringify(next) !== JSON.stringify(config)) onChange(next, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columns.items])

  const choose = (id: string) => {
    setIsChoosing(false)
    setQuery("")
    setLink("")
    onChange({ ...config, spreadsheetId: id, range: "" })
  }

  const linkForm = (
    <div className="space-y-1.5">
      <Input
        aria-label="Link to the spreadsheet"
        className="h-11"
        onChange={(event) => {
          setLink(event.target.value)
          const id = idFromLink(event.target.value)
          if (id) choose(id)
        }}
        placeholder="https://docs.google.com/spreadsheets/d/…"
        translate="no"
        value={link}
      />
      {link && !idFromLink(link) ? (
        <p className="tools-hint text-destructive" role="alert">
          Open the spreadsheet and copy its whole address.
        </p>
      ) : (
        <p className="tools-hint">Or paste the spreadsheet&apos;s link here.</p>
      )}
    </div>
  )

  return (
    <div className="space-y-6">
      <div>
        <p className="mb-2 text-sm font-medium text-foreground">Spreadsheet</p>
        {spreadsheetId && !isChoosing ? (
          <div className="tools-saved">
            <FileSpreadsheetIcon
              aria-hidden
              className="size-5 shrink-0 text-muted-foreground"
            />
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
              {chosen ? (
                <span translate="no">{chosen.name}</span>
              ) : files.isLoading ? (
                <Skeleton className="h-3 w-32 rounded-full" />
              ) : (
                "Your spreadsheet"
              )}
            </span>
            <Button
              onClick={() => setIsChoosing(true)}
              size="sm"
              type="button"
              variant="outline"
            >
              Change
            </Button>
          </div>
        ) : account.isKeyOnly ? (
          linkForm
        ) : (
          <div className="space-y-3">
            <div className="tools-files">
              {files.items.length > 6 ? (
                <div className="tools-files-search">
                  <SearchIcon aria-hidden />
                  <input
                    aria-label="Find a spreadsheet"
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Find a spreadsheet"
                    value={query}
                  />
                </div>
              ) : null}
              {files.isLoading ? (
                <div className="space-y-4 p-4" role="status">
                  <span className="sr-only">Loading your spreadsheets</span>
                  {["w-40", "w-52", "w-32"].map((width) => (
                    <Skeleton
                      className={`h-3 rounded-full ${width}`}
                      key={width}
                    />
                  ))}
                </div>
              ) : matches.length > 0 ? (
                <ul>
                  {matches.map((file) => (
                    <li key={file.id}>
                      <button onClick={() => choose(file.id)} type="button">
                        <FileSpreadsheetIcon aria-hidden />
                        <span className="truncate" translate="no">
                          {file.name}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex items-center justify-between gap-3 p-4">
                  <p className="tools-hint">
                    {files.failed
                      ? "Your spreadsheets couldn't be loaded."
                      : query
                        ? "No spreadsheet by that name."
                        : "No spreadsheets in this account yet."}
                  </p>
                  {query ? null : (
                    <Button
                      onClick={files.reload}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      Try again
                    </Button>
                  )}
                </div>
              )}
            </div>
            {linkForm}
          </div>
        )}
      </div>

      {tabs.failed ? (
        <Callout tone="error">
          This spreadsheet couldn&apos;t be opened. Check that the connected
          Google account can see it.
        </Callout>
      ) : null}

      {spreadsheetId && (tabs.isLoading || tabs.items.length > 1) ? (
        <div>
          <p className="mb-2 text-sm font-medium text-foreground">Tab</p>
          {tabs.isLoading ? (
            <PillsLoading />
          ) : (
            <Pills
              label="Tab"
              onChange={([range]) => onChange({ ...config, range })}
              options={tabs.items}
              selected={[tab]}
              single
            />
          )}
        </div>
      ) : null}

      {spreadsheetId && tab
        ? ROLES.filter(({ role }) => usesColumns(role, operations)).map(
            ({ role, label, hint }) => (
              <div key={role}>
                <p className="text-sm font-medium text-foreground">{label}</p>
                <p className="tools-hint mb-2.5">{hint}</p>
                {columns.isLoading ? (
                  <PillsLoading />
                ) : columns.items.length > 0 ? (
                  <Pills
                    label={label}
                    onChange={(selected) =>
                      onChange({ ...config, [role]: selected })
                    }
                    options={columns.items}
                    selected={config[role] ?? []}
                  />
                ) : (
                  <p className="tools-hint">
                    The first row of this tab needs column names, like Name and
                    Phone.
                  </p>
                )}
              </div>
            )
          )
        : null}
    </div>
  )
}
