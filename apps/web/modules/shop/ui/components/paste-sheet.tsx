"use client"

import { useMemo, useState } from "react"
import { useMutation } from "convex/react"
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

import { errorText, useMoney } from "../../lib/money"
import { parsePastedProducts } from "../../lib/paste"
import { FormField } from "./shop-parts"

const PREVIEW_ROWS = 6

/** Many products at once, copied straight out of a spreadsheet. */
export const PasteSheet = ({ onClose }: { onClose: () => void }) => {
  const createMany = useMutation(api.private.products.createMany)
  const money = useMoney()
  const [text, setText] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const { products, unread } = useMemo(() => parsePastedProducts(text), [text])
  const more = products.length - PREVIEW_ROWS

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    setIsSaving(true)

    try {
      const { added, skipped } = await createMany({ products })
      toast.success(
        added === 1 ? "1 product added" : `${added} products added`,
        {
          description: skipped
            ? `${skipped} skipped, already on your list`
            : undefined,
        }
      )
      onClose()
    } catch (error) {
      toast.error(errorText(error, "Couldn't add the products. Try again."))
      setIsSaving(false)
    }
  }

  return (
    <Sheet onOpenChange={(open) => !open && onClose()} open>
      <SheetContent className="gap-0 p-0 sm:max-w-[480px]!" side="right">
        <SheetHeader className="px-5 pt-5 pb-3">
          <SheetTitle className="text-[1.1875rem] tracking-[-0.02em]">
            Paste a list
          </SheetTitle>
          <SheetDescription>
            Copy rows from Excel or Google Sheets and paste them here.
          </SheetDescription>
        </SheetHeader>
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={save}>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-3">
            <FormField
              hint="Columns in this order: name, price, how many left, description. The last two can be empty."
              id="paste-products"
              label="Your products"
            >
              <Textarea
                autoFocus
                className="max-h-64 min-h-36 font-mono text-xs"
                id="paste-products"
                onChange={(event) => setText(event.target.value)}
                value={text}
              />
            </FormField>

            {products.length ? (
              <div>
                <ul>
                  {products.slice(0, PREVIEW_ROWS).map((product, index) => (
                    <li
                      className="flex items-baseline justify-between gap-4 border-b border-[var(--console-hairline-soft)] py-2 text-sm"
                      key={index}
                      translate="no"
                    >
                      <span className="truncate">{product.name}</span>
                      <span className="shrink-0 tabular-nums">
                        {money(product.price)}
                      </span>
                    </li>
                  ))}
                </ul>
                {more > 0 ? (
                  <p className="pt-2 text-sm text-muted-foreground">
                    {`and ${more} more`}
                  </p>
                ) : null}
              </div>
            ) : null}
            {unread > 0 ? (
              <p className="text-sm text-muted-foreground">
                {unread === 1
                  ? "1 row has no price and will be left out"
                  : `${unread} rows have no price and will be left out`}
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-2 border-t border-[var(--console-hairline-soft)] px-5 py-4">
            <Button disabled={isSaving || !products.length} type="submit">
              {isSaving
                ? "Adding…"
                : products.length > 1
                  ? `Add ${products.length} products`
                  : "Add products"}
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
