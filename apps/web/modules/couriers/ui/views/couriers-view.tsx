"use client"

import { useState } from "react"
import Link from "next/link"
import { useMutation, useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { PlusIcon } from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import { courierSentence } from "@workspace/backend/lib/courierTexts"
import { renderOrderUpdate } from "@workspace/backend/lib/orderUpdates"
import { Button } from "@workspace/ui/components/button"
import { Switch } from "@workspace/ui/components/switch"

import { useLanguage } from "@/lib/i18n/language-provider"
import { ConsolePage } from "@/modules/dashboard/ui/components/console"
import { PageBar } from "@/modules/dashboard/ui/components/report"
import { SkeletonRows } from "@/modules/dashboard/ui/components/report-skeleton"
import "@/modules/dashboard/ui/styles/report.css"
import { errorText, groupDigits, useMoney } from "@/modules/shop/lib/money"
import "@/modules/shop/ui/styles/shop.css"

import { useHandOver } from "../components/courier-cash"
import { CourierSheet } from "../components/courier-sheet"
import { NewCourierSheet } from "../components/new-courier-sheet"
import "../styles/couriers.css"

type Overview = FunctionReturnType<typeof api.private.couriers.getAll>
type Row = Overview["couriers"][number]

/** An invented evening, to show what the page is for. */
const EXAMPLE = [
  { number: 214, amount: 408_000 },
  { number: 215, amount: 185_000 },
  { number: 217, amount: 647_000 },
]

const Intro = ({ onStart }: { onStart: () => void }) => {
  const money = useMoney()

  return (
    <section className="report-panel px-6 py-8 sm:px-9 sm:py-10">
      <h2 className="max-w-[20ch] text-[1.75rem] leading-[1.12] font-bold tracking-[-0.035em] text-balance">
        Know who has your cash
      </h2>
      <p className="mt-3 max-w-[54ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
        Give orders to a courier, and they see the addresses on their phone:
        whom to call, what to hand over, how much to take. You see the money
        they owe you, order by order.
      </p>
      <div className="mt-7 max-w-[26rem]">
        <p className="mb-1 text-[0.8125rem] text-muted-foreground">
          For example, one courier in the evening
        </p>
        <dl className="courier-receipt">
          {EXAMPLE.map((line) => (
            <div key={line.number}>
              <dt>{`Order №${line.number}`}</dt>
              <dd>{money(line.amount)}</dd>
            </div>
          ))}
          <div className="courier-receipt-sum">
            <dt>Has now</dt>
            <dd>
              {money(EXAMPLE.reduce((sum, line) => sum + line.amount, 0))}
            </dd>
          </div>
        </dl>
      </div>
      <Button className="mt-7" onClick={onStart} size="lg">
        Add your first courier
      </Button>
    </section>
  )
}

const CourierRow = ({
  courier,
  onOpen,
}: {
  courier: Row
  onOpen: () => void
}) => {
  const money = useMoney()
  const handOver = useHandOver()
  const [isSaving, setIsSaving] = useState(false)

  const take = async () => {
    setIsSaving(true)
    await handOver(courier, { amount: courier.cash, settleRest: false })
    setIsSaving(false)
  }

  return (
    <li
      className="shop-row grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 px-5 py-4 sm:px-6"
      data-muted={courier.isActive ? undefined : ""}
    >
      <div className="shop-row-fade min-w-0">
        <button
          className="shop-row-open block max-w-full truncate text-[1.0625rem] font-semibold"
          onClick={onOpen}
          translate="no"
          type="button"
        >
          {courier.name}
        </button>
        <div className="mt-0.5 text-[0.8125rem] leading-relaxed text-muted-foreground">
          <p>
            {!courier.isActive
              ? "Paused"
              : courier.carrying === 0
                ? "No orders on the way"
                : courier.carrying === 1
                  ? "1 order on the way"
                  : `${courier.carrying} orders on the way`}
          </p>
          {courier.deliveredToday ? (
            <p>{`Delivered today: ${courier.deliveredToday}`}</p>
          ) : null}
          {courier.isActive && !courier.hasOpenedLink ? (
            <p>Has not opened the link yet</p>
          ) : null}
        </div>
      </div>
      <div className="text-right">
        <p
          className="text-[1.0625rem] font-semibold tabular-nums data-empty:font-normal data-empty:text-muted-foreground"
          data-empty={courier.cash ? undefined : ""}
        >
          {courier.cash < 0
            ? `−${money(-courier.cash)}`
            : courier.cash
              ? money(courier.cash)
              : "No cash"}
        </p>
        {courier.cash > 0 ? (
          <Button
            className="relative z-10 mt-2"
            disabled={isSaving}
            onClick={() => void take()}
            size="sm"
            variant="secondary"
          >
            I got it all
          </Button>
        ) : null}
      </div>
    </li>
  )
}

const TellCustomer = ({
  tellCustomer,
  sentMessage,
  courier,
}: Pick<Overview, "tellCustomer" | "sentMessage"> & { courier: Row }) => {
  const { language } = useLanguage()
  const setTellCustomer = useMutation(
    api.private.couriers.setTellCustomer
  ).withOptimisticUpdate((store, args) => {
    for (const { args: key, value } of store.getAllQueries(
      api.private.couriers.getAll
    )) {
      if (value) {
        store.setQuery(api.private.couriers.getAll, key, { ...value, ...args })
      }
    }
  })
  const message = renderOrderUpdate(sentMessage.texts[language], {
    number: 214,
    customerName: "Dilnoza",
  })

  return (
    <section className="report-panel px-5 py-5 sm:px-6 sm:py-6">
      <div className="flex items-start justify-between gap-4">
        <label className="min-w-0" htmlFor="tell-customer">
          <span className="report-section-title block">
            Tell customers who is coming
          </span>
          <span className="mt-1.5 block text-[0.9375rem] leading-relaxed text-muted-foreground">
            Adds the courier&apos;s first name and phone to the message about
            the order being on its way.
          </span>
        </label>
        <Switch
          checked={tellCustomer}
          className="mt-1"
          id="tell-customer"
          onCheckedChange={(checked) =>
            void setTellCustomer({ tellCustomer: checked }).catch(
              (error: unknown) =>
                toast.error(errorText(error, "Couldn't save. Try again."))
            )
          }
        />
      </div>
      {sentMessage.enabled ? (
        <div className="shop-example mt-5" translate="no">
          <p data-from="assistant">
            {tellCustomer
              ? `${message} ${courierSentence(language, courier)}`
              : message}
          </p>
        </div>
      ) : (
        <p className="mt-4 text-[0.9375rem] leading-relaxed">
          <span>This message is switched off now, so nobody gets it.</span>{" "}
          <Link className="underline underline-offset-2" href="/orders">
            Switch it on in Orders, under Messages to customers
          </Link>
        </p>
      )}
    </section>
  )
}

export const CouriersView = () => {
  const { language } = useLanguage()
  const money = useMoney()
  const [now] = useState(() => Date.now())
  const [isAdding, setIsAdding] = useState(false)
  const [openId, setOpenId] = useState<Id<"couriers"> | null>(null)
  const data = useQuery(api.private.couriers.getAll, { now })
  const couriers = data?.couriers ?? []
  const cash = couriers.reduce((sum, courier) => sum + courier.cash, 0)
  const carrying = couriers.reduce((sum, courier) => sum + courier.carrying, 0)
  const coming = couriers.reduce(
    (sum, courier) => sum + courier.carryingTotal,
    0
  )

  return (
    <ConsolePage width="narrow">
      <div className="report flex flex-col gap-4">
        <PageBar
          actions={
            couriers.length ? (
              <Button onClick={() => setIsAdding(true)}>
                <PlusIcon data-icon="inline-start" />
                Add courier
              </Button>
            ) : null
          }
          hint="Who takes your orders, and how much of your cash they have."
          title="Couriers"
        />

        {data === undefined ? (
          <div className="report-panel p-5">
            <SkeletonRows avatar={false} count={4} trailing={1} />
          </div>
        ) : couriers.length === 0 ? (
          <Intro onStart={() => setIsAdding(true)} />
        ) : (
          <>
            <section className="report-panel overflow-hidden">
              <div className="[container-type:inline-size] px-5 pt-6 pb-6 sm:px-6">
                <h2 className="report-section-title">
                  Your cash with couriers now
                </h2>
                <p className="courier-figure mt-4">
                  {`${cash < 0 ? "−" : ""}${groupDigits(Math.abs(cash))}`}{" "}
                  <span className="shop-figure-unit" translate="no">
                    {language === "ru" ? "сум" : "so'm"}
                  </span>
                </p>
                <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted-foreground">
                  {carrying === 0
                    ? "Nothing is on the way, so nothing more is coming."
                    : carrying === 1
                      ? `1 more order is on the way and will bring ${money(coming)}.`
                      : `${carrying} more orders are on the way and will bring ${money(coming)}.`}
                </p>
              </div>
              <ul>
                {couriers.map((courier) => (
                  <CourierRow
                    courier={courier}
                    key={courier._id}
                    onOpen={() => setOpenId(courier._id)}
                  />
                ))}
              </ul>
            </section>
            <TellCustomer
              courier={
                couriers.find((courier) => courier.isActive) ?? couriers[0]!
              }
              sentMessage={data.sentMessage}
              tellCustomer={data.tellCustomer}
            />
          </>
        )}
        <p className="px-1 text-[0.8125rem] leading-relaxed text-muted-foreground">
          Osonflow does not follow your courier. Their page never asks where
          they are, and shows only the orders they have today.
        </p>
      </div>

      {isAdding ? <NewCourierSheet onClose={() => setIsAdding(false)} /> : null}
      {openId ? (
        <CourierSheet
          courierId={openId}
          key={openId}
          onClose={() => setOpenId(null)}
        />
      ) : null}
    </ConsolePage>
  )
}
