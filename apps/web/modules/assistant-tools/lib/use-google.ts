import { useAction, useMutation, useQuery } from "convex/react"
import { api } from "@workspace/backend/_generated/api"
import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"

import { getConvexErrorMessage } from "@/lib/convex-error"

/** The two Google accounts a workspace can connect, behind one shape. */
export const useGoogleAccounts = () => {
  const sheets = useQuery(api.private.googleSheets.getConnectionStatus)
  const calendar = useQuery(api.private.googleCalendar.getConnectionStatus)
  const sheetsUrl = useAction(api.private.googleSheets.getOAuthAuthorizationUrl)
  const calendarUrl = useAction(
    api.private.googleCalendar.getOAuthAuthorizationUrl
  )
  const disconnectSheets = useMutation(api.private.googleSheets.disconnect)
  const disconnectCalendar = useMutation(api.private.googleCalendar.disconnect)
  const saveApiKey = useMutation(api.private.googleSheets.upsertApiKey)

  const account = (
    status: typeof sheets | typeof calendar,
    getUrl: typeof sheetsUrl,
    disconnect: typeof disconnectSheets
  ) => ({
    isLoading: status === undefined,
    isConnected: Boolean(status?.isConfigured),
    /** The server has no Google sign-in set up, so nothing can be started. */
    isUnavailable: status !== undefined && !status.oauthAvailable,
    email: status?.email,
    /** Read-only access through a key, without an account. */
    isKeyOnly:
      status !== undefined &&
      "authMethod" in status &&
      status.authMethod === "api_key",
    connect: async () => {
      try {
        const { authorizationUrl } = await getUrl()
        window.location.assign(authorizationUrl)
        return true
      } catch (error) {
        toast.error(
          getConvexErrorMessage(error, "Google sign-in couldn't start.")
        )
        return false
      }
    },
    disconnect: async () => {
      try {
        await disconnect()
      } catch (error) {
        toast.error(
          getConvexErrorMessage(error, "Google couldn't be disconnected.")
        )
      }
    },
  })

  return {
    sheets: {
      ...account(sheets, sheetsUrl, disconnectSheets),
      saveKey: async (apiKey: string) => {
        try {
          await saveApiKey({ apiKey: apiKey.trim() })
          return true
        } catch (error) {
          toast.error(
            getConvexErrorMessage(error, "The key couldn't be saved.")
          )
          return false
        }
      },
    },
    calendar: account(calendar, calendarUrl, disconnectCalendar),
  }
}

export type GoogleAccounts = ReturnType<typeof useGoogleAccounts>
export type GoogleAccount = GoogleAccounts["calendar"]

type Loaded<T> = { key: string; items: T[]; failed: boolean }

/**
 * Loads a list whenever `key` changes, and keeps only the answer to the latest
 * question. A null key means there is nothing to ask for yet.
 */
const useLoaded = <T>(key: string | null, load: () => Promise<T[]>) => {
  const [result, setResult] = useState<Loaded<T> | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (key === null) return

    let isCurrent = true

    void load()
      .then((items) => {
        if (isCurrent) setResult({ key, items, failed: false })
      })
      .catch(() => {
        if (isCurrent) setResult({ key, items: [], failed: true })
      })

    return () => {
      isCurrent = false
    }
    // `key` stands for everything `load` depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt])

  const isCurrent = key !== null && result?.key === key

  return {
    items: isCurrent ? result.items : [],
    isLoading: key !== null && !isCurrent,
    failed: isCurrent && result.failed,
    reload: useCallback(() => {
      setResult(null)
      setAttempt((current) => current + 1)
    }, []),
  }
}

/** A connected account's spreadsheets, then one's tabs, then a tab's columns. */
export const useSpreadsheets = (
  account: GoogleAccounts["sheets"],
  spreadsheetId: string,
  tab: string
) => {
  const listFiles = useAction(api.private.googleSheetsActions.listSpreadsheets)
  const listTabs = useAction(
    api.private.googleSheetsActions.listSpreadsheetTabsForPicker
  )
  const listColumns = useAction(
    api.private.googleSheetsActions.listSpreadsheetColumnHeadersForPicker
  )
  const isReady = account.isConnected && Boolean(spreadsheetId)

  return {
    // A key can open a sheet it is given, but it can't list any.
    files: useLoaded(
      account.isConnected && !account.isKeyOnly ? "files" : null,
      () => listFiles({})
    ),
    tabs: useLoaded(isReady ? spreadsheetId : null, () =>
      listTabs({ spreadsheetId })
    ),
    columns: useLoaded(isReady && tab ? `${spreadsheetId}/${tab}` : null, () =>
      listColumns({ spreadsheetId, sheetName: tab })
    ),
  }
}
