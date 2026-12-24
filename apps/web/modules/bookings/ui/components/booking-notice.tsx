"use client"

import { useMutation } from "convex/react"
import { PhoneIcon } from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"

import { errorText, formatPhone } from "@/modules/shop/lib/money"
import "@/modules/shop/ui/styles/orders.css"
import type { Booking } from "./booking-parts"

type Notice = NonNullable<Booking["notice"]>

/** Also the message's name for the channel, so it is not translated. */
const APP: Record<Booking["channel"], string> = {
  widget: "The chat",
  telegram: "Telegram",
  instagram: "Instagram",
  whatsapp: "WhatsApp",
  team: "",
}

const TOLD: Record<Notice["kind"], string> = {
  moved: "The customer was told the new time.",
  cancelled: "The customer was told it's cancelled.",
  restored: "The customer was told it's back on.",
  reminder: "The customer was reminded.",
}

const NOT_TOLD: Record<Notice["kind"], string> = {
  moved: "The customer doesn't know the new time.",
  cancelled: "The customer doesn't know it's cancelled.",
  restored: "The customer doesn't know it's back on.",
  reminder: "The reminder didn't reach the customer.",
}

const whyNot = (notice: Notice, app: string) => {
  switch (notice.reason) {
    case "window_closed":
      return `${app} only allows messages within 24 hours of the customer's last one.`
    case "not_connected":
      return `${app} isn't connected right now.`
    case "left":
      return "They can't be reached in the chat any more."
    case "blocked":
      return "They blocked your bot."
    case "unsure":
      return `${app} didn't confirm that the message arrived.`
    default:
      return `${app} didn't accept the message.`
  }
}

/**
 * A change nobody has told the customer about. A reminder that did not arrive
 * is not one: they know when to come.
 */
export const needsCall = ({ notice, end }: Booking) =>
  notice !== undefined &&
  notice.kind !== "reminder" &&
  (notice.status === "failed" || notice.status === "skipped") &&
  end > Date.now()

/** Whether the customer knows, at the top of their booking. */
export const BookingNotice = ({ booking }: { booking: Booking }) => {
  const markTold = useMutation(api.private.bookings.markTold)
  const { notice } = booking

  if (!notice) {
    return null
  }

  if (notice.status === "failed" || notice.status === "skipped") {
    return needsCall(booking) ? (
      <div className="order-notice">
        <p className="font-semibold">{NOT_TOLD[notice.kind]}</p>
        <p>
          <span>{whyNot(notice, APP[booking.channel])}</span>{" "}
          <span>Please call them.</span>
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {booking.phone ? (
            <Button asChild size="sm">
              <a href={`tel:${booking.phone}`}>
                <PhoneIcon data-icon="inline-start" />
                <span className="tabular-nums" translate="no">
                  {formatPhone(booking.phone)}
                </span>
              </a>
            </Button>
          ) : null}
          <Button
            onClick={() =>
              void markTold({ bookingId: booking._id }).catch(
                (error: unknown) =>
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
    ) : notice.kind === "reminder" ? (
      <p className="mb-4 text-[0.8125rem] leading-relaxed text-muted-foreground">
        {NOT_TOLD.reminder}
      </p>
    ) : null
  }

  return (
    <p className="mb-4 text-[0.8125rem] leading-relaxed text-muted-foreground">
      {notice.status === "waiting"
        ? "The customer gets a message in a few seconds."
        : notice.status === "sending"
          ? "Telling the customer…"
          : notice.status === "told"
            ? "Your team told the customer."
            : TOLD[notice.kind]}
    </p>
  )
}
