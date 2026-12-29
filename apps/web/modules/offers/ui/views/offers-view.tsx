"use client"

import { useState } from "react"
import Link from "next/link"
import { useMutation, useQuery } from "convex/react"
import { ArrowLeftIcon, ChevronRightIcon, PlusIcon } from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"
import { Switch } from "@workspace/ui/components/switch"

import { useLanguage } from "@/lib/i18n/language-provider"
import { ConsolePage } from "@/modules/dashboard/ui/components/console"
import { PageBar } from "@/modules/dashboard/ui/components/report"
import { SkeletonRows } from "@/modules/dashboard/ui/components/report-skeleton"
import "@/modules/dashboard/ui/styles/report.css"
import { errorText, useMoney } from "@/modules/shop/lib/money"
import { dayOf, lastDayOf, useDayLabel } from "@/modules/shop/lib/promo-date"
import "@/modules/shop/ui/styles/shop.css"

import {
  KIND_LABELS,
  titleOf,
  type Offer,
  type OfferKind,
} from "../../lib/offer-draft"
import { OfferEditor } from "../components/offer-editor"
import { WheelWinners } from "../components/wheel-winners"
import "../styles/offers.css"

const KIND_TEXT: Record<OfferKind, string> = {
  message: "A few words by the chat button that start a conversation.",
  product: "One product with its photo and price, ordered in the chat.",
  discount: "One of your promo codes, ready to use in the chat.",
  wheel: "They leave a phone number, spin once and may win a discount.",
}

const PROBLEMS: Record<NonNullable<Offer["problem"]>, string> = {
  not_selling:
    "Not showing: your assistant doesn't take orders in the website chat yet.",
  no_product: "Not showing: the product is no longer on sale.",
  sold_out: "Not showing: the product is sold out.",
  no_code: "Not showing: the promo code no longer works.",
  prizes_gone: "Not showing: every prize has been won.",
}

/** What came of it, each step smaller than the one before. */
const useResults = () => {
  const money = useMoney()

  return (offer: Offer) => {
    if (!offer.seen && !offer.phones && !offer.orders) {
      return offer.isActive ? ["Nobody has seen it yet"] : []
    }

    return [
      offer.seen === 1 ? "Seen once" : `Seen ${offer.seen} times`,
      offer.kind === "wheel"
        ? offer.phones === 1
          ? "1 phone number"
          : `${offer.phones} phone numbers`
        : offer.taken === 1
          ? "1 person pressed it"
          : `${offer.taken} people pressed it`,
      offer.orders === 0
        ? "no orders yet"
        : offer.orders === 1
          ? `1 order for ${money(offer.sold)}`
          : `${offer.orders} orders for ${money(offer.sold)}`,
    ]
  }
}

const OfferRow = ({
  offer,
  today,
  onOpen,
}: {
  offer: Offer
  today: string
  onOpen: () => void
}) => {
  const { language } = useLanguage()
  const dayLabel = useDayLabel()
  const results = useResults()(offer)
  const setActive = useMutation(api.private.siteOffers.setActive)
  const [isListOpen, setIsListOpen] = useState(false)
  const lastDay =
    offer.stopsAt === undefined ? undefined : lastDayOf(offer.stopsAt)
  const firstDay =
    offer.startsAt === undefined ? undefined : dayOf(offer.startsAt)
  const hasEnded = lastDay !== undefined && lastDay < today
  const note = hasEnded
    ? `Ended on ${dayLabel(lastDay, today)}`
    : !offer.isActive
      ? "It is switched off"
      : offer.problem
        ? PROBLEMS[offer.problem]
        : firstDay && firstDay > today
          ? `Starts on ${dayLabel(firstDay, today)}`
          : lastDay
            ? `Showing until ${dayLabel(lastDay, today)}`
            : "Showing on your website"

  return (
    <li className="report-panel overflow-hidden">
      <div className="shop-row flex items-start justify-between gap-4 border-t-0 px-5 py-5 sm:px-6">
        <div className="min-w-0">
          <p className="text-[0.8125rem] text-muted-foreground">
            {KIND_LABELS[offer.kind]}
          </p>
          <h2 className="mt-0.5">
            <button
              className="shop-row-open text-[1.1875rem] leading-snug font-bold tracking-[-0.02em] text-balance"
              onClick={onOpen}
              translate="no"
              type="button"
            >
              {titleOf(offer, language)}
            </button>
          </h2>
          {results.length ? (
            <p className="mt-2 text-[0.9375rem] leading-relaxed tabular-nums">
              {results.map((result, index) => (
                <span key={result}>
                  {index ? " · " : ""}
                  <span>{result}</span>
                </span>
              ))}
            </p>
          ) : null}
          <p
            className={
              offer.isActive && offer.problem && !hasEnded
                ? "mt-1 text-[0.8125rem] leading-relaxed font-medium text-destructive"
                : "mt-1 text-[0.8125rem] leading-relaxed text-muted-foreground"
            }
          >
            {note}
          </p>
          {offer.phones ? (
            <Button
              aria-expanded={isListOpen}
              className="relative z-10 mt-3"
              onClick={() => setIsListOpen((isOpen) => !isOpen)}
              size="sm"
              variant="secondary"
            >
              {isListOpen ? "Hide the list" : "Who spun it"}
            </Button>
          ) : null}
        </div>
        <Switch
          aria-label="Show this offer"
          checked={offer.isActive}
          className="relative z-10 mt-1 shrink-0"
          onCheckedChange={(isActive) =>
            void setActive({ offerId: offer._id, isActive }).catch(
              (error: unknown) =>
                toast.error(errorText(error, "Couldn't save. Try again."))
            )
          }
        />
      </div>
      {isListOpen ? <WheelWinners offerId={offer._id} /> : null}
    </li>
  )
}

