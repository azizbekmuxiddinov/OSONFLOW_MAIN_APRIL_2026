import { ORDER_DETAILS } from "@workspace/backend/lib/workflowOrder"
import { DEFAULT_SHOWN_PRODUCTS } from "@workspace/backend/lib/workflowProducts"

import { createId } from "./graph"
import type {
  OrderDetailName,
  OrderNodeData,
  ProductsNodeData,
  SplitNodeData,
  WaitNodeData,
} from "./types"

export const ORDER_DETAIL_NAMES: readonly OrderDetailName[] = ORDER_DETAILS

/** What each shop step starts out as, on the canvas and in ready-made flows. */
export const newProducts = (
  data: Partial<ProductsNodeData> = {}
): ProductsNodeData => ({
  label: "Products",
  source: "newest",
  text: "",
  productIds: [],
  query: "{{lastInput}}",
  maxPrice: "",
  limit: DEFAULT_SHOWN_PRODUCTS,
  buttonLabel: "",
  offerNone: true,
  noneLabel: "",
  productVariable: "product",
  priceVariable: "price",
  ...data,
})

export const newOrder = (data: Partial<OrderNodeData> = {}): OrderNodeData => ({
  label: "Take an order",
  product: "{{product}}",
  promoCode: "",
  ...data,
})

export const newWait = (data: Partial<WaitNodeData> = {}): WaitNodeData => ({
  label: "Wait",
  amount: 1,
  unit: "days",
  ...data,
})

export const newSplit = (): SplitNodeData => ({
  label: "Split",
  paths: [
    { id: createId("path"), name: "", percent: 50 },
    { id: createId("path"), name: "", percent: 50 },
  ],
})

/** Shares a hundred between the paths as evenly as whole percents allow. */
export const evenShares = (count: number) =>
  Array.from(
    { length: count },
    (_, index) => Math.floor(100 / count) + (index < 100 % count ? 1 : 0)
  )

/**
 * Sets one path's share and lets the others make up the rest in the same
 * proportions, so the percents always come to a hundred.
 */
export const withShare = (
  paths: SplitNodeData["paths"],
  id: string,
  wanted: number
): SplitNodeData["paths"] => {
  const percent = Math.min(100, Math.max(0, Math.round(wanted) || 0))
  const others = paths.filter((path) => path.id !== id)
  const before = others.reduce((sum, path) => sum + path.percent, 0)
  let left = 100 - percent

  const shares = new Map(
    others.map((path, index) => {
      const share =
        index === others.length - 1
          ? left
          : Math.min(
              left,
              Math.round(
                (100 - percent) *
                  (before > 0 ? path.percent / before : 1 / others.length)
              )
            )
      left -= share
      return [path.id, share]
    })
  )

  return paths.map((path) => ({
    ...path,
    percent: path.id === id ? percent : (shares.get(path.id) ?? 0),
  }))
}
