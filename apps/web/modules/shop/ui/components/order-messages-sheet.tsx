"use client"

import { useId, useRef, useState } from "react"
import { useMutation, useQuery } from "convex/react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import {
  checkOrderUpdateText,
  DEFAULT_ORDER_UPDATES,
  MAX_ORDER_UPDATE_LENGTH,
  ORDER_UPDATE_KINDS,
  PLACEHOLDERS,
  renderOrderUpdate,
  type OrderUpdateKind,
  type OrderUpdateLanguage,
  type OrderUpdateSettings,
} from "@workspace/backend/lib/orderUpdates"
import { Button } from "@workspace/ui/components/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Switch } from "@workspace/ui/components/switch"
import { Tabs, TabsList, TabsTrigger } from "@workspace/ui/components/tabs"
import { Textarea } from "@workspace/ui/components/textarea"

import { useLanguage } from "@/lib/i18n/language-provider"
import { errorText } from "../../lib/money"
import { ORDER_STATUS_LABELS } from "./shop-parts"
import "../styles/orders.css"

const LANGUAGES: { id: OrderUpdateLanguage; label: string }[] = [
  { id: "uz", label: "O'zbekcha" },
  { id: "ru", label: "Русский" },
  { id: "en", label: "English" },
]

const WHEN: Record<OrderUpdateKind, string> = {
  sent: "After you mark an order as sent",
  delivered: "After you mark it as delivered",
  cancelled: "When your team cancels an order",
}

/** An example in the language being written, not in the dashboard's. */
const EXAMPLE: Record<OrderUpdateLanguage, { ask: string; name: string }> = {
  uz: { ask: "Buyurtmam qayerda?", name: "Aziza" },
  ru: { ask: "Где мой заказ?", name: "Азиза" },
  en: { ask: "Where is my order?", name: "Aziza" },
}
const EXAMPLE_NUMBER = 1024

const problemText = (text: string) => {
  const problem = checkOrderUpdateText(text)

  switch (problem?.problem) {
    case undefined:
      return null
    case "empty":
      return "Write the message, or switch it off."
    case "too_long":
      return `Keep the message under ${MAX_ORDER_UPDATE_LENGTH} characters.`
    case "unknown_blank":
      return `We can't fill in “${problem.blank}”. Use the buttons below the message.`
  }
}

const MessageField = ({
  kind,
  language,
  text,
  onChange,
}: {
  kind: OrderUpdateKind
  language: OrderUpdateLanguage
  text: string
  onChange: (text: string) => void
}) => {
  const id = useId()
  const field = useRef<HTMLTextAreaElement>(null)
  const problem = problemText(text)
  const preset = DEFAULT_ORDER_UPDATES[kind].texts[language]
  const blanks = PLACEHOLDERS[language]

  const insert = (blank: string) => {
    const element = field.current
    const start = element?.selectionStart ?? text.length
    const end = element?.selectionEnd ?? text.length

    onChange(text.slice(0, start) + blank + text.slice(end))
    // Back to writing, right after what was put in.
    requestAnimationFrame(() => {
      element?.focus()
      element?.setSelectionRange(start + blank.length, start + blank.length)
    })
  }

  return (
    <div className="mt-3 space-y-2">
      <Textarea
        aria-describedby={problem ? `${id}-problem` : undefined}
        aria-invalid={problem ? true : undefined}
        aria-label="Message"
        className="min-h-0"
        id={id}
        onChange={(event) => onChange(event.target.value)}
        ref={field}
        rows={3}
        translate="no"
        value={text}
      />
      {problem ? (
        <p className="text-[0.8125rem] text-destructive" id={`${id}-problem`}>
          {problem}
        </p>
      ) : null}
      <div className="-ml-0.5 flex flex-wrap items-center gap-1.5">
        <Button
          onClick={() => insert(blanks.name)}
          size="sm"
          type="button"
          variant="secondary"
        >
          Add their name
        </Button>
        <Button
          onClick={() => insert(blanks.number)}
          size="sm"
          type="button"
          variant="secondary"
        >
          Add order number
        </Button>
        {text !== preset ? (
          <Button
            onClick={() => onChange(preset)}
            size="sm"
            type="button"
            variant="ghost"
          >
            Use our text
          </Button>
        ) : null}
      </div>
      <div className="order-chat" translate="no">
        <p data-from="customer">{EXAMPLE[language].ask}</p>
        {text.trim() ? (
          <p data-from="shop">
            {renderOrderUpdate(text, {
              number: EXAMPLE_NUMBER,
              customerName: EXAMPLE[language].name,
            })}
          </p>
        ) : null}
      </div>
    </div>
  )
}

