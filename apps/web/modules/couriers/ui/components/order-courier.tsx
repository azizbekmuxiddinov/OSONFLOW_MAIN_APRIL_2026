"use client"

import Link from "next/link"
import { useMutation } from "convex/react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import type { Doc, Id } from "@workspace/backend/_generated/dataModel"
import { Button } from "@workspace/ui/components/button"

import { errorText, formatPhone } from "@/modules/shop/lib/money"

import {
  useCouriers,
  useGiveOut,
  type CourierProblem,
} from "../../lib/use-couriers"
import { GiveMenu } from "./give-menu"

type Order = Pick<Doc<"orders">, "_id" | "status" | "courierId">

/** In a few words, for a row. */
const SHORT: Record<CourierProblem["reason"], string> = {
  no_answer: "Not delivered: nobody answered",
  refused: "Not delivered: the customer refused",
  wrong_address: "Not delivered: wrong address",
  tomorrow: "Not delivered: asked for tomorrow",
  late: "The courier says it's delivered, please check",
}

const explain = (reason: CourierProblem["reason"], name: string) => {
  switch (reason) {
    case "no_answer":
      return `${name} couldn't deliver it, the customer didn't answer.`
    case "refused":
      return `${name} couldn't deliver it, the customer refused.`
    case "wrong_address":
      return `${name} couldn't deliver it, the address is wrong.`
    case "tomorrow":
      return `${name} couldn't deliver it, the customer asked for tomorrow.`
    case "late":
      return `${name} says it's delivered and has the cash, but by then you had changed this order.`
  }
}

/** Who has it, under the address in the list of orders. */
export const OrderCourierLine = ({ order }: { order: Order }) => {
  const { find, problemOf } = useCouriers()
  const courier = find(order.courierId)
  const problem = problemOf(order._id)

  return (
    <>
      {courier ? <p>{`Courier: ${courier.name}`}</p> : null}
      {problem ? <p className="order-untold">{SHORT[problem.reason]}</p> : null}
    </>
  )
}

/** What the courier said went wrong, and the two ways on from there. */
export const OrderCourierProblem = ({ order }: { order: Order }) => {
  const { find, problemOf } = useCouriers()
  const clearProblem = useMutation(api.private.couriers.clearProblem)
  const setStatus = useMutation(api.private.orders.setStatus)
  const problem = problemOf(order._id)

  if (!problem) {
    return null
  }

  const run = (change: Promise<unknown>, done: string) =>
    void change.then(
      () => toast.success(done),
      (error: unknown) =>
        toast.error(errorText(error, "Couldn't update the order. Try again."))
    )
  const isLate = problem.reason === "late"

  return (
    <div className="order-notice">
      <p className="font-semibold">
        {explain(problem.reason, find(problem.courierId)?.name ?? "")}
      </p>
      <p>
        {isLate
          ? "Call them, then correct the order here."
          : "The order is still with the courier."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          onClick={() => run(clearProblem({ orderId: order._id }), "Saved")}
          size="sm"
          variant="secondary"
        >
          {isLate ? "I've checked it" : "Let them try again"}
        </Button>
        {isLate ? null : (
          <Button
            onClick={() =>
              run(
                setStatus({ orderId: order._id, status: "new" }),
                "The order is back in the shop"
              )
            }
            size="sm"
            variant="ghost"
          >
            Take it back to the shop
          </Button>
        )}
      </div>
    </div>
  )
}

/** Who takes this order, or took it, with a way to correct that. */
export const OrderCourierPart = ({ order }: { order: Order }) => {
  const { choices, find, isLoading } = useCouriers()
  const giveOut = useGiveOut()
  const changeCourier = useMutation(api.private.couriers.changeCourier)
  const courier = find(order.courierId)
  const isOut = order.status === "sent" || order.status === "delivered"
  const others = choices.filter((choice) => choice._id !== order.courierId)

  if (isLoading || (!courier && !isOut && choices.length > 0)) {
    return null
  }

  if (!courier && choices.length === 0) {
    return order.status === "new" || order.status === "sent" ? (
      <p className="mt-6 text-[0.8125rem] leading-relaxed text-muted-foreground">
        <Link className="underline underline-offset-2" href="/couriers">
          Add a courier to give them orders and count their cash
        </Link>
      </p>
    ) : null
  }

  const change = (courierId: Id<"couriers"> | null) =>
    void changeCourier({ orderId: order._id, courierId }).then(
      () => toast.success("Saved"),
      (error: unknown) =>
        toast.error(errorText(error, "Couldn't update the order. Try again."))
    )

  return (
    <div className="mt-7">
      <div className="flex items-center justify-between">
        <h3 className="text-[0.9375rem] font-semibold">Courier</h3>
        {isOut && (others.length || courier) ? (
          <GiveMenu
            choices={others}
            label={courier ? "Change" : "Choose a courier"}
            onGive={(choice) =>
              order.status === "sent"
                ? void giveOut([order._id], choice)
                : change(choice._id)
            }
            onWithout={() => change(null)}
            size="sm"
            variant="ghost"
            without="Without a courier"
          />
        ) : null}
      </div>
      {courier ? (
        <p className="mt-1 text-[0.9375rem] leading-relaxed" translate="no">
          {[courier.name, courier.phone && formatPhone(courier.phone)]
            .filter(Boolean)
            .join(", ")}
        </p>
      ) : (
        <p className="mt-1 text-sm text-muted-foreground">
          Sent without a courier.
        </p>
      )}
      {courier && order.status === "delivered" ? (
        <p className="mt-1 text-[0.8125rem] leading-relaxed text-muted-foreground">
          The cash for this order is counted with this courier.
        </p>
      ) : null}
    </div>
  )
}
