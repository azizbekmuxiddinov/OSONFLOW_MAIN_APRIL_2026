"use client"

import { useState } from "react"
import { ChevronDownIcon, MailIcon } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import { useWidgetWords } from "../../hooks/use-widget-words"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const NAME_MAX_LENGTH = 40
const EMAIL_MAX_LENGTH = 50

export const WidgetEmailCapture = ({
  onSubmitDetails,
  receivedDetails,
}: {
  onSubmitDetails: (details: { name: string; email: string }) => Promise<void>
  receivedDetails: { name: string; email: string } | null
}) => {
  const { words } = useWidgetWords()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isCollapsed, setIsCollapsed] = useState(() => receivedDetails !== null)

  const isReceived = receivedDetails !== null

  const handleSubmit = async () => {
    const trimmedName = name.trim()
    const trimmedEmail = email.trim().toLowerCase()

    if (!trimmedName) {
      setError(words.enterName)
      return
    }

    if (trimmedName.length > NAME_MAX_LENGTH) {
      setError(words.nameTooLong(NAME_MAX_LENGTH))
      return
    }

    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError(words.badEmail)
      return
    }

    if (trimmedEmail.length > EMAIL_MAX_LENGTH) {
      setError(words.emailTooLong(EMAIL_MAX_LENGTH))
      return
    }

    setError(null)
    setIsSubmitting(true)

    try {
      await onSubmitDetails({ name: trimmedName, email: trimmedEmail })
      setIsCollapsed(true)
    } catch {
      setError(words.realEmail)
    } finally {
      setIsSubmitting(false)
    }
  }

  const canSubmit = name.trim().length > 0 && email.trim().length > 0

  return (
    <div className="w-full py-2">
      <div className="flex items-center gap-x-2 px-1 text-foreground">
        <MailIcon aria-hidden="true" className="size-3.5 shrink-0 opacity-70" />
        <p className="text-[0.8rem] font-medium">
          {isReceived ? words.detailsReceived : words.enterDetails}
        </p>
        {isReceived ? (
          <button
            aria-expanded={!isCollapsed}
            aria-label={isCollapsed ? words.showDetails : words.hideDetails}
            className="ml-auto flex size-6 items-center justify-center rounded-full bg-muted transition-colors hover:bg-muted/70"
            onClick={() => setIsCollapsed((previous) => !previous)}
            type="button"
          >
            <ChevronDownIcon
              className={cn(
                "size-3.5 transition-transform",
                isCollapsed && "-rotate-90"
              )}
            />
          </button>
        ) : null}
      </div>

      {isReceived && isCollapsed ? null : (
        <div className="owc-capture mt-2.5 px-4 py-3">
          <p className="text-[0.78rem] font-semibold text-foreground">
            {words.name}
          </p>
          {isReceived ? (
            <p className="mt-1 pb-1 text-[0.9rem] text-foreground">
              {receivedDetails.name}
            </p>
          ) : (
            <input
              autoComplete="name"
              className="mt-1 w-full border-0 bg-transparent pb-1 text-[0.9rem] text-foreground outline-none placeholder:text-muted-foreground/60"
              disabled={isSubmitting}
              maxLength={NAME_MAX_LENGTH}
              onChange={(event) =>
                setName(event.target.value.slice(0, NAME_MAX_LENGTH))
              }
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault()
                  void handleSubmit()
                }
              }}
              aria-label={words.yourName}
              placeholder={words.yourName}
              type="text"
              value={name}
            />
          )}

          <div className="my-2.5 h-px bg-[var(--owc-hairline,var(--border))]" />

          <p className="text-[0.78rem] font-semibold text-foreground">
            {words.email}
          </p>
          {isReceived ? (
            <p className="mt-1 pb-1 text-[0.9rem] text-foreground">
              {receivedDetails.email}
            </p>
          ) : (
            <input
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect="off"
              className="mt-1 w-full border-0 bg-transparent pb-1 text-[0.9rem] text-foreground outline-none placeholder:text-muted-foreground/60"
              disabled={isSubmitting}
              inputMode="email"
              maxLength={EMAIL_MAX_LENGTH}
              onChange={(event) =>
                setEmail(event.target.value.slice(0, EMAIL_MAX_LENGTH))
              }
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault()
                  void handleSubmit()
                }
              }}
              aria-label={words.email}
              placeholder="email@example.com"
              spellCheck={false}
              type="email"
              value={email}
            />
          )}
        </div>
      )}

      {!isReceived ? (
        <>
          {error ? (
            <p className="mt-2 px-1 text-xs text-destructive">{error}</p>
          ) : null}
          <Button
            className="mt-2.5 h-9 rounded-full px-5 text-[0.82rem] font-semibold"
            disabled={isSubmitting || !canSubmit}
            onClick={() => void handleSubmit()}
            type="button"
          >
            {isSubmitting ? words.sending : words.continue}
          </Button>
        </>
      ) : null}
    </div>
  )
}
