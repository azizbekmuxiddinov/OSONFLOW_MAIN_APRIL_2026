"use client"

import { useState } from "react"
import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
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
import { Input } from "@workspace/ui/components/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { Textarea } from "@workspace/ui/components/textarea"

import { useLanguage } from "@/lib/i18n/language-provider"
import { errorText } from "@/modules/shop/lib/money"
import { FormField, NumberInput } from "@/modules/shop/ui/components/shop-parts"
import "../styles/bookings.css"

export type Service = FunctionReturnType<
  typeof api.private.services.getSetup
>["services"][number]

const COMMON_MINUTES = [15, 30, 45, 60, 90, 120]

export const ServiceSheet = ({
  service,
  onClose,
}: {
  /** Null for a new one. */
  service: Service | null
  onClose: () => void
}) => {
  const { language } = useLanguage()
  const create = useMutation(api.private.services.create)
  const update = useMutation(api.private.services.update)
  const remove = useMutation(api.private.services.remove)
  const [name, setName] = useState(service?.name ?? "")
  const [minutes, setMinutes] = useState<number | undefined>(
    service?.minutes ?? 30
  )
  const [price, setPrice] = useState(service?.price)
  const [description, setDescription] = useState(service?.description ?? "")
  const [isSaving, setIsSaving] = useState(false)
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)

  const save = async (event: React.FormEvent) => {
    event.preventDefault()

    if (!minutes) {
      document.getElementById("service-minutes")?.focus()
      return
    }

    setIsSaving(true)

    try {
      const fields = {
        name,
        minutes,
        price,
        description: description.trim() || undefined,
      }

      if (service) {
        await update({ serviceId: service._id, ...fields })
      } else {
        await create(fields)
      }

      toast.success(service ? "Saved" : "Service added")
      onClose()
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
      setIsSaving(false)
    }
  }

  const deleteService = async () => {
    if (!service) return

    try {
      await remove({ serviceId: service._id })
      toast.success("Service deleted")
      onClose()
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
    }
  }

  return (
    <Sheet onOpenChange={(open) => !open && onClose()} open>
      <SheetContent className="gap-0 p-0 sm:max-w-[440px]!" side="right">
        <SheetHeader className="px-5 pt-5 pb-3">
          <SheetTitle className="text-[1.1875rem] tracking-[-0.02em]">
            {service ? "Edit service" : "New service"}
          </SheetTitle>
          <SheetDescription>
            Your assistant tells customers exactly what you write here.
          </SheetDescription>
        </SheetHeader>
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={save}>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-3">
            <FormField id="service-name" label="What you do">
              <Input
                autoFocus={!service}
                id="service-name"
                maxLength={80}
                onChange={(event) => setName(event.target.value)}
                placeholder="Haircut"
                required
                value={name}
              />
            </FormField>
            <FormField id="service-minutes" label="How long it takes">
              <NumberInput
                id="service-minutes"
                maxLength={3}
                onChange={setMinutes}
                required
                suffix="min"
                value={minutes}
              />
              <div className="flex flex-wrap gap-1.5 pt-1" translate="no">
                {COMMON_MINUTES.map((item) => (
                  <button
                    aria-pressed={item === minutes}
                    className="booking-chip"
                    key={item}
                    onClick={() => setMinutes(item)}
                    type="button"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </FormField>
            <FormField
              hint="Leave it empty if the price depends on the customer."
              id="service-price"
              label="Price"
            >
              <NumberInput
                id="service-price"
                onChange={setPrice}
                suffix={language === "ru" ? "сум" : "so'm"}
                value={price}
              />
            </FormField>
            <FormField
              hint="What is included, who does it, how to prepare."
              id="service-description"
              label="Description"
            >
              <Textarea
                id="service-description"
                maxLength={500}
                onChange={(event) => setDescription(event.target.value)}
                rows={3}
                value={description}
              />
            </FormField>
          </div>
          <div className="flex items-center gap-2 border-t border-[var(--console-hairline-soft)] px-5 py-4">
            <Button disabled={isSaving} type="submit">
              {isSaving ? "Saving…" : service ? "Save" : "Add service"}
            </Button>
            <Button onClick={onClose} type="button" variant="ghost">
              Cancel
            </Button>
            {service ? (
              <Button
                className="ml-auto text-destructive"
                onClick={() => setIsConfirmingDelete(true)}
                type="button"
                variant="ghost"
              >
                Delete
              </Button>
            ) : null}
          </div>
        </form>

        <AlertDialog
          onOpenChange={setIsConfirmingDelete}
          open={isConfirmingDelete}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this service?</AlertDialogTitle>
              <AlertDialogDescription>
                Customers can no longer book it. Bookings already made stay as
                they are.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep it</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => void deleteService()}
                variant="destructive"
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
  )
}
