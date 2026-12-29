"use client"

import { useState } from "react"
import { useMutation } from "convex/react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"
import { Label } from "@workspace/ui/components/label"

import { PRO_PRICE_USD, formatUsd } from "@/modules/billing/lib/price"
import { errorText, useMoney } from "@/modules/shop/lib/money"
import { NumberInput } from "@/modules/shop/ui/components/shop-parts"

/**
 * What the orders came to and what Osonflow costs, drawn on the same scale.
 * Osonflow is billed in dollars, and the owner says what a dollar is worth:
 * a rate looked up here would be somebody else's.
 */

const RateForm = ({
  rate,
  onDone,
}: {
  rate: number | null
  onDone?: () => void
}) => {
  const save = useMutation(api.private.earnings.setDollarRate)
  const [value, setValue] = useState<number | undefined>(rate ?? undefined)
  const [isSaving, setIsSaving] = useState(false)

  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (value === undefined) return
        setIsSaving(true)
        void save({ somPerDollar: value })
          .then(() => onDone?.())
          .catch((error: unknown) =>
            toast.error(errorText(error, "Couldn't save. Try again."))
          )
          .finally(() => setIsSaving(false))
      }}
    >
      <Label className="shrink-0" htmlFor="earnings-rate">
        1 dollar is
      </Label>
      <NumberInput
        className="w-36"
        id="earnings-rate"
        onChange={setValue}
        placeholder="12 500"
        suffix="so'm"
        value={value}
      />
      <Button
        disabled={value === undefined || isSaving}
        type="submit"
        variant="secondary"
      >
        Compare
      </Button>
      {onDone ? (
        <Button onClick={onDone} type="button" variant="ghost">
          Cancel
        </Button>
      ) : null}
    </form>
  )
}

export const PlanScale = ({
  total,
  delivered,
  months,
  isPro,
  rate,
}: {
  total: number
  delivered: number
  /** How many monthly payments fall in the period. */
  months: 1 | 3
  isPro: boolean
  rate: number | null
}) => {
  const money = useMoney()
  const [isEditing, setIsEditing] = useState(false)
  const coming = total - delivered
  const dollars = PRO_PRICE_USD * months
  const cost = isPro && rate ? Math.round(dollars * rate) : null
  const scale = Math.max(total, cost ?? 0)
  const width = (value: number) => ({ width: `${(value / scale) * 100}%` })
  const times = cost ? Math.floor(total / cost) : 0

  return (
    <div>
      <div aria-hidden className="earnings-bar">
        {delivered > 0 ? (
          <span data-part="paid" style={width(delivered)} />
        ) : null}
        {coming > 0 ? <span data-part="coming" style={width(coming)} /> : null}
      </div>
      <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-sm">
        {[
          { part: "paid", label: "Delivered and paid", value: delivered },
          { part: "coming", label: "On the way", value: coming },
        ].map((row) =>
          row.value > 0 ? (
            <div className="flex items-center gap-2" key={row.part}>
              <span className="earnings-key" data-part={row.part} />
              <dt className="text-muted-foreground">{row.label}</dt>
              <dd className="font-semibold tabular-nums">{money(row.value)}</dd>
            </div>
          ) : null
        )}
      </dl>

      {!isPro ? (
        <p className="mt-7 text-sm leading-relaxed text-muted-foreground">
          You are on the free plan, so Osonflow costs you nothing right now.
        </p>
      ) : cost === null || isEditing ? (
        <div className="mt-7 flex flex-col gap-3">
          <p className="max-w-[56ch] text-sm leading-relaxed">
            {months === 1
              ? `Osonflow costs ${formatUsd(dollars)} a month. Type what a dollar is worth to see it next to your orders.`
              : `Osonflow costs ${formatUsd(dollars)} for three months. Type what a dollar is worth to see it next to your orders.`}
          </p>
          <RateForm
            onDone={isEditing ? () => setIsEditing(false) : undefined}
            rate={rate}
          />
        </div>
      ) : (
        <div className="mt-5">
          <div aria-hidden className="earnings-bar" data-kind="plan">
            <span style={width(cost)} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <span className="earnings-key" data-part="plan" />
            <span className="text-muted-foreground">
              {months === 1
                ? "A whole month of Osonflow"
                : "Three months of Osonflow"}
            </span>
            <span className="font-semibold tabular-nums">{money(cost)}</span>
            <span className="text-muted-foreground tabular-nums" translate="no">
              {formatUsd(dollars)}
            </span>
            <button
              className="rounded text-[0.8125rem] text-muted-foreground underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              onClick={() => setIsEditing(true)}
              type="button"
            >
              Change the dollar rate
            </button>
          </div>
          <p className="mt-3 max-w-[68ch] text-sm leading-relaxed text-muted-foreground">
            {times >= 2
              ? `Orders came to ${times} times what Osonflow costs. That is sales, not profit.`
              : "Both bars are on the same scale. That is sales, not profit."}
          </p>
        </div>
      )}
    </div>
  )
}
