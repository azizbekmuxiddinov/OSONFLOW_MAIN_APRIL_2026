"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useAtom, useAtomValue } from "jotai"
import { usePaginatedQuery, useQuery } from "convex/react"
import { ArrowLeftIcon, SearchIcon, XIcon } from "lucide-react"
import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Spinner } from "@workspace/ui/components/spinner"
import { withReachableConvexUrls } from "@workspace/ui/lib/convex-url"
import {
  formatShopPrice,
  SHOP_MONTHLY_COPY,
} from "@workspace/ui/lib/shop-window"
import { cn } from "@workspace/ui/lib/utils"
import {
  organizationIdAtom,
  selectedProductAtom,
} from "../../atoms/widget-atoms"
import { useOpenHome } from "../../hooks/use-open-home"
import {
  useOrderInChat,
  useShopCopy,
  type WidgetProduct,
} from "../../hooks/use-shop"
import {
  ProductPhoto,
  ProductPrice,
  ProductRating,
} from "../components/product-parts"
import { ProductReviews } from "../components/product-reviews"
import { WidgetFooter } from "../components/widget-footer"

const PAGE_SIZE = 24
const SEARCH_DELAY_MS = 250

const GOES_WITH_TITLE = {
  uz: "Bunga mos keladi",
  ru: "К этому подойдёт",
  en: "Goes well with this",
} as const

const headerButtonClassName =
  "size-9 rounded-full text-zinc-600 hover:bg-zinc-100"

const ProductCard = ({
  product,
  isPlain,
  onOpen,
}: {
  product: WidgetProduct
  /** No product here has a photo, so the list shows none. */
  isPlain: boolean
  onOpen: () => void
}) => {
  const { copy, language } = useShopCopy()

  if (isPlain) {
    return (
      <button
        className="flex w-full cursor-pointer items-baseline justify-between gap-4 border-b border-zinc-100 px-4 py-3.5 text-left outline-none hover:bg-zinc-50 focus-visible:bg-zinc-100"
        onClick={onOpen}
        type="button"
      >
        <span className="min-w-0 text-sm font-medium break-words text-zinc-950">
          {product.name}
          <ProductRating
            className="mt-0.5"
            language={language}
            rating={product.rating}
          />
          {!product.available || product.left ? (
            <span className="mt-0.5 block text-xs font-normal text-zinc-500">
              {product.available ? copy.left(product.left!) : copy.soldOut}
            </span>
          ) : null}
        </span>
        <span className="max-w-[55%] shrink-0 text-right text-sm font-bold text-zinc-950 tabular-nums">
          <ProductPrice language={language} product={product} />
        </span>
      </button>
    )
  }

  return (
    <button
      className="group flex min-w-0 cursor-pointer flex-col rounded-[14px] text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2"
      onClick={onOpen}
      type="button"
    >
      <ProductPhoto
        className="aspect-square w-full"
        faded={!product.available}
        url={product.imageUrl}
      />
      <span className="mt-2 line-clamp-2 text-[13px] leading-snug font-medium break-words text-zinc-950 group-hover:underline">
        {product.name}
      </span>
      <span className="mt-1 text-sm font-bold text-zinc-950 tabular-nums">
        <ProductPrice language={language} product={product} />
      </span>
      <ProductRating
        className="mt-0.5"
        language={language}
        rating={product.rating}
      />
      {!product.available || product.left ? (
        <span className="mt-0.5 text-xs text-zinc-500">
          {product.available ? copy.left(product.left!) : copy.soldOut}
        </span>
      ) : null}
    </button>
  )
}

