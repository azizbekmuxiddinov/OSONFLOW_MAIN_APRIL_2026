"use client"

import { useState } from "react"
import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import { Button } from "@workspace/ui/components/button"

import { calendarDate } from "@/lib/i18n/english-date"
import { errorText, useMoney } from "@/modules/shop/lib/money"

import { HandoverForm, type Handover } from "./handover-form"

export type Courier = NonNullable<
  FunctionReturnType<typeof api.private.couriers.getOne>
>

/** Writes down that the courier brought money, and offers to take it back. */
export const useHandOver = () => {
  const money = useMoney()
  const handOver = useMutation(api.private.couriers.handOver)
  const undoHandOver = useMutation(api.private.couriers.undoHandOver)

  return async (
    courier: { _id: Id<"couriers">; name: string; cash: number },
    handover: Handover
  ) => {
    try {
      const handoverId = await handOver({
        courierId: courier._id,
        expected: courier.cash,
        ...handover,
      })

      toast.success(
        handover.amount
          ? `Took ${money(handover.amount)} from ${courier.name}`
          : "Saved",
        {
          action: {
            label: "Undo",
            onClick: () =>
              void undoHandOver({ handoverId }).catch((error: unknown) =>
                toast.error(errorText(error, "Couldn't undo. Try again."))
              ),
          },
        }
      )
      return true
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
      return false
    }
  }
}

/** What the courier holds, written out like a till receipt that adds up. */
export const CourierCash = ({ courier }: { courier: Courier }) => {
  const money = useMoney()
  const save = useHandOver()
  const [isPart, setIsPart] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const { cash, name, receipt } = courier

  const take = async (handover: Handover) => {
    setIsSaving(true)
    const isSaved = await save(courier, handover)
    setIsSaving(false)

    if (isSaved) {
      setIsPart(false)
    }

    return isSaved
  }

  if (cash === 0 && receipt.lines.length === 0) {
    return (
      <p className="text-[0.9375rem] leading-relaxed text-muted-foreground">
        No cash with this courier. It shows up here with every delivered order.
      </p>
    )
  }

  return (
    <>
      <dl className="courier-receipt">
        {receipt.opening ? (
          <div>
            <dt>
              {receipt.opening > 0
                ? "Left from last time"
                : "Brought too much last time"}
            </dt>
            <dd>{money(receipt.opening)}</dd>
          </div>
        ) : null}
        {receipt.lines.map((line) => (
          <div key={line.orderId}>
            <dt>
              {line.amount > 0
                ? `Order №${line.orderNumber}`
                : `Order №${line.orderNumber}, not delivered after all`}
            </dt>
            <dd>{money(line.amount)}</dd>
          </div>
        ))}
        <div className="courier-receipt-sum">
          <dt>{cash < 0 ? "Brought more than the orders" : "Has now"}</dt>
          <dd>{money(Math.abs(cash))}</dd>
        </div>
      </dl>
      {isPart ? (
        <HandoverForm
          cash={cash}
          name={name}
          onCancel={() => setIsPart(false)}
          onSave={take}
        />
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          {cash > 0 ? (
            <Button
              disabled={isSaving}
              onClick={() => void take({ amount: cash, settleRest: false })}
            >
              {`Took ${money(cash)}`}
            </Button>
          ) : cash < 0 ? (
            <Button
              disabled={isSaving}
              onClick={() => void take({ amount: 0, settleRest: true })}
              variant="secondary"
            >
              Don&apos;t count it any more
            </Button>
          ) : null}
          {cash > 0 ? (
            <Button onClick={() => setIsPart(true)} variant="ghost">
              Another amount
            </Button>
          ) : null}
        </div>
      )}
    </>
  )
}

export const PastHandovers = ({
  handovers,
}: {
  handovers: Courier["handovers"]
}) => {
  const money = useMoney()
  const undoHandOver = useMutation(api.private.couriers.undoHandOver)
  const newest = handovers.find((handover) => !handover.isUndone)?._id

  return (
    <ul>
      {handovers.map((handover) => (
        <li
          className="flex items-start justify-between gap-4 border-t border-[var(--console-hairline-soft)] py-3 text-sm first:border-t-0"
          key={handover._id}
        >
          <div className="min-w-0">
            <p className="font-medium">
              {calendarDate(handover.at, { time: true })}
            </p>
            <div className="text-[0.8125rem] leading-relaxed text-muted-foreground">
              {handover.byName ? <p>{`Taken by ${handover.byName}`}</p> : null}
              {handover.settled ? (
                <p>
                  {handover.settled > 0
                    ? `${money(handover.settled)} less, not counted`
                    : `${money(-handover.settled)} extra, not counted`}
                </p>
              ) : null}
              {handover.note ? (
                <p className="break-words" translate="no">
                  {handover.note}
                </p>
              ) : null}
              {handover.isUndone ? <p>Taken back, it was a mistake</p> : null}
            </div>
          </div>
          <div className="shrink-0 text-right">
            <p
              className="font-semibold tabular-nums data-undone:text-muted-foreground data-undone:line-through"
              data-undone={handover.isUndone ? "" : undefined}
            >
              {money(handover.amount)}
            </p>
            {handover._id === newest ? (
              <Button
                className="-mr-2.5"
                onClick={() =>
                  void undoHandOver({ handoverId: handover._id }).catch(
                    (error: unknown) =>
                      toast.error(errorText(error, "Couldn't undo. Try again."))
                  )
                }
                size="sm"
                variant="ghost"
              >
                Undo
              </Button>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  )
}
