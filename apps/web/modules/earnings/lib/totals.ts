"use client"

import { useEffect } from "react"
import { useMutation, useQuery } from "convex/react"

import { api } from "@workspace/backend/_generated/api"

/**
 * The orders and so'm of a stretch of days, for pages that mention them in a
 * line. Undefined until every order is counted, so a half-read history never
 * shows up as a small number.
 */
export const useTotals = (from: string, to: string) => {
  const totals = useQuery(api.private.earnings.getTotals, { from, to })
  const begin = useMutation(api.private.earnings.begin)
  const needsCount = totals ? totals.hasOrders && !totals.isReady : false

  useEffect(() => {
    if (needsCount) {
      void begin({})
    }
  }, [begin, needsCount])

  return needsCount ? undefined : totals
}
