"use client"

import { useId, useRef, useState } from "react"
import Link from "next/link"
import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import {
  AUTOPILOT_LANGUAGES,
  BLANKS,
  checkAutopilotText,
  DEFAULT_AUTOPILOT_TEXTS,
  DEFAULT_DELAY_HOURS,
  DEFAULT_QUIET_DAYS,
  DELAY_HOURS,
  KIND_BLANKS,
  MAX_AUTOPILOT_TEXT,
  QUIET_DAYS,
  type AutopilotKind,
  type AutopilotLanguage,
  type Blank,
} from "@workspace/backend/lib/autopilotTexts"
import { Button } from "@workspace/ui/components/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { Tabs, TabsList, TabsTrigger } from "@workspace/ui/components/tabs"
import { Textarea } from "@workspace/ui/components/textarea"

import { useLanguage } from "@/lib/i18n/language-provider"
import { FormField } from "@/modules/shop/ui/components/shop-parts"
import { errorText, useMoney } from "@/modules/shop/lib/money"
import "@/modules/shop/ui/styles/orders.css"

import { exampleMessage, isBelowMinimum } from "../../lib/example"
import { KIND_TITLES, quietLabel, waitLabel } from "../../lib/labels"

export type Setup = FunctionReturnType<typeof api.private.autopilot.getSetup>

const NO_CODE = "none"

const LANGUAGE_NAMES: Record<AutopilotLanguage, string> = {
  uz: "O'zbekcha",
  ru: "Русский",
  en: "English",
}

const ABOUT: Record<AutopilotKind, string> = {
  unfinished:
    "A customer saw the total and went quiet. They get one reminder with their order in it.",
  back_in_stock:
    "Your assistant offers to write when something sold out is back, and notes the customers who say yes.",
  win_back:
    "Someone who bought from you and has been silent since gets one friendly message.",
}

/** What the owner would otherwise only find out by surprise. */
const GOOD_TO_KNOW: Record<AutopilotKind, string[]> = {
  unfinished: [
    "Prices and stock are checked again first, so the total is always right.",
    "Nothing is sent if they said no, already ordered, or your team took over the chat.",
    "Messages go out between 9:00 and 21:00.",
  ],
  back_in_stock: [
    "It starts when you raise the stock in Products. Whoever asked first is told first, and only as many people as there are pieces.",
    "Instagram and WhatsApp only allow this within 24 hours of the customer's last message. Telegram has no such limit.",
    "On your website they see it when they open the chat again.",
  ],
  win_back: [
    "Only Telegram allows writing to someone after this long.",
    "On your website the message waits in their chat. The same browser opens it for 90 days after their last visit.",
    "They get it once. If they stay silent, we don't write again.",
    "Messages go out in the morning, up to 50 a day.",
  ],
}

const BLANK_BUTTONS: Record<Blank, string> = {
  name: "Add their name",
  order: "Add their order",
  total: "Add the total",
  product: "Add the product",
  price: "Add the price",
}

const problemText = (
  kind: AutopilotKind,
  language: AutopilotLanguage,
  text: string
) => {
  const problem = checkAutopilotText(kind, language, text)

  switch (problem?.problem) {
    case undefined:
      return null
    case "empty":
      return "Write the message, or switch it off."
    case "too_long":
      return `Keep the message under ${MAX_AUTOPILOT_TEXT} characters.`
    case "unknown_blank":
      return `We can't fill in “${problem.blank}”. Use the buttons below the message.`
    case "missing_blank":
      return `Keep “${problem.blank}” in the message, so the customer knows what it is about.`
  }
}

