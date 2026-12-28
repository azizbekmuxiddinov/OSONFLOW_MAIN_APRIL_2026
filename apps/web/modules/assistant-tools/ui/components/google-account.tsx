"use client"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@workspace/ui/components/alert-dialog"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { useState } from "react"

import type { ToolApp } from "../../catalog"
import type { GoogleAccount, GoogleAccounts } from "../../lib/use-google"
import { useWords } from "../../lib/use-words"
import { Callout, Disclosure } from "./tools-primitives"

/** Whose Google account is in use, with the way out of it. */
export const GoogleAccountLine = ({
  app,
  account,
}: {
  app: ToolApp
  account: GoogleAccount
}) => {
  const { say } = useWords()

  return (
    <div className="tools-saved">
      <span className="min-w-0 flex-1">
        <span className="tools-hint block">Google account</span>
        {account.email ? (
          <span
            className="block truncate text-sm font-medium text-foreground"
            translate="no"
          >
            {account.email}
          </span>
        ) : (
          <span className="block text-sm font-medium text-foreground">
            {account.isKeyOnly
              ? "A key that can only look things up"
              : "Connected"}
          </span>
        )}
      </span>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button size="sm" type="button" variant="outline">
            Disconnect
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {say("Disconnect {app}?", { app: app.name })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              Your assistant stops using it right away. What you set up is kept
              for when you connect again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={() => void account.disconnect()}>
              Disconnect
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

/** What connecting means, before the owner leaves for Google's page. */
export const GoogleConnectNote = ({
  app,
  accounts,
}: {
  app: ToolApp
  accounts: GoogleAccounts
}) => {
  const [key, setKey] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const isSheets = app.google === "sheets"
  const account = isSheets ? accounts.sheets : accounts.calendar

  const save = async () => {
    if (!key.trim() || isSaving) return
    setIsSaving(true)
    if (await accounts.sheets.saveKey(key)) setKey("")
    setIsSaving(false)
  }

  return (
    <div className="space-y-3">
      {account.isUnavailable ? (
        <Callout>
          Google sign-in isn&apos;t switched on for your workspace yet. Ask
          whoever set up Osonflow for you.
        </Callout>
      ) : (
        <p className="tools-hint">
          {isSheets
            ? "Google will ask which account to use. Next you'll choose the spreadsheet."
            : "Google will ask which account to use. Then your assistant can use its calendar."}
        </p>
      )}

      {isSheets ? (
        <Disclosure summary="Use a Google API key instead">
          <p className="tools-hint">
            For developers. A key can only look things up, and only in
            spreadsheets anyone with the link can open.
          </p>
          {/* Not a form of its own: it can sit inside the connecting one. */}
          <div className="mt-3 flex gap-2">
            <Input
              aria-label="Google API key"
              autoComplete="off"
              className="h-10"
              onChange={(event) => setKey(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return
                event.preventDefault()
                void save()
              }}
              placeholder="AIza…"
              type="password"
              value={key}
            />
            <Button
              className="h-10"
              disabled={isSaving || !key.trim()}
              onClick={() => void save()}
              type="button"
              variant="outline"
            >
              Save
            </Button>
          </div>
        </Disclosure>
      ) : null}
    </div>
  )
}
