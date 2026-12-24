"use client"

import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { bookingMessage } from "@workspace/backend/lib/bookingMessages"
import { atMinutes, dayOf } from "@workspace/backend/lib/bookingTimes"
import { Switch } from "@workspace/ui/components/switch"

import { useLanguage } from "@/lib/i18n/language-provider"
import { errorText } from "@/modules/shop/lib/money"
import { FormField } from "@/modules/shop/ui/components/shop-parts"
import "@/modules/shop/ui/styles/orders.css"
import { Choice } from "./hours-form"

type Messages = FunctionReturnType<
  typeof api.private.services.getSetup
>["messages"]

const REMINDERS: [number, string][] = [
  [0, "Don't remind"],
  [60, "1 hour before"],
  [120, "2 hours before"],
  [180, "3 hours before"],
  [1440, "1 day before"],
]

const EXAMPLE = {
  uz: { customerName: "Malika", serviceName: "Soch olish" },
  ru: { customerName: "Малика", serviceName: "Стрижка" },
  en: { customerName: "Malika", serviceName: "Haircut" },
}

/** What customers hear about their booking without anybody writing it. */
export const BookingMessages = ({ messages }: { messages: Messages }) => {
  const { language } = useLanguage()
  const saveMessages = useMutation(
    api.private.services.saveMessages
  ).withOptimisticUpdate((store, args) => {
    const setup = store.getQuery(api.private.services.getSetup, {})

    if (setup) {
      store.setQuery(
        api.private.services.getSetup,
        {},
        { ...setup, messages: args }
      )
    }
  })
  const save = (change: Partial<Messages>) =>
    void saveMessages({ ...messages, ...change }).catch((error: unknown) =>
      toast.error(errorText(error, "Couldn't save. Try again."))
    )
  const now = Date.now()
  const example = bookingMessage(
    "reminder",
    language,
    {
      ...EXAMPLE[language],
      start: atMinutes(
        dayOf(now),
        messages.remindMinutes === 1440 ? 2340 : 900
      ),
    },
    now
  )

  return (
    <section className="report-panel min-w-0 px-5 pt-4 pb-5 sm:px-6">
      <h2 className="report-section-title flex min-h-10 items-center">
        Messages to customers
      </h2>
      <label className="mt-2 flex items-start gap-4">
        <Switch
          checked={messages.tellsChanges}
          className="mt-0.5"
          onCheckedChange={(tellsChanges) => save({ tellsChanges })}
        />
        <span className="min-w-0">
          <span className="block text-[0.9375rem] leading-snug font-medium">
            Tell them when you move or cancel
          </span>
          <span className="mt-0.5 block text-[0.8125rem] leading-relaxed text-muted-foreground">
            A message in the same chat, in the customer&apos;s language.
          </span>
        </span>
      </label>
      <div className="mt-6">
        <FormField id="booking-reminder" label="Remind them before the visit">
          <Choice
            id="booking-reminder"
            onChange={(remindMinutes) => save({ remindMinutes })}
            options={REMINDERS}
            value={messages.remindMinutes}
          />
        </FormField>
        {messages.remindMinutes ? (
          <div className="order-chat mt-3">
            <p data-from="shop" translate="no">
              {example}
            </p>
          </div>
        ) : null}
      </div>
    </section>
  )
}
