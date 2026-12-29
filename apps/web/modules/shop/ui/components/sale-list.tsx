"use client"

import { useState } from "react"
import { useMutation } from "convex/react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { lastSaleDay } from "@workspace/backend/lib/sale"
import { Button } from "@workspace/ui/components/button"

import { errorText } from "../../lib/money"
import { useDayLabel } from "../../lib/promo-date"
import type { ShopProduct } from "./product-sheet"
import { SalePrice } from "./sale-price"
import { ProductPhoto } from "./shop-parts"

/** Everything on sale and until when, each with a way to end it. */
export const SaleList = ({
  products,
  onOpen,
}: {
  products: ShopProduct[]
  onOpen: (product: ShopProduct) => void
}) => {
  const endSale = useMutation(api.private.products.endSaleNow)
  const dayLabel = useDayLabel()
  const [ending, setEnding] = useState<string | null>(null)

  const untilWords = (saleEndsAt: number) => {
    const day = lastSaleDay(saleEndsAt)

    // A sale is never longer than a year, so the year says nothing.
    return `Until ${dayLabel(day, day)}`
  }

  const end = async (product: ShopProduct) => {
    setEnding(product._id)

    try {
      await endSale({ productId: product._id })
      toast.success("The sale has ended")
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
    } finally {
      setEnding(null)
    }
  }

  return (
    <section className="report-panel overflow-hidden">
      <h2 className="report-section-title px-5 py-4 sm:px-6">
        {products.length === 1
          ? "1 product at a sale price"
          : `${products.length} products at a sale price`}
      </h2>
      <ul>
        {products.map((product) => (
          <li
            className="shop-row flex items-center gap-3.5 px-5 py-3 sm:px-6"
            key={product._id}
          >
            <ProductPhoto url={product.imageUrl} />
            <button
              className="shop-row-open min-w-0 flex-1"
              onClick={() => onOpen(product)}
              type="button"
            >
              <span
                className="block truncate text-[0.9375rem] font-semibold"
                translate="no"
              >
                {product.name}
              </span>
              <span className="block text-[0.875rem] tabular-nums">
                <SalePrice product={product} />
              </span>
              <span className="block text-[0.8125rem] text-muted-foreground">
                {product.saleEndsAt
                  ? untilWords(product.saleEndsAt)
                  : "Until you end it"}
              </span>
            </button>
            <Button
              className="relative z-10 shrink-0"
              disabled={ending === product._id}
              onClick={() => void end(product)}
              size="sm"
              variant="secondary"
            >
              End now
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
