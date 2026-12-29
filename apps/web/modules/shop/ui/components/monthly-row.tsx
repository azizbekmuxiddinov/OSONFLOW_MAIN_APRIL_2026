"use client"

import { useState } from "react"
import { useMutation } from "convex/react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"
import { Switch } from "@workspace/ui/components/switch"

import { errorText } from "../../lib/money"
import type { ShopSettings } from "./delivery-sheet"
import { MonthlySheet } from "./monthly-sheet"

/** Whether customers are shown what a product costs monthly. */
export const MonthlyRow = ({
  settings,
  examplePrice,
}: {
  settings: ShopSettings
  examplePrice: number
}) => {
  const saveMonthly = useMutation(api.private.products.saveMonthly)
  const [isOpen, setIsOpen] = useState(false)
  const { monthly } = settings
  const isOn = Boolean(monthly?.isOn)

  return (
    <>
      <section className="report-panel flex flex-wrap items-center gap-x-5 gap-y-4 px-5 py-4 sm:px-6">
        <Switch
          aria-label="Show monthly prices"
          checked={isOn}
          onCheckedChange={(next) => {
            if (!monthly?.plans.length) {
              setIsOpen(true)
              return
            }

            void saveMonthly({ ...monthly, isOn: next }).catch(
              (error: unknown) =>
                toast.error(errorText(error, "Couldn't save. Try again."))
            )
          }}
        />
        <div className="min-w-[min(100%,14rem)] flex-1">
          <h2 className="text-[0.9375rem] leading-snug font-semibold">
            {isOn ? "Customers see monthly prices" : "Monthly prices are off"}
          </h2>
          <p className="mt-0.5 text-[0.8125rem] leading-relaxed text-muted-foreground">
            {isOn
              ? `Over ${monthly!.plans.map(({ months }) => months).join(", ")} months. You agree each one with the customer yourself.`
              : "If you sell in instalments, show what a product costs a month."}
          </p>
        </div>
        <Button onClick={() => setIsOpen(true)} size="sm" variant="secondary">
          {monthly?.plans.length ? "Monthly terms" : "Write your terms"}
        </Button>
      </section>
      {isOpen ? (
        <MonthlySheet
          examplePrice={examplePrice}
          onClose={() => setIsOpen(false)}
          settings={settings}
        />
      ) : null}
    </>
  )
}
