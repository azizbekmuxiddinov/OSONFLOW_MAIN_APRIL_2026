"use client"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import { useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { createContext, useContext, useMemo } from "react"

import { stepsOf, type WorkflowNode } from "./graph"
import type { NodeType, SplitNodeData } from "./types"

export type ShopProduct = FunctionReturnType<
  typeof api.private.products.getShop
>["products"][number]

export type SplitPathCount = {
  pathId: string
  taken: number
  ordered: number
  finished: number
}

type WorkflowShop = {
  /** Undefined while loading, or when no step on the canvas needs the shop. */
  products?: ShopProduct[]
  takesOrders?: boolean
  splits: Map<string, { paths: SplitPathCount[]; isCapped: boolean }>
  /** What a path is judged by: orders, or reaching the end without a shop. */
  splitGoal: "ordered" | "finished"
}

export const WorkflowShopContext = createContext<WorkflowShop>({
  splits: new Map(),
  splitGoal: "finished",
})

export const useWorkflowShop = () => useContext(WorkflowShopContext)

const SHOP_STEPS = new Set<NodeType>(["products", "order"])

/**
 * What the shop steps on this canvas need to know: the products by name and
 * how each Split step is doing. Nothing is read for a flow without them.
 */
export const useShopOnCanvas = (
  nodes: WorkflowNode[],
  workflowId: string | null
) => {
  const steps = nodes.flatMap(stepsOf)
  const usesShop = steps.some((step) => SHOP_STEPS.has(step.type))
  const hasOrder = steps.some((step) => step.type === "order")
  // As text, so dragging a card does not ask the server again.
  const wanted = JSON.stringify(
    steps
      .filter((step) => step.type === "split")
      .map((step) => ({
        id: step.id,
        since: (step.data as SplitNodeData).countFrom ?? 0,
      }))
  )
  const splitRequest = useMemo(
    () => JSON.parse(wanted) as Array<{ id: string; since: number }>,
    [wanted]
  )
  const shop = useQuery(api.private.products.getShop, usesShop ? {} : "skip")
  const stats = useQuery(
    api.private.workflowAnalytics.getSplitStats,
    workflowId && splitRequest.length > 0
      ? { workflowId: workflowId as Id<"workflows">, splits: splitRequest }
      : "skip"
  )

  return useMemo<WorkflowShop>(
    () => ({
      products: shop?.products,
      takesOrders: shop?.settings.takesOrders,
      splits: new Map((stats ?? []).map((entry) => [entry.splitId, entry])),
      splitGoal: hasOrder ? "ordered" : "finished",
    }),
    [hasOrder, shop, stats]
  )
}
