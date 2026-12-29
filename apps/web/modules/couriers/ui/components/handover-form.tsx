"use client"

import { useState } from "react"

import { Button } from "@workspace/ui/components/button"
import { Checkbox } from "@workspace/ui/components/checkbox"
import { Input } from "@workspace/ui/components/input"

import { useMoney } from "@/modules/shop/lib/money"
import { FormField, NumberInput } from "@/modules/shop/ui/components/shop-parts"

export type Handover = { amount: number; settleRest: boolean; note?: string }

/** For when the money is not exactly what the orders add up to. */
export const HandoverForm = ({
  name,
  cash,
  onSave,
  onCancel,
}: {
  name: string
  cash: number
  onSave: (handover: Handover) => Promise<boolean>
  onCancel: () => void
}) => {
  const money = useMoney()
  const [amount, setAmount] = useState<number | undefined>()
  const [settleRest, setSettleRest] = useState(false)
  const [note, setNote] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const rest = amount === undefined ? 0 : cash - amount

  const save = async (event: React.FormEvent) => {
    event.preventDefault()

    if (amount === undefined) {
      document.getElementById("handover-amount")?.focus()
      return
    }

    setIsSaving(true)

    if (
      !(await onSave({
        amount,
        settleRest: settleRest && rest !== 0,
        note: note.trim() || undefined,
      }))
    ) {
      setIsSaving(false)
    }
  }

  return (
    <form className="mt-4 space-y-4" onSubmit={save}>
      <FormField id="handover-amount" label="How much did you get?">
        <NumberInput
          autoFocus
          id="handover-amount"
          onChange={setAmount}
          required
          suffix="so'm"
          value={amount}
        />
      </FormField>
      {rest !== 0 ? (
        <div className="space-y-3">
          <p aria-live="polite" className="text-sm font-semibold">
            {rest > 0
              ? settleRest
                ? `${money(rest)} will not be counted any more.`
                : `${money(rest)} stays with ${name}.`
              : `That is ${money(-rest)} more than the orders add up to.`}
          </p>
          <label className="flex items-start gap-3 text-sm">
            <Checkbox
              checked={settleRest}
              className="mt-0.5"
              onCheckedChange={(checked) => setSettleRest(checked === true)}
            />
            <span>
              <span className="block font-medium">
                Don&apos;t count the difference any more
              </span>
              <span className="mt-0.5 block text-[0.8125rem] leading-relaxed text-muted-foreground">
                For example pay, petrol or change. You still see it in past
                handovers.
              </span>
            </span>
          </label>
        </div>
      ) : null}
      <FormField id="handover-note" label="Note">
        <Input
          id="handover-note"
          maxLength={200}
          onChange={(event) => setNote(event.target.value)}
          value={note}
        />
      </FormField>
      <div className="flex gap-2">
        <Button disabled={isSaving} type="submit">
          {isSaving ? "Saving…" : "Save"}
        </Button>
        <Button onClick={onCancel} type="button" variant="ghost">
          Cancel
        </Button>
      </div>
    </form>
  )
}
