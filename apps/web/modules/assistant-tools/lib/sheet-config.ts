import type { AssistantTool } from "../constants"
import { buildGoogleSheetsParameters } from "./google-sheets-parameters"

type Config = NonNullable<AssistantTool["config"]>
export type SheetOperation = NonNullable<Config["operation"]>

/** Which columns each job needs chosen. */
export const SHEET_COLUMN_ROLES = {
  searchColumns: ["lookup", "update", "delete"],
  valueColumns: ["append"],
  updateColumns: ["update"],
  returnColumns: ["lookup"],
} as const satisfies Record<string, readonly SheetOperation[]>

export type SheetColumnRole = keyof typeof SHEET_COLUMN_ROLES

export const usesColumns = (
  role: SheetColumnRole,
  operations: SheetOperation[]
) =>
  operations.some((operation) =>
    (SHEET_COLUMN_ROLES[role] as readonly SheetOperation[]).includes(operation)
  )

/**
 * Keeps the chosen columns that really are in this sheet, and picks sensible
 * ones when none are: find by the first two, fill in all of them, and let an
 * update change everything after the first.
 */
export const matchColumns = (config: Config, columns: string[]): Config => {
  const pick = (chosen: string[] | undefined, fallback: string[]) => {
    const present = (chosen ?? []).filter((column) => columns.includes(column))
    return present.length > 0 ? present : fallback
  }

  return {
    ...config,
    searchColumns: pick(config.searchColumns, columns.slice(0, 2)),
    valueColumns: pick(config.valueColumns, columns),
    updateColumns: pick(
      config.updateColumns,
      columns.length > 1 ? columns.slice(1) : columns
    ),
    returnColumns: (config.returnColumns ?? []).filter((column) =>
      columns.includes(column)
    ),
  }
}

/** What still has to be chosen for these jobs, or null when nothing is. */
export const sheetProblem = (config: Config, operations: SheetOperation[]) => {
  if (!config.spreadsheetId?.trim()) return "Choose a spreadsheet first."
  if (!config.range?.trim()) return "Choose a tab first."

  const isEmpty = (["searchColumns", "valueColumns", "updateColumns"] as const)
    .filter((role) => usesColumns(role, operations))
    .some((role) => !config[role]?.length)

  return isEmpty ? "Choose at least one column." : null
}

/** What the assistant is asked to collect, which follows from the columns. */
export const sheetParameters = (config: Config) =>
  buildGoogleSheetsParameters({
    operation: config.operation ?? "lookup",
    searchColumns: config.searchColumns ?? [],
    valueColumns: config.valueColumns ?? [],
    updateColumns: config.updateColumns ?? [],
  })
