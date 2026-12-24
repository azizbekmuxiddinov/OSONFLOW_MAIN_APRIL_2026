"use client"

import { useState } from "react"
import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { Trash2Icon } from "lucide-react"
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
import { Switch } from "@workspace/ui/components/switch"
import { Tabs, TabsList, TabsTrigger } from "@workspace/ui/components/tabs"

import { errorText } from "../../lib/money"
import { dayOf, lastDayOf } from "../../lib/promo-date"
import { FormField, NumberInput } from "./shop-parts"

export type Promo = FunctionReturnType<
  typeof api.private.promos.getAll
>["promos"][number]

/** Makes a promo code, or edits the one it was opened with. */
export const PromoSheet = ({
  promo,
  onClose,
}: {
  promo: Promo | null
  onClose: () => void
}) => {
  const create = useMutation(api.private.promos.create)
  const update = useMutation(api.private.promos.update)
  const remove = useMutation(api.private.promos.remove)

  const [today] = useState(() => dayOf(Date.now()))
  const [code, setCode] = useState(promo?.code ?? "")
  const [kind, setKind] = useState<Promo["kind"]>(promo?.kind ?? "percent")
  const [value, setValue] = useState(promo?.value)
  const [minOrder, setMinOrder] = useState(promo?.minOrder)
  const [lastDay, setLastDay] = useState(
    promo?.endsAt === undefined ? "" : lastDayOf(promo.endsAt)
  )
  const [maxUses, setMaxUses] = useState(promo?.maxUses)
  const [oncePerCustomer, setOncePerCustomer] = useState(
    promo?.oncePerCustomer ?? false
  )
  const [isSaving, setIsSaving] = useState(false)
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)

  const save = async (event: React.FormEvent) => {
    event.preventDefault()

    if (!value) {
      document.getElementById("promo-value")?.focus()
      return
    }

    setIsSaving(true)

    try {
      const fields = {
        code,
        kind,
        value,
        minOrder,
        lastDay: lastDay || undefined,
        maxUses,
        oncePerCustomer,
      }

      if (promo) {
        await update({ promoCodeId: promo._id, ...fields })
      } else {
        await create(fields)
      }

      toast.success(promo ? "Saved" : "Promo code is ready")
      onClose()
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
      setIsSaving(false)
    }
  }

  const deletePromo = async () => {
    if (!promo) return

    try {
      await remove({ promoCodeId: promo._id })
      toast.success("Promo code deleted")
      onClose()
    } catch (error) {
      toast.error(errorText(error, "Couldn't delete the code. Try again."))
    }
  }

  return (
    <Sheet onOpenChange={(open) => !open && onClose()} open>
      <SheetContent className="gap-0 p-0 sm:max-w-[440px]!" side="right">
        <SheetHeader className="px-5 pt-5 pb-3">
          <SheetTitle className="text-[1.1875rem] tracking-[-0.02em]">
            {promo ? "Edit promo code" : "New promo code"}
          </SheetTitle>
          <SheetDescription>
            Customers type it in the chat before they order.
          </SheetDescription>
        </SheetHeader>

        <form className="flex min-h-0 flex-1 flex-col" onSubmit={save}>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-3">
            <FormField
              hint="Short and easy to type. Capital or small letters both work."
              id="promo-code"
              label="Promo code"
            >
              <Input
                autoCapitalize="characters"
                autoComplete="off"
                autoFocus={!promo}
                className="font-semibold tracking-[0.02em] uppercase placeholder:font-normal"
                id="promo-code"
                maxLength={20}
                onChange={(event) =>
                  setCode(event.target.value.replace(/\s+/g, ""))
                }
                placeholder="YANGI10"
                required
                spellCheck={false}
                translate="no"
                value={code}
              />
            </FormField>

            <FormField
              hint="It comes off the products, never off delivery. Free delivery still counts from the price before the discount."
              id="promo-value"
              label="Discount"
            >
              <div className="flex items-center gap-2">
                <Tabs
                  onValueChange={(next) => {
                    setKind(next as Promo["kind"])
                    setValue(undefined)
                  }}
                  value={kind}
                >
                  <TabsList aria-label="Discount in">
                    <TabsTrigger className="px-3" value="percent">
                      %
                    </TabsTrigger>
                    <TabsTrigger className="px-3" value="fixed">
                      so&apos;m
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
                <div className="min-w-0 flex-1">
                  <NumberInput
                    id="promo-value"
                    onChange={setValue}
                    placeholder={kind === "percent" ? "10" : "20\u00a0000"}
                    required
                    suffix={kind === "percent" ? "%" : "so'm"}
                    value={value}
                  />
                </div>
              </div>
            </FormField>

            <div className="space-y-5 border-t border-[var(--console-hairline-soft)] pt-5">
              <div>
                <h3 className="text-[0.9375rem] font-semibold">Limits</h3>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  Leave a field empty if you don&apos;t need it.
                </p>
              </div>
              <FormField id="promo-min-order" label="Works on orders from">
                <NumberInput
                  id="promo-min-order"
                  onChange={setMinOrder}
                  suffix="so'm"
                  value={minOrder}
                />
              </FormField>
              <div className="grid grid-cols-2 items-end gap-3">
                <FormField id="promo-last-day" label="Last day">
                  <Input
                    id="promo-last-day"
                    min={
                      lastDay && lastDay < today && promo ? undefined : today
                    }
                    onChange={(event) => setLastDay(event.target.value)}
                    type="date"
                    value={lastDay}
                  />
                </FormField>
                <FormField id="promo-max-uses" label="Total uses">
                  <NumberInput
                    id="promo-max-uses"
                    onChange={setMaxUses}
                    value={maxUses}
                  />
                </FormField>
              </div>
              <div className="flex items-start justify-between gap-4">
                <label className="min-w-0" htmlFor="promo-once">
                  <span className="block text-sm font-medium">
                    Once per customer
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                    We know them by their chat and phone number.
                  </span>
                </label>
                <Switch
                  checked={oncePerCustomer}
                  id="promo-once"
                  onCheckedChange={setOncePerCustomer}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 border-t border-[var(--console-hairline-soft)] px-5 py-4">
            <Button disabled={isSaving} type="submit">
              {isSaving ? "Saving…" : promo ? "Save" : "Create code"}
            </Button>
            <Button onClick={onClose} type="button" variant="ghost">
              Cancel
            </Button>
            {promo ? (
              <Button
                aria-label="Delete promo code"
                className="ml-auto text-muted-foreground hover:text-destructive"
                onClick={() => setIsConfirmingDelete(true)}
                size="icon-lg"
                type="button"
                variant="ghost"
              >
                <Trash2Icon />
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
              <AlertDialogTitle>Delete this promo code?</AlertDialogTitle>
              <AlertDialogDescription>
                It stops working right away. Orders already placed keep their
                discount.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep it</AlertDialogCancel>
              <AlertDialogAction onClick={deletePromo} variant="destructive">
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
  )
}
