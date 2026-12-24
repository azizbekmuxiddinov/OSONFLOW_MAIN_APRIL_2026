"use client"

import { useState } from "react"
import Link from "next/link"
import { useMutation, useQuery } from "convex/react"
import { CopyIcon, PlusIcon } from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"
import { Switch } from "@workspace/ui/components/switch"

import { copyTextToClipboard } from "@/lib/clipboard"
import {
  ConsolePage,
  ConsoleSearch,
} from "@/modules/dashboard/ui/components/console"
import { PageBar, ReportQuiet } from "@/modules/dashboard/ui/components/report"
import { SkeletonRows } from "@/modules/dashboard/ui/components/report-skeleton"
import "@/modules/dashboard/ui/styles/report.css"

import { errorText, useMoney } from "../../lib/money"
import { dayOf, lastDayOf, useDayLabel } from "../../lib/promo-date"
import { PromoSheet, type Promo } from "../components/promo-sheet"
import "../styles/shop.css"

const SEARCH_FROM = 8

const ROW_GRID =
  "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-4 sm:px-6 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.5fr)_minmax(0,1fr)_3rem]"

const copyCode = async (code: string) => {
  if (await copyTextToClipboard(code)) {
    toast.success("Promo code copied")
  } else {
    toast.error("Couldn't copy the code. Select it and copy it yourself.")
  }
}

const PromoRow = ({
  promo,
  today,
  onOpen,
}: {
  promo: Promo
  today: string
  onOpen: () => void
}) => {
  const money = useMoney()
  const dayLabel = useDayLabel()
  const setActive = useMutation(api.private.promos.setActive)
  const lastDay =
    promo.endsAt === undefined ? undefined : lastDayOf(promo.endsAt)
  const hasEnded = lastDay !== undefined && lastDay < today
  const isUsedUp =
    promo.maxUses !== undefined && promo.usedCount >= promo.maxUses
  const limits = [
    promo.minOrder ? `On orders from ${money(promo.minOrder)}` : null,
    lastDay && !hasEnded ? `Until ${dayLabel(lastDay, today)}` : null,
    promo.oncePerCustomer ? "Once per customer" : null,
  ].filter((limit): limit is string => limit !== null)

  return (
    <li
      className={`shop-row ${ROW_GRID}`}
      data-muted={promo.isActive && !hasEnded && !isUsedUp ? undefined : ""}
    >
      <div className="flex min-w-0 items-center gap-1.5">
        <button
          className="shop-row-open shop-row-fade min-w-0 truncate text-[1.0625rem] font-bold tracking-[0.01em]"
          onClick={onOpen}
          translate="no"
          type="button"
        >
          {promo.code}
        </button>
        <Button
          aria-label="Copy promo code"
          className="relative z-10 text-muted-foreground"
          onClick={() => void copyCode(promo.code)}
          size="icon-sm"
          variant="ghost"
        >
          <CopyIcon />
        </Button>
        {hasEnded || isUsedUp ? (
          <span className="shop-status shrink-0">
            {hasEnded ? "Ended" : "Used up"}
          </span>
        ) : null}
      </div>

      <div className="shop-row-fade col-span-2 min-w-0 md:col-span-1">
        <p
          className="text-[0.9375rem] font-semibold tabular-nums"
          translate="no"
        >
          {promo.kind === "percent"
            ? `−${promo.value}%`
            : `−${money(promo.value)}`}
        </p>
        {limits.length ? (
          <p className="mt-0.5 text-[0.8125rem] leading-snug text-muted-foreground">
            {limits.map((limit, index) => (
              <span key={limit}>
                {index ? " · " : ""}
                <span>{limit}</span>
              </span>
            ))}
          </p>
        ) : null}
      </div>

      <div className="shop-row-fade col-span-2 min-w-0 text-[0.8125rem] leading-snug md:col-span-1">
        <p className={promo.usedCount ? "" : "text-muted-foreground"}>
          {promo.maxUses !== undefined
            ? `Used ${promo.usedCount} of ${promo.maxUses}`
            : promo.usedCount === 0
              ? "Not used yet"
              : promo.usedCount === 1
                ? "Used once"
                : `Used ${promo.usedCount} times`}
        </p>
        {promo.usedCount ? (
          <p className="mt-0.5 text-muted-foreground tabular-nums">
            {`Sold for ${money(promo.soldTotal)}`}
          </p>
        ) : null}
      </div>

      <Switch
        aria-label="Code works"
        checked={promo.isActive}
        className="relative z-10 col-start-2 row-start-1 justify-self-end md:col-start-auto md:row-start-auto"
        onCheckedChange={(isActive) =>
          void setActive({ promoCodeId: promo._id, isActive }).catch(
            (error: unknown) =>
              toast.error(errorText(error, "Couldn't save. Try again."))
          )
        }
      />
    </li>
  )
}

