"use client"

import type * as React from "react"
import { useRef, useState } from "react"
import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import {
  EXPIRY_DAYS,
  MAX_PERCENT,
  MIN_PERCENT,
  shareOf,
} from "@workspace/backend/lib/loyalty"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog"
import { Button } from "@workspace/ui/components/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { Tabs, TabsList, TabsTrigger } from "@workspace/ui/components/tabs"

import { errorText, useMoney } from "@/modules/shop/lib/money"

export type BonusSettings = NonNullable<
  FunctionReturnType<typeof api.private.loyalty.getOverview>["settings"]
>

const EXAMPLE_ORDER = 400_000
const SHARE_LABELS = [
  { share: 30, label: "30%" },
  { share: 50, label: "50%" },
  { share: 100, label: "All of it" },
]
const NEVER = "never"

/** The terms, with what they come to in money while they are being chosen. */
export const BonusForm = ({ settings }: { settings: BonusSettings | null }) => {
  const money = useMoney()
  const saveSettings = useMutation(api.private.loyalty.saveSettings)
  const [percent, setPercent] = useState(settings?.percent ?? 5)
  const [maxShare, setMaxShare] = useState(settings?.maxShare ?? 50)
  const [days, setDays] = useState(settings?.expiresAfterDays)
  const [isSaving, setIsSaving] = useState(false)
  const [isConfirmingOff, setIsConfirmingOff] = useState(false)
  const isBusy = useRef(false)
  const isOn = settings?.isActive ?? false
  const isChanged =
    percent !== settings?.percent ||
    maxShare !== settings.maxShare ||
    days !== settings.expiresAfterDays

  const save = async (isActive: boolean, done: string) => {
    if (isBusy.current) return
    isBusy.current = true
    setIsSaving(true)

    try {
      await saveSettings({
        isActive,
        percent,
        maxShare,
        ...(days ? { expiresAfterDays: days } : {}),
      })
      toast.success(done)
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
    } finally {
      isBusy.current = false
      setIsSaving(false)
    }
  }

  return (
    <section className="report-panel px-5 py-5 sm:px-6 sm:py-6">
      <div className="flex items-baseline justify-between gap-4">
        <label className="report-section-title" htmlFor="bonus-percent">
          How much comes back
        </label>
        <output
          className="text-[2rem] leading-none font-bold tracking-[-0.035em] tabular-nums"
          htmlFor="bonus-percent"
          translate="no"
        >
          {`${percent}%`}
        </output>
      </div>
      <input
        aria-valuetext={`${percent}%`}
        className="bonus-range mt-3"
        id="bonus-percent"
        max={MAX_PERCENT}
        min={MIN_PERCENT}
        onChange={(event) => setPercent(Number(event.target.value))}
        step={1}
        style={
          {
            "--fill": `${((percent - MIN_PERCENT) / (MAX_PERCENT - MIN_PERCENT)) * 100}%`,
          } as React.CSSProperties
        }
        type="range"
        value={percent}
      />
      <p className="mt-2 text-[1.0625rem] leading-relaxed font-semibold">
        {`A customer who buys for ${money(EXAMPLE_ORDER)} gets ${money(shareOf(EXAMPLE_ORDER, percent))} for next time.`}
      </p>
      <p className="mt-1 text-[0.8125rem] leading-relaxed text-muted-foreground">
        It is counted from what they paid for the products, without delivery, and
        added when you mark the order as delivered.
      </p>

      <div className="mt-6 border-t border-[var(--console-hairline-soft)] pt-5">
        <h3 className="text-[0.9375rem] font-semibold" id="bonus-share">
          How much of the next order it can pay for
        </h3>
        <Tabs
          className="mt-3"
          onValueChange={(value) => setMaxShare(Number(value))}
          value={String(maxShare)}
        >
          <TabsList aria-labelledby="bonus-share">
            {SHARE_LABELS.map(({ share, label }) => (
              <TabsTrigger className="px-4" key={share} value={String(share)}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <p className="mt-2.5 text-[0.8125rem] leading-relaxed text-muted-foreground">
          {maxShare === 100
            ? "The customer can pay for all the products with cashback. Delivery is always paid in cash."
            : `On an order for ${money(EXAMPLE_ORDER)} you still get at least ${money(EXAMPLE_ORDER - shareOf(EXAMPLE_ORDER, maxShare))} in cash. Delivery is always paid in cash.`}
        </p>
      </div>

      <div className="mt-6 border-t border-[var(--console-hairline-soft)] pt-5">
        <label className="text-[0.9375rem] font-semibold" htmlFor="bonus-days">
          When unused cashback ends
        </label>
        <Select
          onValueChange={(value) =>
            setDays(value === NEVER ? undefined : Number(value))
          }
          value={days ? String(days) : NEVER}
        >
          <SelectTrigger className="mt-3 w-full sm:w-72" id="bonus-days">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NEVER}>It never ends</SelectItem>
            {EXPIRY_DAYS.map((count) => (
              <SelectItem key={count} value={String(count)}>
                {`After ${count} days without an order`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {days ? (
          <p className="mt-2.5 text-[0.8125rem] leading-relaxed text-muted-foreground">
            {days === settings?.expiresAfterDays
              ? "Every new order starts the days over."
              : "Every new order starts the days over. For cashback customers already have, the days start today."}
          </p>
        ) : null}
      </div>

      <p className="mt-6 border-t border-[var(--console-hairline-soft)] pt-5 text-[0.8125rem] leading-relaxed text-muted-foreground">
        Cashback can be used only in a chat where an earlier order was already
        delivered, so nobody can spend it by typing someone else&apos;s phone
        number. On your website a customer is recognised in the same browser for
        90 days after their last visit.
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {isOn ? (
          <>
            <Button
              disabled={isSaving || !isChanged}
              onClick={() => void save(true, "Saved")}
            >
              Save
            </Button>
            <Button
              disabled={isSaving}
              onClick={() => setIsConfirmingOff(true)}
              variant="ghost"
            >
              Switch cashback off
            </Button>
            {isChanged ? (
              <p className="basis-full text-[0.8125rem] leading-relaxed text-muted-foreground">
                The new percent is for orders placed from now on. Orders already
                placed get what the customer was told.
              </p>
            ) : null}
          </>
        ) : (
          <Button
            disabled={isSaving}
            onClick={() => void save(true, "Cashback is on")}
            size="lg"
          >
            Switch cashback on
          </Button>
        )}
      </div>

      <AlertDialog onOpenChange={setIsConfirmingOff} open={isConfirmingOff}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Switch cashback off?</AlertDialogTitle>
            <AlertDialogDescription>
              Customers keep what they have but cannot use it until you switch
              it on again. Orders already placed still get what was promised.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it on</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void save(false, "Cashback is off")}
            >
              Switch cashback off
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
