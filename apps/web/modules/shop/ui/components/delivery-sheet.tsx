"use client"

import { useState } from "react"
import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { Textarea } from "@workspace/ui/components/textarea"

import { errorText } from "../../lib/money"
import { FormField, NumberInput } from "./shop-parts"

export type ShopSettings = FunctionReturnType<
  typeof api.private.products.getShop
>["settings"]

export const DeliverySheet = ({
  settings,
  onClose,
}: {
  settings: ShopSettings
  onClose: () => void
}) => {
  const saveSettings = useMutation(api.private.products.saveSettings)
  const [deliveryFee, setDeliveryFee] = useState(settings.deliveryFee)
  const [freeFrom, setFreeFrom] = useState(settings.freeDeliveryFrom)
  const [note, setNote] = useState(settings.deliveryNote ?? "")
  const [isSaving, setIsSaving] = useState(false)

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    setIsSaving(true)

    try {
      await saveSettings({
        takesOrders: settings.takesOrders,
        deliveryFee,
        freeDeliveryFrom: deliveryFee ? freeFrom : undefined,
        deliveryNote: note,
      })
      toast.success("Saved")
      onClose()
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
            Delivery
          </SheetTitle>
          <SheetDescription>
            Your assistant adds this to every order. Customers pay in cash when
            it arrives.
          </SheetDescription>
        </SheetHeader>
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={save}>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-3">
            <FormField
              hint="Leave it empty if delivery is free."
              id="delivery-fee"
              label="Delivery price"
            >
              <NumberInput
                id="delivery-fee"
                onChange={setDeliveryFee}
                suffix="so'm"
                value={deliveryFee}
              />
            </FormField>
            {deliveryFee ? (
              <FormField
                hint="Leave it empty to charge for every delivery."
                id="delivery-free-from"
                label="Free for orders from"
              >
                <NumberInput
                  id="delivery-free-from"
                  onChange={setFreeFrom}
                  suffix="so'm"
                  value={freeFrom}
                />
              </FormField>
            ) : null}
            <FormField
              hint="Your assistant answers questions about delivery with this."
              id="delivery-note"
              label="Where and how fast you deliver"
            >
              <Textarea
                id="delivery-note"
                maxLength={500}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Tashkent in one day, other regions in three"
                rows={3}
                value={note}
              />
            </FormField>
          </div>
          <div className="flex items-center gap-2 border-t border-[var(--console-hairline-soft)] px-5 py-4">
            <Button disabled={isSaving} type="submit">
              {isSaving ? "Saving…" : "Save"}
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