const CodeField = ({
  setup,
  value,
  onChange,
}: {
  setup: Setup
  value: Id<"promoCodes"> | undefined
  onChange: (value: Id<"promoCodes"> | undefined) => void
}) => {
  const id = useId()

  if (!setup.codes.length) {
    return (
      <p className="text-[0.8125rem] leading-relaxed text-muted-foreground">
        <span>Want to add a discount?</span>{" "}
        <Link
          className="font-medium text-foreground underline underline-offset-4"
          href="/promo-codes"
        >
          Create a promo code
        </Link>
      </p>
    )
  }

  return (
    <FormField
      hint="We add a line about it under your message, only for customers who can use it."
      id={id}
      label="Promo code"
    >
      <Select
        onValueChange={(next) =>
          onChange(next === NO_CODE ? undefined : (next as Id<"promoCodes">))
        }
        value={value ?? NO_CODE}
      >
        <SelectTrigger className="w-full" id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NO_CODE}>Without a code</SelectItem>
          {setup.codes.map((code) => (
            <SelectItem key={code._id} translate="no" value={code._id}>
              {code.code}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormField>
  )
}

const SetupForm = ({
  kind,
  setup,
  onClose,
}: {
  kind: AutopilotKind
  setup: Setup
  onClose: () => void
}) => {
  const current = setup.settings[kind]
  const save = useMutation(api.private.autopilot.save)
  const setUpCustomers = useMutation(api.private.customers.setUp)
  const money = useMoney()
  const { language: dashboardLanguage } = useLanguage()
  const id = useId()
  const field = useRef<HTMLTextAreaElement>(null)
  const [language, setLanguage] = useState<AutopilotLanguage>(dashboardLanguage)
  const [texts, setTexts] = useState(current.texts)
  const [delayHours, setDelayHours] = useState<number>(
    "delayHours" in current ? current.delayHours : DEFAULT_DELAY_HOURS
  )
  const [quietDays, setQuietDays] = useState<number>(
    "quietDays" in current ? current.quietDays : DEFAULT_QUIET_DAYS
  )
  const chosenCode = "promoCodeId" in current ? current.promoCodeId : undefined
  // One that has ended since is no longer in the list, and no longer sent.
  const [promoCodeId, setPromoCodeId] = useState(
    setup.codes.find((code) => code._id === chosenCode)?._id
  )
  const [isSaving, setIsSaving] = useState(false)

  const text = texts[language]
  const problem = problemText(kind, language, text)
  const code = setup.codes.find(({ _id }) => _id === promoCodeId)
  const needsTelegram = kind === "win_back" && !setup.hasTelegram

  const write = (next: string) => setTexts({ ...texts, [language]: next })

  const insert = (blank: string) => {
    const element = field.current
    const start = element?.selectionStart ?? text.length
    const end = element?.selectionEnd ?? text.length

    write(text.slice(0, start) + blank + text.slice(end))
    // Back to writing, right after what was put in.
    requestAnimationFrame(() => {
      element?.focus()
      element?.setSelectionRange(start + blank.length, start + blank.length)
    })
  }

  const submit = async (enabled: boolean) => {
    // The text to fix may be in a language that is not showing.
    const broken = [language, ...AUTOPILOT_LANGUAGES].find((item) =>
      problemText(kind, item, texts[item])
    )

    if (broken) {
      setLanguage(broken)
      toast.error("One message needs fixing first.")
      return
    }

    setIsSaving(true)

    try {
      // Who bought and when is read from the customer list.
      if (kind === "win_back" && enabled) {
        await setUpCustomers({})
      }

      await save({
        kind,
        enabled,
        texts,
        ...(kind === "unfinished" ? { delayHours } : {}),
        ...(kind === "win_back" ? { quietDays } : {}),
        ...(promoCodeId ? { promoCodeId } : {}),
      })
      toast.success(enabled && !current.enabled ? "It's on" : "Saved")
      onClose()
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
      setIsSaving(false)
    }
  }

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault()
        void submit(current.enabled || !needsTelegram)
      }}
    >
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 pt-2 pb-6">
        {needsTelegram ? (
          <div className="order-notice">
            <p>
              Connect your Telegram bot first. No other channel lets a shop
              write after this long.
            </p>
            <Button asChild className="mt-3" size="sm" variant="secondary">
              <Link href="/integrations">Connect Telegram</Link>
            </Button>
          </div>
        ) : null}

        {kind === "unfinished" ? (
          <FormField id={`${id}-when`} label="When to remind">
            <Select
              onValueChange={(next) => setDelayHours(Number(next))}
              value={String(delayHours)}
            >
              <SelectTrigger className="w-full" id={`${id}-when`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DELAY_HOURS.map((hours) => (
                  <SelectItem key={hours} value={String(hours)}>
                    {waitLabel(hours)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
        ) : null}

        {kind === "win_back" ? (
          <FormField id={`${id}-when`} label="When to write">
            <Select
              onValueChange={(next) => setQuietDays(Number(next))}
              value={String(quietDays)}
            >
              <SelectTrigger className="w-full" id={`${id}-when`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {QUIET_DAYS.map((days) => (
                  <SelectItem key={days} value={String(days)}>
                    {quietLabel(days)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
        ) : null}

        {kind === "back_in_stock" ? null : (
          <CodeField
            onChange={setPromoCodeId}
            setup={setup}
            value={promoCodeId}
          />
        )}

        <div className="space-y-2">
          <Tabs
            onValueChange={(value) => setLanguage(value as AutopilotLanguage)}
            value={language}
          >
            <TabsList
              aria-label="Language of the message"
              className="w-full"
              translate="no"
            >
              {AUTOPILOT_LANGUAGES.map((item) => (
                <TabsTrigger key={item} value={item}>
                  {LANGUAGE_NAMES[item]}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Each customer gets the message in the language they write in.
          </p>
          <Textarea
            aria-describedby={problem ? `${id}-problem` : undefined}
            aria-invalid={problem ? true : undefined}
            aria-label="Message"
            className="min-h-0"
            onChange={(event) => write(event.target.value)}
            ref={field}
            rows={5}
            translate="no"
            value={text}
          />
          {problem ? (
            <p
              className="text-[0.8125rem] text-destructive"
              id={`${id}-problem`}
            >
              {problem}
            </p>
          ) : null}
          <div className="-ml-0.5 flex flex-wrap items-center gap-1.5">
            {KIND_BLANKS[kind].map((blank) => (
              <Button
                key={blank}
                onClick={() => insert(BLANKS[language][blank])}
                size="sm"
                type="button"
                variant="secondary"
              >
                {BLANK_BUTTONS[blank]}
              </Button>
            ))}
            {text !== DEFAULT_AUTOPILOT_TEXTS[kind][language] ? (
              <Button
                onClick={() => write(DEFAULT_AUTOPILOT_TEXTS[kind][language])}
                size="sm"
                type="button"
                variant="ghost"
              >
                Use our text
              </Button>
            ) : null}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-medium">What the customer gets</p>
          <div className="order-chat" translate="no">
            {text.trim() ? (
              <p data-from="shop">
                {exampleMessage(kind, language, text, setup.example, code)}
              </p>
            ) : null}
          </div>
          {kind === "unfinished" &&
          code?.minOrder &&
          isBelowMinimum(setup.example, code) ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {`This code works on orders from ${money(code.minOrder)}, so this example goes without it.`}
            </p>
          ) : null}
        </div>

        <ul className="space-y-1.5 border-t border-[var(--console-hairline-soft)] pt-4 text-[0.8125rem] leading-relaxed text-muted-foreground">
          {GOOD_TO_KNOW[kind].map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--console-hairline-soft)] px-5 py-4">
        <Button disabled={isSaving} type="submit">
          {isSaving
            ? "Saving…"
            : current.enabled || needsTelegram
              ? "Save"
              : "Switch on"}
        </Button>
        {current.enabled || needsTelegram ? (
          <Button onClick={onClose} type="button" variant="ghost">
            Cancel
          </Button>
        ) : (
          <Button
            disabled={isSaving}
            onClick={() => void submit(false)}
            type="button"
            variant="ghost"
          >
            Save and leave it off
          </Button>
        )}
      </div>
    </form>
  )
}

export const SetupSheet = ({
  kind,
  setup,
  onClose,
}: {
  kind: AutopilotKind
  setup: Setup
  onClose: () => void
}) => (
  <Sheet onOpenChange={(open) => !open && onClose()} open>
    <SheetContent className="gap-0 p-0 sm:max-w-[460px]!" side="right">
      <SheetHeader className="px-5 pt-5 pb-3">
        <SheetTitle className="text-[1.1875rem] tracking-[-0.02em]">
          {KIND_TITLES[kind]}
        </SheetTitle>
        <SheetDescription>{ABOUT[kind]}</SheetDescription>
      </SheetHeader>
      <SetupForm kind={kind} onClose={onClose} setup={setup} />
    </SheetContent>
  </Sheet>
)
