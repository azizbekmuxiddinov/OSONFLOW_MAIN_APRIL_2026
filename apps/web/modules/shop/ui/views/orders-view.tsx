"use client"

import { useState } from "react"
import Link from "next/link"
import { usePaginatedQuery, useQuery } from "convex/react"
import { formatDistanceToNow } from "date-fns"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import { Button } from "@workspace/ui/components/button"
import { Checkbox } from "@workspace/ui/components/checkbox"
import { InfiniteScrollTrigger } from "@workspace/ui/components/infinite-scroll-trigger"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { useInfiniteScroll } from "@workspace/ui/hooks/use-infinite-scroll"

import {
  ConsolePage,
  ConsoleSearch,
} from "@/modules/dashboard/ui/components/console"
import {
  PageBar,
  ReportFilter,
  ReportQuiet,
} from "@/modules/dashboard/ui/components/report"
import { SkeletonRows } from "@/modules/dashboard/ui/components/report-skeleton"
import "@/modules/dashboard/ui/styles/report.css"
import { useCouriers, useGiveOut } from "@/modules/couriers/lib/use-couriers"
import { GiveMenu } from "@/modules/couriers/ui/components/give-menu"
import { OrderCourierLine } from "@/modules/couriers/ui/components/order-courier"

import { formatPhone, groupDigits, useMoney } from "../../lib/money"
import { OrderActions } from "../components/order-actions"
import { MAX_CHOSEN_ORDERS, OrderBulkBar } from "../components/order-bulk-bar"
import {
  NEXT_STEP,
  OrderSheet,
  useSetOrderStatus,
  type Order,
} from "../components/order-sheet"
import {
  ORDER_STATUS_LABELS,
  OrderStatusPill,
  type OrderStatus,
} from "../components/shop-parts"
import { useLanguage } from "@/lib/i18n/language-provider"
import "../styles/shop.css"

const FILTERS: (OrderStatus | "all")[] = [
  "all",
  "new",
  "sent",
  "delivered",
  "cancelled",
]

const EMPTY_TEXT: Record<OrderStatus, string> = {
  new: "Every order has been sent.",
  sent: "Nothing is on the way right now.",
  delivered: "Delivered orders show up here.",
  cancelled: "No order has been cancelled.",
}

/** Orders from the chat are the usual ones and need no word. */
const ORIGIN: Partial<Record<NonNullable<Order["source"]>, string>> = {
  shop_page: "Shop page",
  telegram_app: "Shop in Telegram",
}

const OrderRow = ({
  order,
  onOpen,
  isUntold,
  isChosen,
  onChoose,
}: {
  order: Order
  onOpen: () => void
  /** Its customer has to be called: the message could not be sent. */
  isUntold: boolean
  isChosen: boolean
  /** Unset when nothing in the list can be ticked, so no room is kept for it. */
  onChoose?: (isChosen: boolean) => void
}) => {
  const money = useMoney()
  const setStatus = useSetOrderStatus()
  const giveOut = useGiveOut()
  const { choices } = useCouriers()
  const next = NEXT_STEP[order.status]
  const canChoose =
    order.status === "new" || (order.status === "sent" && choices.length > 0)

  return (
    <li
      className="shop-row grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-2 px-5 py-4 sm:px-6 xl:grid-cols-[10rem_minmax(0,1.5fr)_minmax(0,1.2fr)_8.5rem_10.5rem] xl:items-center"
      data-muted={order.status === "cancelled" ? "" : undefined}
    >
      <div className="shop-row-fade flex min-w-0 gap-3">
        {onChoose ? (
          <span className="w-4 shrink-0 pt-1">
            {canChoose ? (
              <Checkbox
                aria-label={`Choose order №${order.number}`}
                checked={isChosen}
                className="z-10"
                onCheckedChange={(checked) => onChoose(checked === true)}
              />
            ) : null}
          </span>
        ) : null}
        <div className="min-w-0">
          <button
            className="shop-row-open text-[0.9375rem] font-semibold tabular-nums"
            onClick={onOpen}
            type="button"
          >
            {`№${order.number}`}
          </button>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {formatDistanceToNow(order.createdAt, { addSuffix: true })}
          </p>
          {order.source && ORIGIN[order.source] ? (
            <p className="text-xs text-muted-foreground">
              {ORIGIN[order.source]}
            </p>
          ) : null}
        </div>
      </div>

      <p
        className="shop-row-fade col-span-2 min-w-0 text-[0.9375rem] leading-snug xl:col-span-1"
        translate="no"
      >
        {order.items.map((item, index) => (
          <span key={`${item.productId}:${item.option ?? ""}`}>
            {index ? ", " : ""}
            {item.quantity > 1 ? `${item.quantity} × ` : ""}
            {item.name}
            {item.option ? (
              <span className="text-muted-foreground">{` ${item.option}`}</span>
            ) : null}
          </span>
        ))}
      </p>

      <div
        className="shop-row-fade col-span-2 min-w-0 text-[0.8125rem] leading-snug text-muted-foreground xl:col-span-1"
      >
        <p className="break-words text-foreground" translate="no">
          {[order.customerName, formatPhone(order.phone)]
            .filter(Boolean)
            .join(", ")}
        </p>
        <p className="truncate" translate="no">
          {order.address}
        </p>
        {isUntold ? (
          <p className="order-untold">Not told yet, please call</p>
        ) : null}
        <OrderCourierLine order={order} />
      </div>

      <p className="shop-row-fade col-start-2 row-start-1 text-right text-[0.9375rem] font-semibold tabular-nums xl:col-start-auto xl:row-start-auto">
        {money(order.total)}
      </p>

      <div className="col-span-2 flex items-center gap-2 xl:col-span-1 xl:justify-end">
        {order.status === "new" && next && choices.length ? (
          <GiveMenu
            choices={choices}
            className="relative z-10"
            label={next.label}
            onGive={(courier) => void giveOut([order._id], courier)}
            onWithout={() => void setStatus(order, next.status, next.done)}
            size="sm"
            without="Without a courier"
          />
        ) : order.status === "new" && next ? (
          <Button
            className="relative z-10"
            onClick={() => void setStatus(order, next.status, next.done)}
            size="sm"
          >
            {next.label}
          </Button>
        ) : (
          <OrderStatusPill status={order.status} />
        )}
      </div>
    </li>
  )
}

