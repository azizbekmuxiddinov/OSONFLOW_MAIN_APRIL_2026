"use client"

import { useState } from "react"
import { useMutation, useQuery } from "convex/react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import { Checkbox } from "@workspace/ui/components/checkbox"
import { prizeLabel } from "@workspace/ui/lib/site-offer-words"

import { useLanguage } from "@/lib/i18n/language-provider"
import { SkeletonRows } from "@/modules/dashboard/ui/components/report-skeleton"
import { errorText, formatPhone } from "@/modules/shop/lib/money"
import { dayOf, lastDayOf, useDayLabel } from "@/modules/shop/lib/promo-date"

/** Who spun, what they got and whether they have had it. */
export const WheelWinners = ({ offerId }: { offerId: Id<"siteOffers"> }) => {
  const { language } = useLanguage()
  const dayLabel = useDayLabel()
  const spins = useQuery(api.private.siteOffers.getSpins, { offerId })
  const setGiven = useMutation(api.private.siteOffers.setGiven)
  const [now] = useState(() => Date.now())
  const today = dayOf(now)

  if (spins === undefined) {
    return (
      <div className="px-5 pb-5 sm:px-6">
        <SkeletonRows avatar={false} count={3} trailing={1} />
      </div>
    )
  }

  return (
    <ul className="pb-2">
      {spins.map((spin) => {
        const lastDay = spin.endsAt ? lastDayOf(spin.endsAt) : null
        const isOver = spin.endsAt !== undefined && spin.endsAt <= now
        const state =
          spin.kind === "none"
            ? null
            : spin.orderNumber
              ? `Used on order ${spin.orderNumber}`
              : spin.isUsed
                ? "Used"
                : isOver
                  ? "Ended unused"
                  : lastDay
                    ? `Until ${dayLabel(lastDay, today)}`
                    : null

        return (
          <li
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-2.5 text-[0.9375rem] sm:px-6"
            key={spin._id}
          >
            <a
              className="rounded-sm font-medium tabular-nums hover:underline"
              href={`tel:${spin.phone}`}
              translate="no"
            >
              {formatPhone(spin.phone)}
            </a>
            <div className="flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-1">
              {spin.kind === "none" ? (
                <span className="text-muted-foreground">No luck</span>
              ) : (
                <span className="font-semibold" translate="no">
                  {prizeLabel(spin, language)}
                </span>
              )}
              {spin.code ? (
                <span
                  className="text-[0.8125rem] text-muted-foreground tabular-nums"
                  translate="no"
                >
                  {spin.code}
                </span>
              ) : null}
              {state ? (
                <span className="text-[0.8125rem] text-muted-foreground">
                  {state}
                </span>
              ) : null}
              {spin.kind === "gift" ? (
                <label className="flex cursor-pointer items-center gap-2 text-[0.8125rem]">
                  <Checkbox
                    checked={spin.givenAt !== undefined}
                    onCheckedChange={(checked) =>
                      void setGiven({
                        spinId: spin._id,
                        given: checked === true,
                      }).catch((error: unknown) =>
                        toast.error(
                          errorText(error, "Couldn't save. Try again.")
                        )
                      )
                    }
                  />
                  <span>Gift handed over</span>
                </label>
              ) : null}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
