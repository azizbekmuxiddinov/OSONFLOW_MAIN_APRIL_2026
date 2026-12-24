"use client"

import { useState } from "react"
import Link from "next/link"
import { useMutation } from "convex/react"
import { CalendarClockIcon, MessageCircleIcon, PhoneIcon } from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { clockOf, dayOf } from "@workspace/backend/lib/bookingTimes"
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"

import { errorText, formatPhone, useMoney } from "@/modules/shop/lib/money"
import { useDates } from "../../lib/dates"
import {
  BookingStatusPill,
  TimePicker,
  useSetBookingStatus,
  type Booking,
} from "./booking-parts"

const CHANNEL_LABELS: Record<Booking["channel"], string> = {
  widget: "Website chat",
  telegram: "Telegram",
  instagram: "Instagram",
  whatsapp: "WhatsApp",
  team: "Added by your team",
}

const MoveForm = ({
  booking,
  onCancel,
  onMoved,
}: {
  booking: Booking
  onCancel: () => void
  onMoved: (day: string) => void
}) => {
  const move = useMutation(api.private.bookings.move)
  const [day, setDay] = useState(dayOf(booking.start))
  const [start, setStart] = useState<number | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const save = async (event: React.FormEvent) => {
    event.preventDefault()

    if (start === null) return

    setIsSaving(true)

    try {
      await move({ bookingId: booking._id, start })
      toast.success("Booking moved")
      onMoved(dayOf(start))
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
      setIsSaving(false)
    }
  }

  return (
    <form className="mt-6 space-y-5" onSubmit={save}>
      <TimePicker
        bookingId={booking._id}
        day={day}
        idPrefix="move"
        onDay={setDay}
        onStart={setStart}
        start={start}
      />
      {booking.channel === "team" ? null : (
        <p className="text-[0.8125rem] leading-relaxed text-muted-foreground">
          The customer isn&apos;t told, so write to them in the chat.
        </p>
      )}
      <div className="flex gap-2">
        <Button disabled={isSaving || start === null} type="submit">
          {isSaving ? "Saving…" : "Move here"}
        </Button>
        <Button onClick={onCancel} type="button" variant="ghost">
          Cancel
        </Button>
      </div>
    </form>
  )
}

export const BookingSheet = ({
  booking,
  onClose,
  onMoved,
}: {
  booking: Booking
  onClose: () => void
  onMoved: (day: string) => void
}) => {
  const money = useMoney()
  const dates = useDates()
  const setStatus = useSetBookingStatus()
  const [isMoving, setIsMoving] = useState(false)
  const [isConfirmingCancel, setIsConfirmingCancel] = useState(false)
  const isBooked = booking.status === "booked"
  const hasDayCome = dayOf(booking.start) <= dayOf(Date.now())

  return (
    <Sheet onOpenChange={(open) => !open && onClose()} open>
      <SheetContent className="gap-0 p-0 sm:max-w-[440px]!" side="right">
        <SheetHeader className="px-5 pt-5 pb-4">
          <div className="flex flex-wrap items-center gap-2.5 pr-9">
            <SheetTitle
              className="text-[1.375rem] font-bold tracking-[-0.03em] tabular-nums"
              translate="no"
            >
              {`${clockOf(booking.start)}–${clockOf(booking.end)}`}
            </SheetTitle>
            <BookingStatusPill status={booking.status} />
          </div>
          <SheetDescription translate="no">
            {dates.long(dayOf(booking.start))}
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">
          {booking.status === "cancelled" ? (
            <p className="mb-4 rounded-xl bg-muted px-3.5 py-2.5 text-sm">
              {booking.cancelledBy === "customer"
                ? "The customer cancelled this in the chat."
                : "Your team cancelled this."}
            </p>
          ) : booking.movedFrom ? (
            <p className="mb-4 rounded-xl bg-muted px-3.5 py-2.5 text-sm">
              <span>The customer moved this in the chat. It was</span>{" "}
              <span className="font-semibold" translate="no">
                {`${dates.short(booking.movedFrom)}, ${clockOf(booking.movedFrom)}`}
              </span>
            </p>
          ) : null}

          <div className="flex items-baseline justify-between gap-4 border-t border-[var(--console-hairline-soft)] pt-3.5 text-[0.9375rem]">
            <span className="min-w-0 font-semibold break-words" translate="no">
              {booking.serviceName}
            </span>
            {booking.price === undefined ? null : (
              <span className="shrink-0 font-semibold tabular-nums">
                {money(booking.price)}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">
            <span>{`${booking.minutes} min`}</span>
          </p>

          <div
            className="mt-6 space-y-1 text-[0.9375rem] leading-relaxed"
            translate="no"
          >
            {booking.customerName ? (
              <p className="font-semibold break-words">
                {booking.customerName}
              </p>
            ) : null}
            {booking.phone ? (
              <p className="tabular-nums">{formatPhone(booking.phone)}</p>
            ) : null}
            {booking.note ? (
              <p className="break-words text-muted-foreground">
                {booking.note}
              </p>
            ) : null}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            <span translate="no">{`№${booking.number}`}</span>
            {" · "}
            <span>{CHANNEL_LABELS[booking.channel]}</span>
          </p>

          {isMoving ? (
            <MoveForm
              booking={booking}
              onCancel={() => setIsMoving(false)}
              onMoved={onMoved}
            />
          ) : (
            <div className="mt-5 flex flex-wrap gap-2">
              {booking.phone ? (
                <Button asChild size="sm" variant="secondary">
                  <a href={`tel:${booking.phone}`}>
                    <PhoneIcon data-icon="inline-start" />
                    Call
                  </a>
                </Button>
              ) : null}
              {booking.conversationId ? (
                <Button asChild size="sm" variant="secondary">
                  <Link href={`/conversations/${booking.conversationId}`}>
                    <MessageCircleIcon data-icon="inline-start" />
                    Open chat
                  </Link>
                </Button>
              ) : null}
              {isBooked ? (
                <Button
                  onClick={() => setIsMoving(true)}
                  size="sm"
                  variant="secondary"
                >
                  <CalendarClockIcon data-icon="inline-start" />
                  Change time
                </Button>
              ) : null}
            </div>
          )}
        </div>

        {isMoving ? null : (
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--console-hairline-soft)] px-5 py-4">
            {isBooked ? (
              <>
                {hasDayCome ? (
                  <>
                    <Button onClick={() => void setStatus(booking, "done")}>
                      Came
                    </Button>
                    <Button
                      onClick={() => void setStatus(booking, "no_show")}
                      variant="secondary"
                    >
                      Did not come
                    </Button>
                  </>
                ) : null}
                <Button
                  className={hasDayCome ? "ml-auto" : undefined}
                  onClick={() => setIsConfirmingCancel(true)}
                  variant={hasDayCome ? "ghost" : "secondary"}
                >
                  Cancel booking
                </Button>
              </>
            ) : (
              <Button
                onClick={() => void setStatus(booking, "booked")}
                variant="secondary"
              >
                Back to booked
              </Button>
            )}
          </div>
        )}

        <AlertDialog
          onOpenChange={setIsConfirmingCancel}
          open={isConfirmingCancel}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Cancel this booking?</AlertDialogTitle>
              <AlertDialogDescription>
                The time opens up for other customers. This customer isn&apos;t
                told, so call or write to them.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep it</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => void setStatus(booking, "cancelled")}
                variant="destructive"
              >
                Cancel booking
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
  )
}