const Intro = ({ onCreate }: { onCreate: () => void }) => (
  <section className="report-panel px-6 py-8 sm:px-9 sm:py-10">
    <h2 className="max-w-[20ch] text-[1.75rem] leading-[1.12] font-bold tracking-[-0.035em] text-balance">
      Say something before a visitor leaves
    </h2>
    <p className="mt-3 max-w-[52ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
      Show a product, a discount or a lucky wheel at the right moment. One press
      opens the chat, and your assistant takes the order there.
    </p>
    <div className="shop-example mt-7">
      <p data-from="customer">
        I have the promo code K7M4-QX9P. I&apos;d like to order with it.
      </p>
      <p data-from="assistant">
        It takes 10% off. What would you like to order?
      </p>
    </div>
    <Button className="mt-7" onClick={onCreate} size="lg">
      Make your first offer
    </Button>
  </section>
)

const KindPicker = ({
  onPick,
  onClose,
}: {
  onPick: (kind: OfferKind) => void
  onClose: () => void
}) => (
  <div className="report flex flex-col gap-4">
    <div>
      <Button
        className="-ml-2.5 text-muted-foreground"
        onClick={onClose}
        size="sm"
        variant="ghost"
      >
        <ArrowLeftIcon data-icon="inline-start" />
        All offers
      </Button>
      <PageBar title="What will you offer?" />
    </div>
    <ul className="report-panel overflow-hidden">
      {(Object.keys(KIND_LABELS) as OfferKind[]).map((kind) => (
        <li
          className="shop-row flex items-center justify-between gap-4 px-5 py-5 first:border-t-0 sm:px-6"
          key={kind}
        >
          <div className="min-w-0">
            <button
              className="shop-row-open text-[1.0625rem] font-bold tracking-[-0.015em]"
              onClick={() => onPick(kind)}
              type="button"
            >
              {KIND_LABELS[kind]}
            </button>
            <p className="mt-0.5 text-[0.9375rem] leading-relaxed text-muted-foreground">
              {KIND_TEXT[kind]}
            </p>
          </div>
          <ChevronRightIcon
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground"
          />
        </li>
      ))}
    </ul>
  </div>
)

type Screen =
  | { at: "list" }
  | { at: "kinds" }
  | { at: "editor"; offer: Offer | null; kind: OfferKind }

export const OffersView = () => {
  const data = useQuery(api.private.siteOffers.getAll, {})
  const [today] = useState(() => dayOf(Date.now()))
  const [screen, setScreen] = useState<Screen>({ at: "list" })
  const showList = () => setScreen({ at: "list" })
  const showKinds = () => setScreen({ at: "kinds" })

  if (data && screen.at === "editor") {
    return (
      <ConsolePage key="editor">
        <OfferEditor
          button={data.button}
          kind={screen.kind}
          offer={screen.offer}
          onClose={showList}
        />
      </ConsolePage>
    )
  }

  if (screen.at === "kinds") {
    return (
      <ConsolePage key="kinds" width="narrow">
        <KindPicker
          onClose={showList}
          onPick={(kind) => setScreen({ at: "editor", offer: null, kind })}
        />
      </ConsolePage>
    )
  }

  return (
    <ConsolePage key="list" width="narrow">
      <div className="report flex flex-col gap-4">
        <PageBar
          actions={
            data?.offers.length ? (
              <Button onClick={showKinds}>
                <PlusIcon data-icon="inline-start" />
                New offer
              </Button>
            ) : null
          }
          hint="They show only on a website that has your Osonflow chat on it."
          title="Website offers"
        />

        {data === undefined ? (
          <div className="report-panel p-5">
            <SkeletonRows avatar={false} count={3} trailing={1} />
          </div>
        ) : data.offers.length === 0 ? (
          <Intro onCreate={showKinds} />
        ) : (
          <>
            <ul className="flex flex-col gap-4">
              {data.offers.map((offer) => (
                <OfferRow
                  key={offer._id}
                  offer={offer}
                  onOpen={() =>
                    setScreen({ at: "editor", offer, kind: offer.kind })
                  }
                  today={today}
                />
              ))}
            </ul>
            <p className="px-1 text-[0.8125rem] leading-relaxed text-muted-foreground">
              Numbers are from the last 30 days.
            </p>
          </>
        )}

        {data && !data.sells ? (
          <section className="report-panel flex flex-wrap items-center justify-between gap-x-5 gap-y-3 px-5 py-4 sm:px-6">
            <p className="min-w-[min(100%,14rem)] flex-1 text-[0.9375rem] leading-relaxed">
              Products, discounts and the wheel need an assistant that takes
              orders in the website chat.
            </p>
            <Button asChild size="sm" variant="secondary">
              <Link href="/products">Open products</Link>
            </Button>
          </section>
        ) : null}
        <p className="px-1 text-[0.8125rem] leading-relaxed text-muted-foreground">
          <Link
            className="rounded-sm font-medium underline underline-offset-2"
            href="/integrations"
          >
            How to put the chat on your website
          </Link>
        </p>
      </div>
    </ConsolePage>
  )
}
