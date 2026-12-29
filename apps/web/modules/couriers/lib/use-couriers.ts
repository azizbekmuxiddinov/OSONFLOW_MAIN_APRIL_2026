"use client"

import { useMutation, useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"

import { errorText } from "@/modules/shop/lib/money"

type ForOrders = FunctionReturnType<typeof api.private.couriers.getForOrders>
export type CourierChoice = ForOrders["couriers"][number]
export type CourierProblem = ForOrders["problems"][number]

/** Who can take an order, who has one, and what went wrong with it. */
export const useCouriers = () => {
  const data = useQuery(api.private.couriers.getForOrders, {})

  return {
    isLoading: data === undefined,
    choices: data?.couriers.filter((courier) => courier.canTake) ?? [],
    find: (courierId: Id<"couriers"> | undefined) =>
      courierId
        ? data?.couriers.find((courier) => courier._id === courierId)
        : undefined,
    problemOf: (orderId: Id<"orders">) =>
      data?.problems.find((problem) => problem.orderId === orderId),
  }
}

/** Hands orders over, and offers to take them back. */
export const useGiveOut = () => {
  const giveOut = useMutation(api.private.couriers.giveOut)
  const undoGiveOut = useMutation(api.private.couriers.undoGiveOut)

  return async (
    orderIds: Id<"orders">[],
    courier: Pick<CourierChoice, "_id" | "name">
  ) => {
    try {
      const { given } = await giveOut({ orderIds, courierId: courier._id })

      toast.success(
        given.length === 1
          ? `1 order given to ${courier.name}`
          : `${given.length} orders given to ${courier.name}`,
        {
          action: {
            label: "Undo",
            onClick: () =>
              void undoGiveOut({ courierId: courier._id, given }).catch(
                (error: unknown) =>
                  toast.error(errorText(error, "Couldn't undo. Try again."))
              ),
          },
        }
      )
      return true
    } catch (error) {
      toast.error(errorText(error, "Couldn't update the orders. Try again."))
      return false
    }
  }
}
