"use client"

import { useState } from "react"
import { useMutation } from "convex/react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import {
  daysUntilHonest,
  MAX_SALE_PERCENT,
  normalPriceOf,
  pricePercentOff,
} from "@workspace/backend/lib/sale"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { Tabs, TabsList, TabsTrigger } from "@workspace/ui/components/tabs"

import { errorText, useMoney } from "../../lib/money"
import { dayOf } from "../../lib/promo-date"
import type { ShopProduct } from "./product-sheet"
import { FormField, NumberInput } from "./shop-parts"

type Kind = "percent" | "fixed"

/** Several products at once. Every new price is seen before it is saved. */
export const SaleSheet = ({
  products,
  onClose,
  onStarted,
}: {
  products: ShopProduct[]
  onClose: () => void
  onStarted: () => void
}) => {
  const startSales = useMutation(api.private.products.startSales)
  const money = useMoney()
  const [now] = useState(() => Date.now())
  const [kind, setKind] = useState<Kind>("percent")
  const [value, setValue] = useState<number | undefined>()
  const [lastDay, setLastDay] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const today = dayOf(now)

  const rows = products.map((product) => {
    const normal = normalPriceOf(product)
    const isOnSale = product.regularPrice !== undefined
    const price = !value
      ? null
      : kind === "fixed"
        ? value
        : pricePercentOff(normal, Math.min(value, MAX_SALE_PERCENT))
    const wait = isOnSale ? 0 : daysUntilHonest(normal, product.raised, now)

    return {
      product,
      normal,
      price,
      problem:
        wait > 0
          ? wait === 1
            ? "You raised this price less than 7 days ago, so it can't be crossed out yet. 1 more day."
            : `You raised this price less than 7 days ago, so it can't be crossed out yet. ${wait} more days.`
          : price !== null && !(price > 0 && price < normal)
            ? "The sale price has to be lower than the normal price."
            : null,
    }
  })
  const ready = rows.flatMap((row) =>
    row.price !== null && !row.problem
      ? [
          {
            productId: row.product._id,
            normalPrice: row.normal,
            price: row.price,
          },
        ]
      : []
  )

  const save = async (event: React.FormEvent) => {
    event.preventDefault()

    if (!value) {
      document.getElementById("sale-value")?.focus()
      return
    }

    setIsSaving(true)

    try {
      const { started, skipped } = await startSales({
        items: ready,
        lastDay: lastDay || undefined,
      })

      toast.success(
        started === 1 ? "The sale has started" : `${started} products on sale`,
        skipped
          ? {
              description:
                "Some prices changed meanwhile, so those products were left as they are.",
            }
          : undefined
      )
      onStarted()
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
            Put on sale
          </SheetTitle>
          <SheetDescription>
            It starts right away. Customers see the normal price crossed out and
            the last day, and your assistant charges the new price.
          </SheetDescription>
        </SheetHeader>
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={save}>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-3">
            <Tabs
              onValueChange={(next) => {
                setKind(next as Kind)
                setValue(undefined)
              }}
              value={kind}
            >
              <TabsList aria-label="How to lower the price">
                <TabsTrigger className="px-3" value="percent">
                  Percent off
                </TabsTrigger>
                <TabsTrigger className="px-3" value="fixed">
                  One price
                </TabsTrigger>
              </TabsList>
            </Tabs>
            <FormField
              hint={
                kind === "percent"
                  ? "New prices are rounded down, so customers never pay more than you promise."
                  : "Every product you chose will cost this much."
              }
              id="sale-value"
              label={kind === "percent" ? "How much off" : "Sale price"}
            >
              <NumberInput
                autoFocus
                id="sale-value"
                onChange={(next) =>
                  setValue(
                    kind === "percent" && next !== undefined
                      ? Math.min(next, MAX_SALE_PERCENT)
                      : next
                  )
                }
                placeholder={kind === "percent" ? "20" : "690\u00a0000"}
                required
                suffix={kind === "percent" ? "%" : "so'm"}
                value={value}
              />
            </FormField>
            <FormField
              hint="After this day the normal price comes back by itself. Leave it empty to end the sale yourself."
              id="sale-last-day"
              label="Last day"
            >
              <Input
                id="sale-last-day"
                min={today}
                onChange={(event) => setLastDay(event.target.value)}
                type="date"
                value={lastDay}
              />
            </FormField>

            <div>
              <h3 className="text-sm font-medium">New prices</h3>
              <ul className="mt-1">
                {rows.map(({ product, normal, price, problem }) => (
                  <li
                    className="border-t border-[var(--console-hairline-soft)] py-2.5 text-sm first:border-t-0"
                    key={product._id}
                  >
                    <span className="flex items-baseline justify-between gap-4">
                      <span className="min-w-0 truncate" translate="no">
                        {product.name}
                      </span>
                      <span className="shrink-0 text-right tabular-nums">
                        {price !== null && !problem ? (
                          <>
                            <s className="text-[0.8125rem] text-muted-foreground">
                              {money(normal)}
                            </s>{" "}
                            <span className="font-semibold">
                              {money(price)}
                            </span>
                          </>
                        ) : (
                          <span>{money(normal)}</span>
                        )}
                      </span>
                    </span>
                    {problem ? (
                      <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                        {problem}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="flex items-center gap-2 border-t border-[var(--console-hairline-soft)] px-5 py-4">
            <Button
              disabled={isSaving || (value !== undefined && !ready.length)}
              type="submit"
            >
              {isSaving ? "Saving…" : "Start the sale"}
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
