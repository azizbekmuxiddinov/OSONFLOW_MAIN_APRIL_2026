"use client"

import { useQuery } from "convex/react"
import { XIcon } from "lucide-react"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import { MAX_GOES_WITH } from "@workspace/backend/lib/loyalty"
import { Button } from "@workspace/ui/components/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"

import { ProductPhoto } from "@/modules/shop/ui/components/shop-parts"

/** Up to three products the assistant may suggest with this one. */
export const GoesWithField = ({
  productId,
  value,
  onChange,
}: {
  productId: Id<"products"> | undefined
  value: Id<"products">[]
  onChange: (value: Id<"products">[]) => void
}) => {
  const shop = useQuery(api.private.products.getShop, {})
  const ideas = useQuery(
    api.private.loyalty.getPairIdeas,
    productId && value.length === 0 ? { productId } : "skip"
  )
  const products = (shop?.products ?? []).filter(
    (product) => product._id !== productId
  )
  const chosen = value.flatMap(
    (id) => products.find((product) => product._id === id) ?? []
  )
  const rest = products
    .filter((product) => product.isActive && !value.includes(product._id))
    .sort((left, right) => left.name.localeCompare(right.name))
  const idea = value.length === 0 ? ideas?.[0] : undefined

  if (shop && products.length === 0) {
    return null
  }

  return (
    <div className="space-y-2.5 border-t border-[var(--console-hairline-soft)] pt-5">
      <div>
        <h3 className="text-sm font-medium" id="goes-with">
          Goes well with
        </h3>
        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
          Your assistant suggests one of these, once, when a customer orders
          this product.
        </p>
      </div>
      {chosen.length ? (
        <ul className="space-y-1.5">
          {chosen.map((product) => (
            <li className="flex items-center gap-2.5" key={product._id}>
              <ProductPhoto className="size-8" url={product.imageUrl} />
              <span className="min-w-0 flex-1 truncate text-sm" translate="no">
                {product.name}
              </span>
              <Button
                aria-label="Remove"
                onClick={() =>
                  onChange(value.filter((id) => id !== product._id))
                }
                size="icon-sm"
                type="button"
                variant="ghost"
              >
                <XIcon />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      {chosen.length < MAX_GOES_WITH && rest.length ? (
        <Select
          // A new key puts the placeholder back after each choice.
          key={value.join()}
          onValueChange={(id) =>
            onChange([
              ...chosen.map((product) => product._id),
              id as Id<"products">,
            ])
          }
        >
          <SelectTrigger aria-labelledby="goes-with" className="w-full">
            <SelectValue placeholder="Choose a product" />
          </SelectTrigger>
          <SelectContent translate="no">
            {rest.map((product) => (
              <SelectItem key={product._id} value={product._id}>
                {product.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}
      {idea ? (
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 text-xs leading-relaxed text-muted-foreground">
            <span className="font-semibold text-foreground" translate="no">
              {idea.withName}
            </span>{" "}
            <span>{`Bought together in ${idea.orders} orders`}</span>
          </p>
          <Button
            onClick={() => onChange([idea.withId])}
            size="sm"
            type="button"
            variant="ghost"
          >
            Add it
          </Button>
        </div>
      ) : null}
    </div>
  )
}