const PromosEmpty = ({ onCreate }: { onCreate: () => void }) => (
  <section className="report-panel grid items-center gap-10 px-6 py-9 sm:px-10 sm:py-12 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-16">
    <div>
      <h2 className="max-w-[18ch] text-[1.75rem] leading-[1.12] font-bold tracking-[-0.035em] text-balance">
        Share a code and see what it sells
      </h2>
      <p className="mt-3 max-w-[46ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
        Put it in a post, a story or on a flyer. When a customer types it in the
        chat, your assistant takes the discount off the order.
      </p>
      <Button className="mt-6" onClick={onCreate} size="lg">
        <PlusIcon data-icon="inline-start" />
        Create your first code
      </Button>
    </div>
    <div className="shop-example w-full lg:w-[24rem]">
      <p data-from="customer">I have the code YANGI10</p>
      <p data-from="assistant">
        It takes 10% off. With delivery your order comes to 408 000 so&apos;m.
        Shall I place it?
      </p>
      <p data-from="customer">Yes please</p>
    </div>
  </section>
)

export const PromosView = () => {
  const data = useQuery(api.private.promos.getAll, {})
  const [today] = useState(() => dayOf(Date.now()))
  const [search, setSearch] = useState("")
  const [editing, setEditing] = useState<Promo | "new" | null>(null)

  const promos = data?.promos ?? []
  const wanted = search.trim().toLowerCase()
  const shown = promos.filter((promo) =>
    promo.code.toLowerCase().includes(wanted)
  )

  return (
    <ConsolePage>
      <div className="report flex flex-col gap-4">
        <PageBar
          actions={
            promos.length ? (
              <Button onClick={() => setEditing("new")}>
                <PlusIcon data-icon="inline-start" />
                New code
              </Button>
            ) : null
          }
          hint="A customer types the code in the chat and pays less. Your assistant never brings a code up on its own."
          title="Promo codes"
        />

        {data === undefined ? (
          <div className="report-panel p-5">
            <SkeletonRows avatar={false} count={4} trailing={2} />
          </div>
        ) : promos.length === 0 ? (
          <PromosEmpty onCreate={() => setEditing("new")} />
        ) : (
          <>
            {data.isSelling ? null : (
              <section className="report-panel flex flex-wrap items-center justify-between gap-x-5 gap-y-3 px-5 py-4 sm:px-6">
                <p className="min-w-[min(100%,14rem)] flex-1 text-[0.9375rem] leading-relaxed">
                  Codes start working once your assistant sells in the chat.
                </p>
                <Button asChild size="sm" variant="secondary">
                  <Link href="/products">Open products</Link>
                </Button>
              </section>
            )}
            <section className="report-panel overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
                <h2 className="report-section-title">
                  {promos.length === 1
                    ? "1 promo code"
                    : `${promos.length} promo codes`}
                </h2>
                {promos.length >= SEARCH_FROM ? (
                  <ConsoleSearch
                    aria-label="Search promo codes"
                    className="w-full sm:w-64"
                    onChange={setSearch}
                    placeholder="Search promo codes"
                    value={search}
                  />
                ) : null}
              </div>
              {shown.length ? (
                <ul>
                  {shown.map((promo) => (
                    <PromoRow
                      key={promo._id}
                      onOpen={() => setEditing(promo)}
                      promo={promo}
                      today={today}
                    />
                  ))}
                </ul>
              ) : (
                <ReportQuiet>No promo code matches your search.</ReportQuiet>
              )}
            </section>
          </>
        )}
      </div>

      {editing ? (
        <PromoSheet
          onClose={() => setEditing(null)}
          promo={editing === "new" ? null : editing}
        />
      ) : null}
    </ConsolePage>
  )
}
