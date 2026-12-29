"use client"

import { useState } from "react"
import Link from "next/link"
import { useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"

import { ConsolePage } from "@/modules/dashboard/ui/components/console"
import { PageBar } from "@/modules/dashboard/ui/components/report"
import { SkeletonRows } from "@/modules/dashboard/ui/components/report-skeleton"
import "@/modules/dashboard/ui/styles/report.css"
import { formatPhone, useMoney } from "@/modules/shop/lib/money"
import "@/modules/shop/ui/styles/shop.css"

import { BonusForm } from "../components/bonus-form"
import { PairIdeas } from "../components/pair-ideas"
import "../styles/loyalty.css"

type Overview = FunctionReturnType<typeof api.private.loyalty.getOverview>

const Intro = ({ onStart }: { onStart: () => void }) => (
  <section className="report-panel px-6 py-8 sm:px-9 sm:py-10">
    <h2 className="max-w-[20ch] text-[1.75rem] leading-[1.12] font-bold tracking-[-0.035em] text-balance">
      Give customers a reason to order again
    </h2>
    <p className="mt-3 max-w-[52ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
      A small part of every delivered order comes back to the customer. They can
      only spend it with you, and your assistant offers it when they order next.
    </p>
    <div className="shop-example mt-7">
      <p data-from="assistant">
        You have 20 000 so&apos;m of cashback. With it you pay 305 000 so&apos;m.
        Shall I place it with the cashback?
      </p>
      <p data-from="customer">Yes, use it</p>
    </div>
    <Button className="mt-7" onClick={onStart} size="lg">
      Choose how much comes back
    </Button>
  </section>
)

/** Whether it brings people back, and what it has cost so far. */
const Results = ({
  totals,
}: {
  totals: NonNullable<Overview["totals"]>
}) => {
  const money = useMoney()

  return (
    <section className="report-panel px-5 py-5 sm:px-6 sm:py-6">
      <h2 className="report-section-title">Is it bringing people back?</h2>
      {totals.customersBack ? (
        <>
          <p className="mt-3 text-[1.75rem] leading-[1.15] font-bold tracking-[-0.035em] text-balance">
            {totals.customersBack === 1
              ? "1 customer came back to use their cashback"
              : `${totals.customersBack} customers came back to use their cashback`}
          </p>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted-foreground">
            {totals.paidOrders === 1
              ? `1 order was partly paid with it and brings ${money(totals.paidOrdersTotal)} in cash.`
              : `${totals.paidOrders} orders were partly paid with it and bring ${money(totals.paidOrdersTotal)} in cash.`}
          </p>
        </>
      ) : (
        <p className="mt-2 max-w-[56ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
          Nobody has used their cashback yet. Your assistant offers it the next
          time these customers order.
        </p>
      )}
      <dl className="bonus-sum mt-5 text-[0.9375rem]">
        <div>
          <dt>Given to customers</dt>
          <dd>{money(totals.given)}</dd>
        </div>
        <div>
          <dt>Used on orders</dt>
          <dd>{`−${money(totals.used)}`}</dd>
        </div>
        {totals.ended ? (
          <div>
            <dt>Ended unused</dt>
            <dd>{`−${money(totals.ended)}`}</dd>
          </div>
        ) : null}
        <div className="font-bold">
          <dt>You still owe customers</dt>
          <dd className="text-[1.25rem] tracking-[-0.03em]">
            {money(totals.owed)}
          </dd>
        </div>
      </dl>
      <p className="text-[0.8125rem] leading-relaxed text-muted-foreground">
        You never pay it out in cash. It comes off their next orders.
      </p>
    </section>
  )
}

const Holders = ({ top }: { top: Overview["top"] }) => {
  const money = useMoney()

  return (
    <section className="report-panel overflow-hidden pt-5">
      <h2 className="report-section-title px-5 pb-4 sm:px-6">
        Who has the most cashback
      </h2>
      <ul>
        {top.map((holder) => {
          const name = holder.name ?? formatPhone(holder.phone)

          return (
            <li
              className="shop-row flex items-center justify-between gap-4 px-5 py-3.5 sm:px-6"
              key={holder.phone}
            >
              <div className="min-w-0">
                {holder.customerId ? (
                  <Link
                    className="shop-row-open block truncate font-semibold"
                    href={`/customers?customer=${holder.customerId}`}
                    translate="no"
                  >
                    {name}
                  </Link>
                ) : (
                  <p className="truncate font-semibold" translate="no">
                    {name}
                  </p>
                )}
                <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">
                  {holder.paidOrders === 0
                    ? "Not used yet"
                    : holder.paidOrders === 1
                      ? "Paid with it on 1 order"
                      : `Paid with it on ${holder.paidOrders} orders`}
                </p>
              </div>
              <p className="shrink-0 font-semibold tabular-nums">
                {money(holder.balance)}
              </p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export const CashbackView = () => {
  const data = useQuery(api.private.loyalty.getOverview, {})
  const [isStarting, setIsStarting] = useState(false)
  const settings = data?.settings ?? null

  return (
    <ConsolePage width="narrow">
      <div className="report bonus-column">
        <PageBar
          hint={
            settings && !settings.isActive
              ? "Cashback is off. Customers keep what they have but cannot use it."
              : "Part of every delivered order comes back to the customer, to spend on the next one."
          }
          title="Cashback"
        />

        {data === undefined ? (
          <div className="report-panel p-5">
            <SkeletonRows avatar={false} count={4} trailing={1} />
          </div>
        ) : (
          <>
            {data.isSelling ? null : (
              <section className="report-panel flex flex-wrap items-center justify-between gap-x-5 gap-y-3 px-5 py-4 sm:px-6">
                <p className="min-w-[min(100%,14rem)] flex-1 text-[0.9375rem] leading-relaxed">
                  Cashback starts working once your assistant sells in the chat.
                </p>
                <Button asChild size="sm" variant="secondary">
                  <Link href="/products">Open products</Link>
                </Button>
              </section>
            )}
            {settings || isStarting ? (
              <>
                {data.totals ? <Results totals={data.totals} /> : null}
                <BonusForm settings={settings} />
                {data.top.length ? <Holders top={data.top} /> : null}
              </>
            ) : (
              <Intro onStart={() => setIsStarting(true)} />
            )}
            <PairIdeas />
          </>
        )}
      </div>
    </ConsolePage>
  )
}
