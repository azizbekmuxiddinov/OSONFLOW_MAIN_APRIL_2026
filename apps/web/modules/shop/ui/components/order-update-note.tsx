"use client"

import { useMutation, useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { PhoneIcon } from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import type { Doc } from "@workspace/backend/_generated/dataModel"
import { Button } from "@workspace/ui/components/button"

import { errorText, formatPhone } from "../../lib/money"
import { CHANNEL_LABELS } from "./order-parts"
import "../styles/orders.css"

type Order = Pick<Doc<"orders">, "_id" | "status" | "channel" | "phone">
type Update = FunctionReturnType<
  typeof api.private.orderUpdates.getForOrder
>["updates"][number]
type Kind = Update["kind"]

const TOLD: Record<Kind, string> = {
  sent: "The customer was told it's on the way.",
  delivered: "The customer was told it's delivered.",
  cancelled: "The customer was told it's cancelled.",
}

const NOT_TOLD: Record<Kind, string> = {
  sent: "The customer doesn't know it's on the way.",
  delivered: "The customer wasn't told it's delivered.",
  cancelled: "The customer doesn't know it's cancelled.",
}

/** The last thing they heard is no longer true. */
const OUTDATED: Record<Kind, string> = {
  sent: "The customer was told it's on the way. Let them know if it isn't.",
  delivered: "The customer was told it's delivered. Let them know if it isn't.",
  cancelled: "The customer was told it's cancelled. Let them know if it isn't.",
}

const whyNot = (update: Update, channel: string) => {
  switch (update.reason) {
    case "window_closed":
      return `${channel} only allows messages within 24 hours of the customer's last one.`
    case "not_connected":
      return `${channel} isn't connected right now.`
    case "left":
      return "They can't be reached in the chat any more."
    case "blocked":
      return "They blocked your bot."
    case "unsure":
      return `${channel} didn't confirm that the message arrived.`
    default:
      return `${channel} didn't accept the message.`
  }
}

const Untold = ({ order, update }: { order: Order; update: Update }) => {
  const markTold = useMutation(api.private.orderUpdates.markTold)

  return (
    <div className="order-notice">
      <p className="font-semibold">{NOT_TOLD[update.kind]}</p>
      <p>
        <span>{whyNot(update, CHANNEL_LABELS[order.channel])}</span>{" "}
        <span>Please call them.</span>
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button asChild size="sm">
          <a href={`tel:${order.phone}`}>
            <PhoneIcon data-icon="inline-start" />
            <span className="tabular-nums" translate="no">
              {formatPhone(order.phone)}
            </span>
          </a>
        </Button>
        <Button
          onClick={() =>
            void markTold({ orderId: order._id }).catch((error: unknown) =>
              toast.error(errorText(error, "Couldn't save. Try again."))
            )
          }
          size="sm"
          variant="ghost"
        >
          I told them
        </Button>
      </div>
    </div>
  )
}

/** Whether the customer knows where their order stands, at the top of it. */
export const OrderUpdateNote = ({ order }: { order: Order }) => {
  const told = useQuery(api.private.orderUpdates.getForOrder, {
    orderId: order._id,
  })
  const updates = told?.updates ?? []
  const current = updates.find((update) => update.kind === order.status)
  const lastTold = updates
    .filter((update) => update.status === "sent")
    .sort((left, right) => right.updatedAt - left.updatedAt)[0]

  if (current?.status === "failed" || current?.status === "skipped") {
    return <Untold order={order} update={current} />
  }

  if (
    lastTold &&
    lastTold.kind !== order.status &&
    (lastTold.kind === "cancelled" ||
      order.status === "new" ||
      (lastTold.kind === "delivered" && order.status === "sent")) &&
    current?.status !== "waiting"
  ) {
    return <p className="order-notice">{OUTDATED[lastTold.kind]}</p>
  }

  if (!current) {
    return null
  }

  return (
    <p className="mb-4 text-[0.8125rem] leading-relaxed text-muted-foreground">
      <span>
        {current.status === "waiting"
          ? "The customer gets a message in a few seconds."
          : current.status === "sending"
            ? "Telling the customer…"
            : current.status === "told"
              ? "Your team told the customer."
              : TOLD[current.kind]}
      </span>
      {current.status === "sent" && order.channel === "widget" ? (
        <>
          {" "}
          <span>They see it when they open the chat on your site.</span>
        </>
      ) : null}
    </p>
  )
}

/** What cancelling does, said before it is done. */
export const CancelOrderText = ({ orderId }: { orderId: Order["_id"] }) => {
  const onCancel = useQuery(api.private.orderUpdates.getForOrder, {
    orderId,
  })?.onCancel

  return onCancel === "told"
    ? "The products go back on sale, and the customer gets a message in the chat."
    : onCancel === "unreachable"
      ? "The products go back on sale. This customer can't be messaged any more, so please call them."
      : "The products go back on sale. The customer isn't told, so write to them in the chat."
}