const OrdersEmpty = ({ hasProducts }: { hasProducts: boolean }) => (
  <section className="report-panel px-6 py-9 sm:px-10 sm:py-12">
    <h2 className="max-w-[22ch] text-[1.75rem] leading-[1.12] font-bold tracking-[-0.035em] text-balance">
      {hasProducts
        ? "Ready for your first order"
        : "Orders from your chats land here"}
    </h2>
    <p className="mt-3 max-w-[52ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
      {hasProducts
        ? "When a customer buys in the chat, the order shows up here with their address and phone. Try it yourself as a customer."
        : "Add what you sell, and your assistant takes orders from customers in the chat, day and night."}
    </p>
    <div className="mt-6">
      {hasProducts ? (
        <Button asChild size="lg">
          <Link href="/widget-preview" rel="noreferrer" target="_blank">
            Try ordering
          </Link>
        </Button>
      ) : (
        <Button asChild size="lg">
          <Link href="/products">Add products</Link>
        </Button>
      )}
    </div>
  </section>
)

export const OrdersView = () => {
  const { language } = useLanguage()
  const [now] = useState(() => Date.now())
  const [filter, setFilter] = useState<OrderStatus | "all">("all")
  const [search, setSearch] = useState("")
  const [openId, setOpenId] = useState<Id<"orders"> | null>(null)
  // Kept so the sheet stays open when a change moves the order out of the list.
  const [opened, setOpened] = useState<Order | null>(null)
  const wanted = search.trim()

  const money = useMoney()
  const summary = useQuery(api.private.orders.getSummary, { now })
  const orders = usePaginatedQuery(
    api.private.orders.getMany,
    {
      status: filter === "all" ? undefined : filter,
      search: wanted || undefined,
    },
    { initialNumItems: 25 }
  )
  const {
    topElementRef,
    handleLoadMore,
    canLoadMore,
    isLoadingMore,
    isLoadingFirstPage,
  } = useInfiniteScroll({
    status: orders.status,
    loadMore: orders.loadMore,
    loadSize: 25,
  })
  const current = openId
    ? (orders.results.find((order) => order._id === openId) ?? opened)
    : null

  const counts: Partial<Record<OrderStatus | "all", number>> = {
    new: summary?.newCount,
    sent: summary?.sentCount,
  }
  const newCount = summary?.newCount ?? 0

  const untold = useQuery(api.private.orderUpdates.getUntold, {})
  const [chosenIds, setChosenIds] = useState<ReadonlySet<Id<"orders">>>(
    new Set()
  )
  const { choices } = useCouriers()
  // With couriers, one that is already out can be given to someone else.
  const waiting = orders.results.filter(
    (order) =>
      order.status === "new" || (order.status === "sent" && choices.length > 0)
  )
  // Read from the list, so one a teammate has just sent drops out by itself.
  const chosen = waiting.filter((order) => chosenIds.has(order._id))
  const choose = (order: Order, isChosen: boolean) => {
    if (isChosen && chosen.length >= MAX_CHOSEN_ORDERS) {
      toast.info(`Choose up to ${MAX_CHOSEN_ORDERS} orders at a time.`)
      return
    }

    setChosenIds(
      new Set([
        ...chosen.map((item) => item._id).filter((id) => id !== order._id),
        ...(isChosen ? [order._id] : []),
      ])
    )
  }

  return (
    <ConsolePage>
      <div className="report flex flex-col gap-4">
        <PageBar
          actions={
            summary?.hasOrders || summary?.hasProducts ? (
              <OrderActions
                canDownload={summary.hasOrders}
                search={wanted || undefined}
                status={filter === "all" ? undefined : filter}
              />
            ) : null
          }
          hint="Orders from your chats and your shop page. Customers pay in cash when it arrives."
          title="Orders"
        />

        {summary === undefined ? (
          <>
            <div className="shop-top">
              <Skeleton className="h-44 rounded-[24px]" />
              <Skeleton className="h-[4.5rem] rounded-[24px]" />
            </div>
            <div className="report-panel p-5">
              <SkeletonRows count={6} trailing={2} />
            </div>
          </>
        ) : !summary.hasOrders ? (
          <OrdersEmpty hasProducts={summary.hasProducts} />
        ) : (
          <>
            <div className="shop-top">
              <section className="shop-sales">
                <h2 className="text-[1.0625rem] leading-tight font-semibold">
                  Sold in the last 7 days
                </h2>
                <div>
                  <p className="shop-figure">
                    {groupDigits(summary.week.total)}{" "}
                    <span className="shop-figure-unit" translate="no">
                      {language === "ru" ? "сум" : "so'm"}
                    </span>
                  </p>
                  <p className="mt-3 text-sm opacity-85">
                    <span>
                      {summary.week.orders === 1
                        ? "1 order"
                        : `${summary.week.orders} orders`}
                    </span>
                    {summary.previousWeek.total > 0 ? (
                      <>
                        {" · "}
                        <span>
                          {`${money(summary.previousWeek.total)} the week before`}
                        </span>
                      </>
                    ) : null}
                  </p>
                </div>
              </section>
              <section
                className="shop-queue"
                data-busy={newCount ? "" : undefined}
              >
                <h2 className="text-[1.0625rem] leading-tight font-semibold">
                  {newCount ? "Waiting to be sent" : "Nothing to send"}
                </h2>
                {newCount ? (
                  <p className="shop-figure">{newCount}</p>
                ) : (
                  <p className="max-w-[28ch] text-sm leading-relaxed text-muted-foreground">
                    New orders show up here until you mark them as sent.
                  </p>
                )}
              </section>
            </div>

            <section className="report-panel overflow-hidden">
              <div className="flex flex-col gap-2 px-5 pt-2 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div
                  aria-label="Filter orders"
                  className="report-filters"
                  role="group"
                >
                  {FILTERS.map((id) => (
                    <ReportFilter
                      active={filter === id}
                      count={counts[id] || undefined}
                      key={id}
                      onClick={() => setFilter(id)}
                    >
                      {id === "all" ? "All orders" : ORDER_STATUS_LABELS[id]}
                    </ReportFilter>
                  ))}
                </div>
                <ConsoleSearch
                  aria-label="Search orders"
                  className="mb-2 w-full sm:my-1.5 sm:w-64"
                  onChange={setSearch}
                  placeholder="Number, phone or product"
                  value={search}
                />
              </div>

              {isLoadingFirstPage ? (
                <div className="px-5 pb-5 sm:px-6">
                  <SkeletonRows avatar={false} count={5} trailing={2} />
                </div>
              ) : orders.results.length ? (
                <ul>
                  {orders.results.map((order) => (
                    <OrderRow
                      isChosen={chosenIds.has(order._id)}
                      isUntold={
                        untold?.some(
                          ({ orderId, kind }) =>
                            orderId === order._id && kind === order.status
                        ) ?? false
                      }
                      key={order._id}
                      onChoose={
                        waiting.length
                          ? (isChosen) => choose(order, isChosen)
                          : undefined
                      }
                      onOpen={() => {
                        setOpened(order)
                        setOpenId(order._id)
                      }}
                      order={order}
                    />
                  ))}
                </ul>
              ) : (
                <div className="border-t border-[var(--console-hairline-soft)] p-5">
                  <ReportQuiet>
                    {wanted
                      ? "No order matches your search."
                      : filter === "all"
                        ? "No orders to show."
                        : EMPTY_TEXT[filter]}
                  </ReportQuiet>
                </div>
              )}
              {canLoadMore || isLoadingMore ? (
                <InfiniteScrollTrigger
                  canLoadMore={canLoadMore}
                  isLoadingMore={isLoadingMore}
                  onLoadMore={handleLoadMore}
                  ref={topElementRef}
                />
              ) : null}
            </section>
            <OrderBulkBar
              chosen={chosen}
              onChoose={(orderIds) => setChosenIds(new Set(orderIds))}
              waiting={waiting}
            />
          </>
        )}
      </div>

      {current ? (
        <OrderSheet
          key={current._id}
          onClose={() => setOpenId(null)}
          order={current}
        />
      ) : null}
    </ConsolePage>
  )
}
