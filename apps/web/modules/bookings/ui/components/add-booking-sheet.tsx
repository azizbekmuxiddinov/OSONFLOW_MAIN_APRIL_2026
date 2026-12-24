"use client"

import { useState } from "react"
import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import { dayOf } from "@workspace/backend/lib/bookingTimes"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { Textarea } from "@workspace/ui/components/textarea"

import { errorText } from "@/modules/shop/lib/money"
import { FormField } from "@/modules/shop/ui/components/shop-parts"
import { TimePicker } from "./booking-parts"

type Service = FunctionReturnType<
  typeof api.private.bookings.getOverview
>["services"][number]

/** A booking taken over the phone or at the counter. */
export const AddBookingSheet = ({
  services,
  initialDay,
  onClose,
  onAdded,
}: {
  services: Service[]
  initialDay: string
  onClose: () => void
  onAdded: (day: string) => void
}) => {
  const create = useMutation(api.private.bookings.create)
  const [serviceId, setServiceId] = useState<Id<"services"> | undefined>(
    services[0]?._id
  )
  const [day, setDay] = useState(initialDay)
  const [start, setStart] = useState<number | null>(null)
  const [customerName, setCustomerName] = useState("")
  const [phone, setPhone] = useState("")
  const [note, setNote] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const isReady =
    serviceId !== undefined &&
    start !== null &&
    Boolean(customerName.trim() || phone.trim())

  const save = async (event: React.FormEvent) => {
    event.preventDefault()

    if (!serviceId || start === null) return

    setIsSaving(true)

    try {
      await create({ serviceId, start, customerName, phone, note })
      toast.success("Booking added")
      onAdded(dayOf(start))
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
      setIsSaving(false)
    }
  }

  return (
    <Sheet onOpenChange={(open) => !open && onClose()} open>
      <SheetContent className="gap-0 p-0 sm:max-w-[440px]!" side="right">
        <SheetHeader className="px-5 pt-5 pb-3">
          <SheetTitle className="text-[1.1875rem] tracking-[-0.02em]">
            Add booking
          </SheetTitle>
          <SheetDescription>
            For customers who call or walk in. The time is then taken in the
            chat too.
          </SheetDescription>
        </SheetHeader>
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={save}>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-3">
            <FormField id="booking-service" label="Service">
              <Select
                onValueChange={(value) => {
                  setServiceId(value as Id<"services">)
                  setStart(null)
                }}
                value={serviceId}
              >
                <SelectTrigger
                  className="w-full"
                  id="booking-service"
                  translate="no"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {services.map((service) => (
                    <SelectItem
                      key={service._id}
                      translate="no"
                      value={service._id}
                    >
                      {service.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <TimePicker
              day={day}
              idPrefix="booking"
              onDay={setDay}
              onStart={setStart}
              serviceId={serviceId}
              start={start}
            />
            <FormField id="booking-name" label="Customer's name">
              <Input
                autoComplete="off"
                id="booking-name"
                maxLength={80}
                onChange={(event) => setCustomerName(event.target.value)}
                value={customerName}
              />
            </FormField>
            <FormField id="booking-phone" label="Phone">
              <Input
                autoComplete="off"
                id="booking-phone"
                inputMode="tel"
                maxLength={30}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="90 123 45 67"
                value={phone}
              />
            </FormField>
            <FormField id="booking-note" label="Note">
              <Textarea
                id="booking-note"
                maxLength={500}
                onChange={(event) => setNote(event.target.value)}
                rows={2}
                value={note}
              />
            </FormField>
          </div>
          <div className="flex items-center gap-2 border-t border-[var(--console-hairline-soft)] px-5 py-4">
            <Button disabled={isSaving || !isReady} type="submit">
              {isSaving ? "Saving…" : "Add booking"}
            </Button>
            <Button onClick={onClose} type="button" variant="ghost">
              Cancel
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
