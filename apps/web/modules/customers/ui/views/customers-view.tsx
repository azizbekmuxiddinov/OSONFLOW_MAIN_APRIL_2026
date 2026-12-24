"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import {
  useConvex,
  useMutation,
  usePaginatedQuery,
  useQuery,
} from "convex/react"
import { formatDistanceToNow } from "date-fns"
import { DownloadIcon } from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"
import { InfiniteScrollTrigger } from "@workspace/ui/components/infinite-scroll-trigger"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { useInfiniteScroll } from "@workspace/ui/hooks/use-infinite-scroll"

import {
  ConsolePage,
  ConsoleSearch,
} from "@/modules/dashboard/ui/components/console"
import { CustomerAvatar } from "@/modules/dashboard/ui/components/customer-avatar"
import {
  PageBar,
  ReportFilter,
  ReportQuiet,
} from "@/modules/dashboard/ui/components/report"
import { SkeletonRows } from "@/modules/dashboard/ui/components/report-skeleton"
import { useMoney } from "@/modules/shop/lib/money"
import { useLanguage } from "@/lib/i18n/language-provider"
import {
  CHANNEL_LABELS,
  buildCustomersCsv,
  customerInitials,
  customerName,
  customerReach,
  type Customer,
  type CustomerFilter,
} from "../../lib/customer"
import { CustomerSheet } from "../components/customer-sheet"
import { TagList } from "../components/customer-tags"
import "@/modules/dashboard/ui/styles/report.css"
import "@/modules/shop/ui/styles/shop.css"
import "../styles/customers.css"

const ALL_TAGS = "__all"
const EXPORT_PAGE = 500
const EXPORT_LIMIT = 50_000

const FILTERS: { id: CustomerFilter; label: string; empty: string }[] = [
  { id: "all", label: "Everyone", empty: "No customers to show." },
  {
    id: "bought",
    label: "Bought before",
    empty: "No one has bought yet. Their first order puts them here.",
  },
  {
    id: "wrote",
    label: "Wrote but never bought",
    empty: "Everyone who wrote to you has bought something.",
  },
  {
    id: "quiet",
    label: "Quiet for 30 days",
    empty: "Everyone has written to you in the last 30 days.",
  },
]

const CustomerRow = ({
  customer,
  onOpen,
}: {
  customer: Customer
  onOpen: () => void
}) => {
  const money = useMoney()
  const name = customerName(customer)
  const reach = customerReach(customer)

  return (
    <li className="shop-row customer-row px-5 py-3.5 sm:px-6">
      <CustomerAvatar
        className="[grid-area:avatar]"
        name={customerInitials(customer)}
        size={36}
      />

      <div className="min-w-0 [grid-area:who]">
        <button
          className="shop-row-open block max-w-full truncate text-[0.9375rem] leading-snug font-semibold"
          onClick={onOpen}
          translate={name === "Unnamed visitor" ? undefined : "no"}
          type="button"
        >
          {name}
        </button>
        {reach ? (
          <p
            className="truncate text-[0.8125rem] text-muted-foreground tabular-nums"
            translate="no"
          >
            {reach}
          </p>
        ) : null}
      </div>

      <div className="min-w-0 text-[0.8125rem] leading-snug text-muted-foreground [grid-area:wrote]">
        <span className="lg:block lg:text-foreground">
          {CHANNEL_LABELS[customer.channel]}
        </span>
        <span className="lg:hidden">{" · "}</span>
        <span>
          {customer.lastWroteAt
            ? formatDistanceToNow(customer.lastWroteAt, { addSuffix: true })
            : "Has not written yet"}
        </span>
      </div>

      {customer.tags.length ? (
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 [grid-area:tags]">
          <TagList max={3} tags={customer.tags} />
        </div>
      ) : null}

      <div className="text-right [grid-area:spent]">
        {customer.orderCount ? (
          <>
            <p className="text-[0.9375rem] leading-snug font-semibold tabular-nums">
              {money(customer.totalSpent)}
            </p>
            <p className="text-[0.8125rem] text-muted-foreground">
              {customer.orderCount === 1
                ? "1 order"
                : `${customer.orderCount} orders`}
            </p>
          </>
        ) : (
          <p className="text-[0.8125rem] text-muted-foreground">
            No orders yet
          </p>
        )}
      </div>
    </li>
  )
}

const CustomersEmpty = () => (
  <section className="report-panel px-6 py-9 sm:px-10 sm:py-12">
    <h2 className="max-w-[24ch] text-[1.75rem] leading-[1.12] font-bold tracking-[-0.035em] text-balance">
      Your customers gather here
    </h2>
    <p className="mt-3 max-w-[54ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
      When someone writes to you, leaves their details or orders in the chat,
      they appear here with their phone, orders and chats. You can add tags and
      notes to remember them by.
    </p>
    <div className="mt-6 flex flex-wrap gap-2">
      <Button asChild size="lg">
        <Link href="/integrations">Connect Telegram or Instagram</Link>
      </Button>
      <Button asChild size="lg" variant="secondary">
        <Link href="/customization">Set up your website chat</Link>
      </Button>
    </div>
  </section>
)

