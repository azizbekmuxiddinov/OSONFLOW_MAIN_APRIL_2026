"use client"

import { useRef, useState } from "react"
import { useMutation } from "convex/react"
import { PlusIcon, XIcon } from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import {
  MAX_MONTHLY_NOTE,
  MAX_MONTHLY_PLANS,
  monthlyPrices,
} from "@workspace/backend/lib/monthly"
import { Button } from "@workspace/ui/components/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { Textarea } from "@workspace/ui/components/textarea"

import { errorText, useMoney } from "../../lib/money"
import type { ShopSettings } from "./delivery-sheet"
import { FormField, NumberInput } from "./shop-parts"

type PlanDraft = {
  key: number
  months: number | undefined
  markup: number | undefined
}

/** The owner's own terms for paying monthly, with the sums they lead to. */
export const MonthlySheet = ({
  settings,
  examplePrice,
  onClose,
}: {
  settings: ShopSettings
  examplePrice: number
  onClose: () => void
}) => {
  const money = useMoney()
  const saveMonthly = useMutation(api.private.products.saveMonthly)
  const { monthly } = settings
  const [plans, setPlans] = useState<PlanDraft[]>(() =>
    monthly?.plans.length
      ? monthly.plans.map((plan, key) => ({ key, ...plan }))
      : [{ key: 0, months: undefined, markup: undefined }]
  )
  const nextKey = useRef(plans.length)
  const [minOrder, setMinOrder] = useState(monthly?.minOrder)
  const [note, setNote] = useState(monthly?.note ?? "")
  const [isSaving, setIsSaving] = useState(false)
  const written = plans.flatMap(({ months, markup }) =>
    months ? [{ months, markup: markup ?? 0 }] : []
  )
  const example = Math.max(examplePrice, minOrder ?? 0)
  const prices = monthlyPrices({ isOn: true, plans: written }, example)

  const change = (key: number, changes: Partial<PlanDraft>) =>
    setPlans((current) =>
      current.map((plan) => (plan.key === key ? { ...plan, ...changes } : plan))
    )

  const add = () => {
    const key = nextKey.current
    nextKey.current += 1
    setPlans((current) => [
      ...current,
      { key, months: undefined, markup: undefined },
    ])
    requestAnimationFrame(() =>
      document.getElementById(`monthly-months-${key}`)?.focus()
    )
  }

  const save = async (event: React.FormEvent) => {
    event.preventDefault()

    if (written.length === 0) {
      document.getElementById(`monthly-months-${plans[0]?.key}`)?.focus()
      return
    }

    setIsSaving(true)

    try {
      await saveMonthly({ isOn: true, plans: written, minOrder, note })
      toast.success("Customers see monthly prices now")
      onClose()
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
      setIsSaving(false)
    }
  }

  return (
    <Sheet onOpenChange={(open) => !open && onClose()} open>
      <SheetContent className="gap-0 p-0 sm:max-w-[440px]!" side="right">
        <SheetHeader className="px-5 pt-5 pb-3">
          <SheetTitle className="text-[1.1875rem] tracking-[-0.02em]">
            Monthly prices
          </SheetTitle>
          <SheetDescription>
            We only show your terms and work out the sums. Osonflow doesn&apos;t
            lend money or collect payments: you agree each one with the customer
            yourself.
          </SheetDescription>
        </SheetHeader>
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={save}>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-3">
            <div className="space-y-2">
              <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_1.75rem] gap-2 text-sm font-medium">
                <span>How many months</span>
                <span>You add to the price</span>
              </div>
              {plans.map((plan) => (
                <div
                  className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_1.75rem] items-center gap-2"
                  key={plan.key}
                >
                  <NumberInput
                    aria-label="How many months"
                    id={`monthly-months-${plan.key}`}
                    onChange={(months) => change(plan.key, { months })}
                    placeholder="12"
                    value={plan.months}
                  />
                  <NumberInput
                    aria-label="You add to the price"
                    onChange={(markup) => change(plan.key, { markup })}
                    placeholder="0"
                    suffix="%"
                    value={plan.markup}
                  />
                  {plans.length > 1 ? (
                    <Button
                      aria-label="Remove"
                      onClick={() =>
                        setPlans((current) =>
                          current.filter((item) => item.key !== plan.key)
                        )
                      }
                      size="icon-sm"
                      type="button"
                      variant="ghost"
                    >
                      <XIcon />
                    </Button>
                  ) : null}
                </div>
              ))}
              {plans.length < MAX_MONTHLY_PLANS ? (
                <Button
                  onClick={add}
                  size="sm"
                  type="button"
                  variant="secondary"
                >
                  <PlusIcon data-icon="inline-start" />
                  Add another
                </Button>
              ) : null}
            </div>
            <FormField
              hint="Cheaper products are shown without a monthly price."
              id="monthly-min"
              label="Smallest order"
            >
              <NumberInput
                id="monthly-min"
                onChange={setMinOrder}
                suffix="so'm"
                value={minOrder}
              />
            </FormField>
            <FormField
              hint="Customers read this word for word: documents, first payment, who can buy."
              id="monthly-note"
              label="Your conditions"
            >
              <Textarea
                id="monthly-note"
                maxLength={MAX_MONTHLY_NOTE}
                onChange={(event) => setNote(event.target.value)}
                rows={3}
                value={note}
              />
            </FormField>
            {prices.length ? (
              <div>
                <h3 className="text-sm font-medium">
                  {`A product for ${money(example)} will show`}
                </h3>
                <dl className="mt-1 text-sm">
                  {prices.map((item) => (
                    <div
                      className="flex justify-between gap-4 border-t border-[var(--console-hairline-soft)] py-2 tabular-nums first:border-t-0"
                      key={item.months}
                    >
                      <dt>{`${item.months} months`}</dt>
                      <dd className="font-semibold">
                        {`${money(item.perMonth)} a month`}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}
          </div>
          <div className="flex items-center gap-2 border-t border-[var(--console-hairline-soft)] px-5 py-4">
            <Button disabled={isSaving} type="submit">
              {isSaving ? "Saving…" : "Save and show"}
            </Button>
            <Button onClick={onClose} type="button" variant="ghost">
              Cancel
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
