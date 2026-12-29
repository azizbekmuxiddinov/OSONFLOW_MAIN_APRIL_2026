"use client"

import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"

import { errorText } from "@/modules/shop/lib/money"
import { FormField } from "@/modules/shop/ui/components/shop-parts"

/** A name and a phone: all a courier needs to have. */
export const CourierForm = ({
  courier,
  submit,
  onSave,
  onCancel,
}: {
  courier?: { name: string; phone?: string }
  submit: string
  onSave: (fields: { name: string; phone?: string }) => Promise<void>
  onCancel?: () => void
}) => {
  const [name, setName] = useState(courier?.name ?? "")
  const [phone, setPhone] = useState(courier?.phone ?? "")
  const [isSaving, setIsSaving] = useState(false)

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    setIsSaving(true)

    try {
      await onSave({ name, phone: phone.trim() || undefined })
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
      setIsSaving(false)
    }
  }

  return (
    <form className="space-y-5" onSubmit={save}>
      <FormField id="courier-name" label="Courier's name">
        <Input
          autoComplete="off"
          autoFocus
          id="courier-name"
          maxLength={60}
          onChange={(event) => setName(event.target.value)}
          required
          translate="no"
          value={name}
        />
      </FormField>
      <FormField
        hint="So you can call them from an order. You can leave it empty."
        id="courier-phone"
        label="Phone"
      >
        <Input
          autoComplete="off"
          id="courier-phone"
          inputMode="tel"
          maxLength={30}
          onChange={(event) => setPhone(event.target.value)}
          placeholder="+998 90 123 45 67"
          translate="no"
          value={phone}
        />
      </FormField>
      <div className="flex gap-2">
        <Button disabled={isSaving} type="submit">
          {isSaving ? "Saving…" : submit}
        </Button>
        {onCancel ? (
          <Button onClick={onCancel} type="button" variant="ghost">
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  )
}
