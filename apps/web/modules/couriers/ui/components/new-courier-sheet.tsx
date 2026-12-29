"use client"

import { useState } from "react"
import { useAction } from "convex/react"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"

import { CourierForm } from "./courier-form"
import { CourierLinkPart } from "./courier-link-part"

export const NewCourierSheet = ({ onClose }: { onClose: () => void }) => {
  const create = useAction(api.private.couriers.create)
  const [made, setMade] = useState<{ name: string; token: string } | null>(null)

  return (
    <Sheet onOpenChange={(open) => !open && onClose()} open>
      <SheetContent className="gap-0 p-0 sm:max-w-[440px]!" side="right">
        <SheetHeader className="px-5 pt-5 pb-3">
          <SheetTitle className="text-[1.1875rem] tracking-[-0.02em]">
            {made ? "Now send the link" : "New courier"}
          </SheetTitle>
          <SheetDescription>
            {made
              ? "The courier is added. Give them orders on the Orders page."
              : "They get a private link with their orders. Nothing to install."}
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
          {made ? (
            <>
              <CourierLinkPart name={made.name} token={made.token} />
              <Button className="mt-6" onClick={onClose} variant="ghost">
                Done
              </Button>
            </>
          ) : (
            <CourierForm
              onSave={async (fields) => {
                const { token } = await create(fields)
                setMade({ name: fields.name.trim(), token })
              }}
              submit="Add courier"
            />
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