export const CustomersView = () => {
  const convex = useConvex()
  const pathname = usePathname()
  const openId = useSearchParams().get("customer")
  const { t } = useLanguage()
  const [now] = useState(() => Date.now())
  const [filter, setFilter] = useState<CustomerFilter>("all")
  const [chosenTag, setChosenTag] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [isExporting, setIsExporting] = useState(false)

  const setup = useQuery(api.private.customers.getSetup, {})
  const setUp = useMutation(api.private.customers.setUp)
  const isReady = setup?.isReady
  useEffect(() => {
    if (isReady !== false) return

    // Asks again while it runs, so a read that stopped halfway goes on.
    const start = () => void setUp({}).catch(() => undefined)
    start()
    const timer = setInterval(start, 30_000)
    return () => clearInterval(timer)
  }, [isReady, setUp])

  const tags = useQuery(api.private.customers.getTags, {})
  // The last customer with a tag may lose it while the list is narrowed to it.
  const tag = chosenTag && tags?.includes(chosenTag) ? chosenTag : null
  const wanted = search.trim()
  const args = {
    filter,
    tag: tag ?? undefined,
    search: wanted || undefined,
    now,
  }
  const customers = usePaginatedQuery(api.private.customers.getMany, args, {
    initialNumItems: 30,
  })
  const {
    topElementRef,
    handleLoadMore,
    canLoadMore,
    isLoadingMore,
    isLoadingFirstPage,
  } = useInfiniteScroll({
    status: customers.status,
    loadMore: customers.loadMore,
    loadSize: 30,
  })

  const open = (customerId: string) =>
    window.history.pushState(null, "", `${pathname}?customer=${customerId}`)
  const close = () => window.history.replaceState(null, "", pathname)

  const exportCsv = async () => {
    setIsExporting(true)

    try {
      const rows = new Map<string, Customer>()
      let cursor: string | null = null

      do {
        const page: {
          page: Customer[]
          isDone: boolean
          continueCursor: string
        } = await convex.query(api.private.customers.getMany, {
          ...args,
          paginationOpts: { numItems: EXPORT_PAGE, cursor },
        })
        // Someone who writes meanwhile moves up and could come twice.
        page.page.forEach((customer) => rows.set(customer._id, customer))
        cursor = page.isDone ? null : page.continueCursor
      } while (cursor && rows.size < EXPORT_LIMIT)

      if (rows.size === 0) {
        toast.info("No customers to export")
        return
      }

      const csv = buildCustomersCsv(Array.from(rows.values()), t)
      const url = URL.createObjectURL(
        new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" })
      )
      const link = document.createElement("a")
      link.href = url
      link.download = `customers-${new Date().toISOString().slice(0, 10)}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch {
      toast.error("Couldn't export. Try again.")
    } finally {
      setIsExporting(false)
    }
  }

  const isNarrowed = filter !== "all" || tag !== null || wanted !== ""

  return (
    <ConsolePage>
      <div className="report flex flex-col gap-4">
        <PageBar
          actions={
            setup?.hasCustomers ? (
              <Button
                disabled={isExporting}
                onClick={() => void exportCsv()}
                variant="secondary"
              >
                <DownloadIcon data-icon="inline-start" />
                {isExporting ? "Exporting…" : "Download for Excel"}
              </Button>
            ) : null
          }
          hint="Everyone who wrote to you or bought from you, with their orders and chats in one place."
          title="Customers"
        />

        {setup && !setup.isReady ? (
          <p className="text-sm text-muted-foreground" role="status">
            Gathering customers from your past chats and orders. You can keep
            working.
          </p>
        ) : null}

        {setup === undefined || (!setup.isReady && !setup.hasCustomers) ? (
          <section className="report-panel p-5">
            <SkeletonRows count={7} trailing={2} />
          </section>
        ) : !setup.hasCustomers ? (
          <CustomersEmpty />
        ) : (
          <section className="report-panel overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-x-6 px-5 pt-2 sm:px-6">
              <div
                aria-label="Filter customers"
                className="report-filters"
                role="group"
              >
                {FILTERS.map(({ id, label }) => (
                  <ReportFilter
                    active={filter === id}
                    key={id}
                    onClick={() => setFilter(id)}
                  >
                    {label}
                  </ReportFilter>
                ))}
              </div>
              <div className="my-1.5 flex w-full items-center gap-2 sm:w-auto">
                {tags?.length ? (
                  <Select
                    onValueChange={(value) =>
                      setChosenTag(value === ALL_TAGS ? null : value)
                    }
                    value={tag ?? ALL_TAGS}
                  >
                    <SelectTrigger
                      aria-label="Tag"
                      className="max-w-40 shrink-0"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL_TAGS}>All tags</SelectItem>
                      {tags.map((item) => (
                        <SelectItem key={item} translate="no" value={item}>
                          {item}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null}
                <ConsoleSearch
                  aria-label="Search customers"
                  className="w-full sm:w-56"
                  onChange={setSearch}
                  placeholder="Name, phone or tag"
                  value={search}
                />
              </div>
            </div>

            {isLoadingFirstPage ? (
              <div className="px-5 pb-5 sm:px-6">
                <SkeletonRows count={6} trailing={2} />
              </div>
            ) : customers.results.length ? (
              <ul>
                {customers.results.map((customer) => (
                  <CustomerRow
                    customer={customer}
                    key={customer._id}
                    onOpen={() => open(customer._id)}
                  />
                ))}
              </ul>
            ) : (
              <div className="border-t border-[var(--console-hairline-soft)] p-5">
                <ReportQuiet>
                  <span>
                    {wanted || tag
                      ? "No customer matches this."
                      : FILTERS.find((item) => item.id === filter)!.empty}
                  </span>{" "}
                  {isNarrowed ? (
                    <button
                      className="text-foreground underline underline-offset-4"
                      onClick={() => {
                        setFilter("all")
                        setChosenTag(null)
                        setSearch("")
                      }}
                      type="button"
                    >
                      Show everyone
                    </button>
                  ) : null}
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
        )}
      </div>

      {openId ? (
        <CustomerSheet customerId={openId} onClose={close} onOpen={open} />
      ) : null}
    </ConsolePage>
  )
}