const MessagesForm = ({
  settings,
  onClose,
}: {
  settings: OrderUpdateSettings
  onClose: () => void
}) => {
  const saveSettings = useMutation(api.private.orderUpdates.saveSettings)
  const { language: dashboardLanguage } = useLanguage()
  const [language, setLanguage] =
    useState<OrderUpdateLanguage>(dashboardLanguage)
  const [draft, setDraft] = useState(settings)
  const [isSaving, setIsSaving] = useState(false)

  const save = async (event: React.FormEvent) => {
    event.preventDefault()

    // The text to fix may be in a language that is not showing.
    for (const { id } of LANGUAGES) {
      if (
        ORDER_UPDATE_KINDS.some(
          (kind) => draft[kind].enabled && problemText(draft[kind].texts[id])
        )
      ) {
        setLanguage(id)
        toast.error("One message needs fixing first.")
        return
      }
    }

    setIsSaving(true)

    try {
      // A message that is off keeps its text only if that text would work.
      await saveSettings(
        Object.fromEntries(
          ORDER_UPDATE_KINDS.map((kind) => [
            kind,
            {
              enabled: draft[kind].enabled,
              texts: Object.fromEntries(
                LANGUAGES.map(({ id }) => [
                  id,
                  problemText(draft[kind].texts[id])
                    ? ""
                    : draft[kind].texts[id],
                ])
              ),
            },
          ])
        ) as OrderUpdateSettings
      )
      toast.success("Saved")
      onClose()
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
      setIsSaving(false)
    }
  }

  return (
    <form className="flex min-h-0 flex-1 flex-col" onSubmit={save}>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-2 pb-5">
        <Tabs
          onValueChange={(value) => setLanguage(value as OrderUpdateLanguage)}
          value={language}
        >
          <TabsList
            aria-label="Language of the message"
            className="w-full"
            translate="no"
          >
            {LANGUAGES.map(({ id, label }) => (
              <TabsTrigger key={id} value={id}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          Each customer gets the message in the language they write in.
        </p>

        {ORDER_UPDATE_KINDS.map((kind) => (
          <section
            className="mt-5 border-t border-[var(--console-hairline-soft)] pt-5"
            key={kind}
          >
            <label className="flex cursor-pointer items-start justify-between gap-4">
              <span className="min-w-0">
                <span className="block text-[0.9375rem] font-semibold">
                  {ORDER_STATUS_LABELS[kind]}
                </span>
                <span className="block text-[0.8125rem] text-muted-foreground">
                  {WHEN[kind]}
                </span>
              </span>
              <Switch
                checked={draft[kind].enabled}
                className="mt-0.5"
                onCheckedChange={(enabled) =>
                  setDraft({ ...draft, [kind]: { ...draft[kind], enabled } })
                }
              />
            </label>
            {draft[kind].enabled ? (
              <MessageField
                key={language}
                kind={kind}
                language={language}
                onChange={(text) =>
                  setDraft({
                    ...draft,
                    [kind]: {
                      ...draft[kind],
                      texts: { ...draft[kind].texts, [language]: text },
                    },
                  })
                }
                text={draft[kind].texts[language]}
              />
            ) : null}
          </section>
        ))}
      </div>
      <div className="flex items-center gap-2 border-t border-[var(--console-hairline-soft)] px-5 py-4">
        <Button disabled={isSaving} type="submit">
          {isSaving ? "Saving…" : "Save"}
        </Button>
        <Button onClick={onClose} type="button" variant="ghost">
          Cancel
        </Button>
      </div>
    </form>
  )
}

export const OrderMessagesSheet = ({ onClose }: { onClose: () => void }) => {
  const settings = useQuery(api.private.orderUpdates.getSettings, {})

  return (
    <Sheet onOpenChange={(open) => !open && onClose()} open>
      <SheetContent className="gap-0 p-0 sm:max-w-[460px]!" side="right">
        <SheetHeader className="px-5 pt-5 pb-3">
          <SheetTitle className="text-[1.1875rem] tracking-[-0.02em]">
            Messages to customers
          </SheetTitle>
          <SheetDescription>
            The customer gets a short message in the chat they ordered from.
          </SheetDescription>
        </SheetHeader>
        {settings ? (
          <MessagesForm onClose={onClose} settings={settings} />
        ) : (
          <div className="space-y-4 px-5 py-3">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
