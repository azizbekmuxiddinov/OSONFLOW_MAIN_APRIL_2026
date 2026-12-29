"use client"

import { useState } from "react"
import { useMutation } from "convex/react"
import { PrinterIcon, XIcon } from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import { Button } from "@workspace/ui/components/button"

import { useCouriers, useGiveOut } from "@/modules/couriers/lib/use-couriers"
import { GiveMenu } from "@/modules/couriers/ui/components/give-menu"

import { errorText } from "../../lib/money"
import type { Order } from "./order-sheet"
import { PackingList } from "./packing-list"
import "../styles/orders.css"

/** As many as the server takes in one go. */
export const MAX_CHOSEN_ORDERS = 50

/** What can be done with the orders that are ticked. */
export const OrderBulkBar = ({
  chosen,
  waiting,
  onChoose,
}: {
  chosen: Order[]
  /** Every order in the list that could be ticked. */
  waiting: Order[]
  onChoose: (orderIds: Id<"orders">[]) => void
}) => {
  const markSent = useMutation(api.private.orderPacking.markSent)
  const undoMarkSent = useMutation(api.private.orderPacking.undoMarkSent)
  const [isSending, setIsSending] = useState(false)
  const [printing, setPrinting] = useState<Order[] | null>(null)
  const { choices } = useCouriers()
  const giveOut = useGiveOut()
  const areOut = chosen.every((order) => order.status === "sent")
  // More of the same: one tick on a new order never picks up those on the way.
  const alike = waiting.filter((order) =>
    chosen.some(({ status }) => status === order.status)
  )
  const canChooseAll = chosen.length < Math.min(alike.length, MAX_CHOSEN_ORDERS)

  const send = async () => {
    setIsSending(true)

    try {
      const { orderIds } = await markSent({
        orderIds: chosen.map((order) => order._id),
      })

      onChoose([])
      toast.success(
        orderIds.length === 1
          ? "Marked as sent"
          : `${orderIds.length} orders marked as sent`,
        {
          action: {
            label: "Undo",
            onClick: () =>
              void undoMarkSent({ orderIds }).catch((error: unknown) =>
                toast.error(errorText(error, "Couldn't undo. Try again."))
              ),
          },
        }
      )
    } catch (error) {
      toast.error(errorText(error, "Couldn't update the orders. Try again."))
    } finally {
      setIsSending(false)
    }
  }

  const give = async (courier: (typeof choices)[number]) => {
    setIsSending(true)

    if (
      await giveOut(
        chosen.map((order) => order._id),
        courier
      )
    ) {
      onChoose([])
    }

    setIsSending(false)
  }

  return (
    <>
      {chosen.length ? (
        <div aria-label="Chosen orders" className="order-bulk" role="group">
          <div className="flex w-full items-center gap-2 lg:w-auto lg:flex-1">
            <Button
              aria-label="Clear choice"
              onClick={() => onChoose([])}
              size="icon-sm"
              variant="ghost"
            >
              <XIcon />
            </Button>
            <p aria-live="polite" className="mr-auto text-sm font-semibold">
              {chosen.length === 1
                ? "1 order chosen"
                : `${chosen.length} orders chosen`}
            </p>
            {canChooseAll ? (
              <Button
                onClick={() =>
                  onChoose(
                    alike.slice(0, MAX_CHOSEN_ORDERS).map((order) => order._id)
                  )
                }
                size="sm"
                variant="ghost"
              >
                Choose all
              </Button>
            ) : null}
          </div>
          <Button
            className="grow lg:grow-0"
            onClick={() => setPrinting(chosen)}
            size="sm"
            variant="secondary"
          >
            <PrinterIcon data-icon="inline-start" />
            Print packing list
          </Button>
          {choices.length ? (
            <GiveMenu
              choices={choices}
              className="grow lg:grow-0"
              disabled={isSending}
              label={areOut ? "Change courier" : "Give to a courier"}
              onGive={(courier) => void give(courier)}
              onWithout={() => (areOut ? onChoose([]) : void send())}
              size="sm"
              without={areOut ? "Leave as it is" : "Send without a courier"}
            />
          ) : (
            <Button
              className="grow lg:grow-0"
              disabled={isSending}
              onClick={() => void send()}
              size="sm"
            >
              Mark as sent
            </Button>
          )}
        </div>
      ) : null}
      {printing ? (
        <PackingList onDone={() => setPrinting(null)} orders={printing} />
      ) : null}
    </>
  )
}
