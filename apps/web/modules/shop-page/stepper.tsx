"use client"

import { MinusIcon, PlusIcon } from "lucide-react"

import {
  SHOP_CART_COPY,
  type ShopLanguage,
} from "@workspace/ui/lib/shop-window"

/** − 2 + */
export const Stepper = ({
  name,
  quantity,
  max,
  language,
  onChange,
}: {
  name: string
  quantity: number
  max: number
  language: ShopLanguage
  onChange: (quantity: number) => void
}) => {
  const copy = SHOP_CART_COPY[language]

  return (
    <span className="shop-stepper">
      <button
        aria-label={copy.removeOne(name)}
        onClick={() => onChange(quantity - 1)}
        type="button"
      >
        <MinusIcon size={18} />
      </button>
      <span aria-live="polite">{quantity}</span>
      <button
        aria-label={copy.addOne(name)}
        disabled={quantity >= max}
        onClick={() => onChange(quantity + 1)}
        type="button"
      >
        <PlusIcon size={18} />
      </button>
    </span>
  )
}
