"use client"

import { useState } from "react"
import { useMutation } from "convex/react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import type { AutopilotKind } from "@workspace/backend/lib/autopilotTexts"
import { Switch } from "@workspace/ui/components/switch"

import { errorText } from "@/modules/shop/lib/money"

import { KIND_TITLES, quietLabel, waitLabel } from "../../lib/labels"
import type { Setup } from "./setup-sheet"

const DOES: Record<AutopilotKind, string> = {
  unfinished: "Reminds customers who saw the total and never said yes.",
  back_in_stock: "Tells customers when something they asked for is back.",
  win_back: "Writes to people who bought before and went silent.",
}

export const AutomationRow = ({
  kind,
  setup,
  onOpen,
}: {
  kind: AutopilotKind
  setup: Setup
  onOpen: () => void
}) => {
  const setEnabled = useMutation(api.private.autopilot.setEnabled)
  const setUpCustomers = useMutation(api.private.customers.setUp)
  const [isSaving, setIsSaving] = useState(false)
  const current = setup.settings[kind]
  const needsTelegram = kind === "win_back" && !setup.hasTelegram
  const chosenCode = "promoCodeId" in current ? current.promoCodeId : undefined
  const code = setup.codes.find(({ _id }) => _id === chosenCode)?.code

  const details = needsTelegram
    ? ["Needs Telegram, which isn't connected yet"]
    : [
        "delayHours" in current ? waitLabel(current.delayHours) : null,
        "quietDays" in current ? quietLabel(current.quietDays) : null,
        code ? `With code ${code}` : null,
        kind === "back_in_stock" && setup.waitingCount
          ? setup.waitingCount === 1
            ? "1 customer is waiting"
            : `${setup.waitingCount} customers are waiting`
          : null,
      ].filter((detail): detail is string => detail !== null)

  const change = async (enabled: boolean) => {
    // The first time, they see what will be sent before anything can go out.
    if (enabled && !setup.wasSetUp[kind]) {
      onOpen()
      return
    }

    setIsSaving(true)

    try {
      if (enabled && kind === "win_back") {
        await setUpCustomers({})
      }

      await setEnabled({ kind, enabled })
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <li className="shop-row flex items-center justify-between gap-5 px-5 py-4 sm:px-6">
      <div className="min-w-0">
        <button
          className="shop-row-open text-[1.0625rem] font-semibold tracking-[-0.01em]"
          onClick={onOpen}
          type="button"
        >
          {KIND_TITLES[kind]}
        </button>
        <p className="mt-0.5 text-[0.9375rem] leading-snug text-muted-foreground">
          {DOES[kind]}
        </p>
        {details.length ? (
          <p className="mt-1.5 text-[0.8125rem] leading-snug">
            {details.map((detail, index) => (
              <span key={detail}>
                {index ? " · " : ""}
                <span>{detail}</span>
              </span>
            ))}
          </p>
        ) : null}
      </div>
      <Switch
        aria-label={KIND_TITLES[kind]}
        checked={current.enabled}
        className="relative z-10 shrink-0"
        disabled={isSaving || (needsTelegram && !current.enabled)}
        onCheckedChange={(enabled) => void change(enabled)}
      />
    </li>
  )
}
