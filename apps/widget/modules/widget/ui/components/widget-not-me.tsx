"use client"

import { useEffect, useRef, useState } from "react"
import { useMutation } from "convex/react"
import { useAtom, useAtomValue } from "jotai"
import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"
import { NOT_ME_COPY } from "@workspace/ui/lib/shop-window"
import {
  contactSessionIdAtomFamily,
  isNotMeOpenAtom,
  organizationIdAtom,
} from "@/modules/widget/atoms/widget-atoms"
import { useWidgetLanguage } from "../../hooks/use-widget-words"
import { forgetVisitor } from "../../lib/visitor-memory"

/** For a shared computer: ends this visitor's session and clears the device. */
export const WidgetNotMe = () => {
  const [isOpen, setIsOpen] = useAtom(isNotMeOpenAtom)
  const organizationId = useAtomValue(organizationIdAtom) ?? ""
  const [contactSessionId, setContactSessionId] = useAtom(
    contactSessionIdAtomFamily(organizationId)
  )
  const endSession = useMutation(api.public.contactSessions.forget)
  const [isBusy, setIsBusy] = useState(false)
  const keepRef = useRef<HTMLButtonElement>(null)
  const copy = NOT_ME_COPY[useWidgetLanguage()]

  useEffect(() => {
    if (!isOpen) return

    keepRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false)
    }
    window.addEventListener("keydown", onKey)

    return () => window.removeEventListener("keydown", onKey)
  }, [isOpen, setIsOpen])

  if (!isOpen) {
    return null
  }

  const forget = async () => {
    setIsBusy(true)

    if (contactSessionId) {
      // First here: open lists would fail the moment the session ends.
      setContactSessionId(null)
      // Without internet the device is cleared all the same, and at once.
      await Promise.race([
        endSession({ contactSessionId, organizationId }).catch(() => null),
        new Promise((resolve) => setTimeout(resolve, 3_000)),
      ])
    }

    await forgetVisitor(organizationId)
  }

  return (
    <div className="absolute inset-0 z-50 flex items-end bg-black/40">
      <div
        aria-describedby="not-me-hint"
        aria-labelledby="not-me-title"
        aria-modal="true"
        className="w-full bg-background p-5 text-foreground"
        role="alertdialog"
      >
        <h2 className="text-base font-semibold" id="not-me-title">
          {copy.title}
        </h2>
        <p
          className="mt-1.5 text-sm leading-6 text-muted-foreground"
          id="not-me-hint"
        >
          {copy.hint}
        </p>
        <div className="mt-5 flex gap-2">
          <Button
            className="h-11 flex-1"
            disabled={isBusy}
            onClick={() => void forget()}
            type="button"
          >
            {copy.confirm}
          </Button>
          <Button
            className="h-11 flex-1"
            disabled={isBusy}
            onClick={() => setIsOpen(false)}
            ref={keepRef}
            type="button"
            variant="outline"
          >
            {copy.keep}
          </Button>
        </div>
      </div>
    </div>
  )
}