const ProductDetails = ({
  product: opened,
  onOpen,
  onBack,
  onClose,
}: {
  product: WidgetProduct
  onOpen: (product: WidgetProduct) => void
  onBack: () => void
  onClose: () => void
}) => {
  const { copy, language } = useShopCopy()
  const organizationId = useAtomValue(organizationIdAtom)
  const { isOrdering, orderInChat } = useOrderInChat()
  const backRef = useRef<HTMLButtonElement>(null)
  const optionsRef = useRef<HTMLFieldSetElement>(null)
  // Kept live, so the last pair selling out shows before it is asked for.
  const current = useQuery(
    api.public.shop.getProduct,
    organizationId ? { organizationId, productId: opened.id } : "skip"
  )
  const product = useMemo(
    () => (current ? withReachableConvexUrls(current) : opened),
    [current, opened]
  )
  const isGone = current === null
  const onSale = product.options.filter((option) => option.available)
  const [picked, setPicked] = useState<string | null>(null)
  const [askedToPick, setAskedToPick] = useState(false)
  const chosen =
    onSale.find((option) => option.name === picked) ??
    (onSale.length === 1 ? onSale[0] : undefined)
  const left = chosen ? chosen.left : product.left

  useEffect(() => {
    backRef.current?.focus({ preventScroll: true })
  }, [])

  const order = () => {
    if (product.options.length > 0 && !chosen) {
      setAskedToPick(true)
      optionsRef.current
        ?.querySelector<HTMLInputElement>("input:not(:disabled)")
        ?.focus()
      return
    }

    void orderInChat(copy.orderMessage(product.name, chosen?.name))
  }

  return (
    <div
      className="absolute inset-0 z-10 flex flex-col bg-white"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          onBack()
        }
      }}
    >
      <header className="flex shrink-0 items-center justify-between px-3.5 py-3">
        <Button
          aria-label={copy.back}
          className={headerButtonClassName}
          onClick={onBack}
          ref={backRef}
          size="icon"
          type="button"
          variant="ghost"
        >
          <ArrowLeftIcon className="size-4" />
        </Button>
        <Button
          aria-label={copy.close}
          className={headerButtonClassName}
          onClick={onClose}
          size="icon"
          type="button"
          variant="ghost"
        >
          <XIcon className="size-5" />
        </Button>
      </header>

      <article className="min-h-0 flex-1 overflow-y-auto px-4 pb-5">
        {product.imageUrl ? (
          <ProductPhoto
            className="h-[min(44vh,22rem)] w-full"
            faded={!product.available}
            fit="contain"
            url={product.imageUrl}
          />
        ) : null}
        <h1 className="mt-3 text-lg leading-snug font-bold tracking-tight break-words text-zinc-950">
          {product.name}
        </h1>
        <p className="mt-1 text-lg font-bold text-zinc-950 tabular-nums">
          <ProductPrice language={language} product={product} />
        </p>
        {isGone || !product.available || left ? (
          <p className="mt-1 text-[13px] text-zinc-600" role="status">
            {isGone
              ? copy.gone
              : product.available
                ? copy.left(left!)
                : copy.soldOut}
          </p>
        ) : null}

        {product.monthly?.length && !isGone && product.available ? (
          <section className="mt-3 text-[13px] text-zinc-600">
            <h2 className="font-semibold text-zinc-950">
              {SHOP_MONTHLY_COPY[language].title}
            </h2>
            <ul className="mt-0.5 tabular-nums">
              {product.monthly.map((item) => (
                <li key={item.months}>
                  {`${SHOP_MONTHLY_COPY[language].line(item.months)}: ${SHOP_MONTHLY_COPY[language].each(formatShopPrice(item.perMonth, language))}`}
                </li>
              ))}
            </ul>
            {current?.monthlyNote ? (
              <p className="mt-1 whitespace-pre-line">{current.monthlyNote}</p>
            ) : null}
            <p className="mt-1">{SHOP_MONTHLY_COPY[language].honest}</p>
          </section>
        ) : null}

        {product.options.length > 0 && !isGone ? (
          <fieldset className="mt-4" ref={optionsRef}>
            <legend
              className={cn(
                "text-[13px]",
                askedToPick && !chosen
                  ? "font-semibold text-rose-600"
                  : "text-zinc-600"
              )}
            >
              {askedToPick && !chosen ? copy.chooseFirst : copy.choose}
            </legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {product.options.map((option) => (
                <label
                  className={cn(
                    "relative inline-flex min-h-10 min-w-11 cursor-pointer items-center justify-center rounded-[12px] bg-zinc-100 px-3 text-sm font-semibold break-words text-zinc-950 has-focus-visible:ring-2 has-focus-visible:ring-[var(--primary)] has-focus-visible:ring-offset-2",
                    option === chosen &&
                      "bg-[var(--primary)] text-[var(--primary-foreground)]",
                    !option.available &&
                      "cursor-not-allowed text-zinc-400 line-through"
                  )}
                  key={option.name}
                >
                  <input
                    checked={option === chosen}
                    className="sr-only"
                    disabled={!option.available}
                    name="product-option"
                    onChange={() => setPicked(option.name)}
                    type="radio"
                  />
                  {option.name}
                  {option.available ? null : (
                    <span className="sr-only">, {copy.soldOut}</span>
                  )}
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}

        {product.description ? (
          <p className="mt-4 text-sm leading-relaxed break-words whitespace-pre-line text-zinc-700">
            {product.description}
          </p>
        ) : null}

        {product.rating && organizationId && !isGone ? (
          <ProductReviews
            language={language}
            organizationId={organizationId}
            productId={product.id}
            rating={product.rating}
          />
        ) : null}

        {product.goesWith?.length && !isGone ? (
          <section className="mt-6">
            <h2 className="text-[13px] text-zinc-600">
              {GOES_WITH_TITLE[language]}
            </h2>
            <ul className="mt-1.5">
              {product.goesWith.map((item) => (
                <li key={item.id}>
                  <button
                    className="flex w-full cursor-pointer items-center gap-3 rounded-[12px] py-2 text-left outline-none hover:bg-zinc-50 focus-visible:bg-zinc-100"
                    onClick={() => onOpen(item)}
                    type="button"
                  >
                    {item.imageUrl ? (
                      <ProductPhoto
                        className="size-11 shrink-0"
                        faded={false}
                        url={item.imageUrl}
                      />
                    ) : null}
                    <span className="min-w-0 flex-1 text-sm font-medium break-words text-zinc-950">
                      {item.name}
                    </span>
                    <span className="max-w-[55%] shrink-0 text-right text-sm font-bold text-zinc-950 tabular-nums">
                      <ProductPrice language={language} product={item} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </article>

      <div className="shrink-0 border-t border-zinc-100 px-4 py-3">
        <Button
          className="h-11 w-full text-[15px] font-semibold"
          disabled={isOrdering || isGone || !product.available}
          onClick={order}
          type="button"
        >
          {product.available || isGone ? copy.order : copy.soldOut}
        </Button>
      </div>
    </div>
  )
}

export const WidgetProductsScreen = () => {
  const { openHome } = useOpenHome()
  const { copy } = useShopCopy()
  const organizationId = useAtomValue(organizationIdAtom)
  const [selected, setSelected] = useAtom(selectedProductAtom)
  const [searchText, setSearchText] = useState("")
  const [search, setSearch] = useState("")
  const openedFromRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const timeout = window.setTimeout(
      () => setSearch(searchText.trim()),
      SEARCH_DELAY_MS
    )

    return () => window.clearTimeout(timeout)
  }, [searchText])

  const { results, status, loadMore } = usePaginatedQuery(
    api.public.shop.listProducts,
    organizationId ? { organizationId, ...(search ? { search } : {}) } : "skip",
    { initialNumItems: PAGE_SIZE }
  )
  const products = useMemo(() => withReachableConvexUrls(results), [results])
  const isPlain = !products.some((product) => product.imageUrl)

  const closeDetails = () => {
    setSelected(null)
    window.requestAnimationFrame(() => openedFromRef.current?.focus())
  }

  const close = () => {
    setSelected(null)
    openHome()
  }

  return (
    <>
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-white">
        {/* Stays mounted under an open product, so going back keeps the place
            in a long list. */}
        <div className="flex min-h-0 flex-1 flex-col" inert={Boolean(selected)}>
          <header className="shrink-0 px-4 pt-4 pb-3.5">
            <div className="grid grid-cols-[2.5rem_1fr_2.5rem] items-center">
              <span />
              <h1 className="text-center text-xl font-bold tracking-tight">
                {copy.products}
              </h1>
              <Button
                aria-label={copy.close}
                className={headerButtonClassName}
                onClick={close}
                size="icon"
                type="button"
                variant="ghost"
              >
                <XIcon className="size-5" />
              </Button>
            </div>
            <label className="mt-4 flex items-center gap-2 rounded-[14px] bg-zinc-100 px-3 py-1.5">
              <SearchIcon
                aria-hidden
                className="size-4 shrink-0 text-zinc-500"
              />
              <Input
                aria-label={copy.search}
                className="h-8 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
                enterKeyHint="search"
                maxLength={80}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder={copy.search}
                type="search"
                value={searchText}
              />
            </label>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto border-t border-zinc-100">
            {status === "LoadingFirstPage" ? (
              <div className="flex justify-center py-12 text-zinc-400">
                <Spinner className="size-5" />
              </div>
            ) : products.length > 0 ? (
              <>
                <div
                  className={
                    isPlain
                      ? undefined
                      : "grid grid-cols-2 gap-x-3 gap-y-5 p-4 min-[34rem]:grid-cols-3 min-[52rem]:grid-cols-4"
                  }
                >
                  {products.map((product) => (
                    <ProductCard
                      isPlain={isPlain}
                      key={product.id}
                      onOpen={() => {
                        openedFromRef.current =
                          document.activeElement as HTMLElement | null
                        setSelected(product)
                      }}
                      product={product}
                    />
                  ))}
                </div>
                {status === "CanLoadMore" || status === "LoadingMore" ? (
                  <Button
                    className="mx-4 mt-2 mb-4 h-10 w-[calc(100%-2rem)]"
                    disabled={status === "LoadingMore"}
                    onClick={() => loadMore(PAGE_SIZE)}
                    type="button"
                    variant="secondary"
                  >
                    {status === "LoadingMore" ? copy.loading : copy.showMore}
                  </Button>
                ) : null}
              </>
            ) : (
              <div className="py-10 text-center" role="status">
                <p className="text-sm font-semibold text-zinc-950">
                  {search ? copy.nothingFound : copy.empty}
                </p>
                <p className="mt-2 text-sm text-zinc-500">
                  {search ? copy.tryAnother : copy.emptyHint}
                </p>
              </div>
            )}
          </div>
        </div>

        {selected ? (
          <ProductDetails
            key={selected.id}
            onBack={closeDetails}
            onClose={close}
            onOpen={setSelected}
            product={selected}
          />
        ) : null}
      </div>

      <WidgetFooter />
    </>
  )
}
