"use client"

import { useRef, useState } from "react"
import { useMutation, useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { formatDistanceToNow } from "date-fns"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Tabs, TabsList, TabsTrigger } from "@workspace/ui/components/tabs"

import { errorText, useMoney } from "@/modules/shop/lib/money"
import { FormField, NumberInput } from "@/modules/shop/ui/components/shop-parts"

type CustomerBonus = NonNullable<
  FunctionReturnType<typeof api.private.loyalty.getForCustomer>
>
type Entry = CustomerBonus["entries"][number]

const FIRST_ENTRIES = 5

const entryLabel = ({ kind, orderNumber }: Entry) =>
  ({
    earned: `From order №${orderNumber}`,
    earned_undone: `Taken back, order №${orderNumber} changed`,
    used: `Used on order №${orderNumber}`,
    used_returned: `Returned, order №${orderNumber} cancelled`,
    added: "Added by your team",
    removed: "Taken away by your team",
    ended: "Ended unused",
  })[kind]

const ChangeForm = ({
  customerId,
  onDone,
}: {
  customerId: Id<"customers">
  onDone: () => void
}) => {
  const adjust = useMutation(api.private.loyalty.adjust)
  const [direction, setDirection] = useState<"add" | "take">("add")
  const [amount, setAmount] = useState<number>()
  const [reason, setReason] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  // Set at once, so a double click cannot give the same gift twice.
  const isBusy = useRef(false)

  const save = async (event: React.FormEvent) => {
    event.preventDefault()

    if (!amount || isBusy.current) return
    isBusy.current = true
    setIsSaving(true)

    try {
      await adjust({
        customerId,
        amount: direction === "add" ? amount : -amount,
        reason,
      })
      toast.success("Saved")
      onDone()
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
      isBusy.current = false
      setIsSaving(false)
    }
  }

  return (
    <form className="mt-3 space-y-3.5" onSubmit={save}>
      <Tabs
        onValueChange={(value) => setDirection(value as "add" | "take")}
        value={direction}
      >
        <TabsList aria-label="What to do">
          <TabsTrigger className="px-3" value="add">
            Add
          </TabsTrigger>
          <TabsTrigger className="px-3" value="take">
            Take away
          </TabsTrigger>
        </TabsList>
      </Tabs>
      <FormField id="bonus-amount" label="Amount">
        <NumberInput
          autoFocus
          id="bonus-amount"
          onChange={setAmount}
          required
          suffix="so'm"
          value={amount}
        />
      </FormField>
      <FormField
        hint="Only your team sees it."
        id="bonus-reason"
        label="Why"
      >
        <Input
          id="bonus-reason"
          maxLength={120}
          onChange={(event) => setReason(event.target.value)}
          required
          value={reason}
        />
      </FormField>
      <div className="flex gap-2">
        <Button disabled={isSaving} size="sm" type="submit">
          {isSaving ? "Saving…" : "Save"}
        </Button>
        <Button onClick={onDone} size="sm" type="button" variant="ghost">
          Cancel
        </Button>
      </div>
    </form>
  )
}

/** The cashback part of a customer's sheet. Nothing where none is given. */
export const CustomerBonusSection = ({
  customerId,
}: {
  customerId: Id<"customers">
}) => {
  const money = useMoney()
  const bonus = useQuery(api.private.loyalty.getForCustomer, { customerId })
  const [isChanging, setIsChanging] = useState(false)
  const [showsAll, setShowsAll] = useState(false)

  if (!bonus) {
    return null
  }

  const shown = showsAll
    ? bonus.entries
    : bonus.entries.slice(0, FIRST_ENTRIES)

  return (
    <section className="customer-section">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="customer-section-title">Cashback</h3>
        <p className="text-[1.125rem] font-bold tracking-[-0.02em] tabular-nums">
          {money(bonus.balance)}
        </p>
      </div>
      {bonus.endsAt ? (
        <p className="mt-0.5 text-right text-xs text-muted-foreground">
          {`Ends ${formatDistanceToNow(bonus.endsAt, { addSuffix: true })}`}
        </p>
      ) : null}

      {shown.length ? (
        <ul className="mt-3 space-y-2.5 text-sm">
          {shown.map((entry) => (
            <li
              className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4"
              key={entry._id}
            >
              <span>{entryLabel(entry)}</span>
              <span className="text-right font-semibold tabular-nums">
                {`${entry.amount > 0 ? "+" : "−"}${money(Math.abs(entry.amount))}`}
              </span>
              <span
                className="text-xs leading-5 break-words text-muted-foreground"
                translate="no"
              >
                {entry.reason ?? ""}
              </span>
              <span className="text-right text-xs leading-5 text-muted-foreground">
                {formatDistanceToNow(entry.createdAt, { addSuffix: true })}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {isChanging ? (
        <ChangeForm
          customerId={customerId}
          onDone={() => setIsChanging(false)}
        />
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {bonus.isActive ? (
            <Button
              onClick={() => setIsChanging(true)}
              size="sm"
              type="button"
              variant="secondary"
            >
              Add or take away
            </Button>
          ) : null}
          {shown.length < bonus.entries.length ? (
            <Button
              onClick={() => setShowsAll(true)}
              size="sm"
              type="button"
              variant="ghost"
            >
              Show the whole history
            </Button>
          ) : null}
        </div>
      )}
    </section>
  )
}
