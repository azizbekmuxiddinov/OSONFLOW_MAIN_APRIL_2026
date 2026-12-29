"use client"

import { priceNow } from "@workspace/backend/lib/sale"

import { useMoney } from "../../lib/money"

/** What is charged now, and on a sale the normal price crossed out beside it. */
export const SalePrice = ({
  product,
}: {
  product: { price: number; regularPrice?: number; saleEndsAt?: number }
}) => {
  const money = useMoney()
  const { price, regularPrice } = priceNow(product)

  return (
    <>
      <span>{money(price)}</span>
      {regularPrice ? (
        <>
          {" "}
          <s className="text-[0.86em] font-normal text-muted-foreground">
            {money(regularPrice)}
          </s>
        </>
      ) : null}
    </>
  )
}
