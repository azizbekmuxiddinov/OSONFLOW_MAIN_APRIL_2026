"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react"
import { useSearchParams } from "next/navigation"
import { ImageIcon, SearchIcon, XIcon } from "lucide-react"

import {
  formatShopPrice,
  SHOP_COPY,
  SHOP_LANGUAGES,
  type ShopLanguage,
} from "@workspace/ui/lib/shop-window"
import { getContrastingTextColor } from "@workspace/ui/lib/widget-customization"

import type { ShopPage, ShopPageProduct, ShopProductList } from "./data"
import "./shop-page.css"

const SEARCH_DELAY_MS = 300

/** Fewer than this are all in view, so a search box would only be in the way. */
const SEARCH_FROM = 8

/** The business's chat colour; one that is not a plain hex colour is ignored. */
const accentStyle = (color: string | null) => {
  const accent = color && /^#[0-9a-f]{6}$/i.test(color) ? color : "#15122b"
  const text = getContrastingTextColor(accent)
  const channels = [1, 3, 5].map((at) => parseInt(accent.slice(at, at + 2), 16))
  // A near-black button would vanish on the dark page.
  const isDark = channels.every((channel) => channel < 0x50)

  return {
    "--shop-accent": accent,
    "--shop-accent-text": text,
    "--shop-accent-on-dark": isDark ? "#ffffff" : accent,
    "--shop-accent-on-dark-text": isDark ? "#111111" : text,
  } as CSSProperties
}

const Photo = ({ url }: { url: string | null }) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  return (
    <span aria-hidden className="shop-page-photo">
      {url && url !== failedUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt=""
          decoding="async"
          loading="lazy"
          onError={() => setFailedUrl(url)}
          ref={(image) => {
            // It can fail before React is listening.
            if (image?.complete && image.naturalWidth === 0) {
              setFailedUrl(url)
            }
          }}
          src={url}
        />
      ) : (
        <ImageIcon size={26} strokeWidth={1.5} />
      )}
    </span>
  )
}

const ProductDialog = ({
  product,
  page,
  language,
  widgetOrigin,
  onClose,
}: {
  product: ShopPageProduct
  page: ShopPage
  language: ShopLanguage
  widgetOrigin: string
  onClose: () => void
}) => {
  const copy = SHOP_COPY[language]
  const dialogRef = useRef<HTMLDialogElement>(null)
  const optionsRef = useRef<HTMLFieldSetElement>(null)
  const onSale = product.options.filter((option) => option.available)
  const [picked, setPicked] = useState<string | null>(null)
  const [askedToPick, setAskedToPick] = useState(false)
  const chosen =
    onSale.find((option) => option.name === picked) ??
    (onSale.length === 1 ? onSale[0] : undefined)
  const left = chosen ? chosen.left : product.left

  useEffect(() => {
    const dialog = dialogRef.current

    if (dialog && !dialog.open) {
      dialog.showModal()
    }
  }, [])

  const chatLink = new URL(widgetOrigin)
  chatLink.searchParams.set("organizationId", page.organizationId)
  chatLink.searchParams.set("lang", language)

  if (page.takesOrders) {
    chatLink.searchParams.set("product", product.id)
    if (chosen) chatLink.searchParams.set("option", chosen.name)
  }

  /** Stops the link until a size is chosen, and points at the sizes. */
  const checkChoice = (event: React.MouseEvent) => {
    if (page.takesOrders && product.options.length > 0 && !chosen) {
      event.preventDefault()
      setAskedToPick(true)
      optionsRef.current
        ?.querySelector<HTMLInputElement>("input:not(:disabled)")
        ?.focus()
    }
  }

  return (
    <dialog
      aria-labelledby="shop-product-name"
      className="shop-page-dialog"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        // The dialog itself is only hit outside the sheet inside it.
        if (event.target === event.currentTarget) onClose()
      }}
      ref={dialogRef}
    >
      <div
        className="shop-page-sheet"
        data-plain={product.imageUrl ? undefined : ""}
      >
        <button
          aria-label={copy.close}
          className="shop-page-close"
          onClick={onClose}
          type="button"
        >
          <XIcon size={20} />
        </button>
        {product.imageUrl ? (
          <div
            className="shop-page-sheet-photo"
            data-muted={product.available ? undefined : ""}
          >
            <Photo url={product.imageUrl} />
          </div>
        ) : null}
        <div className="shop-page-sheet-body">
          <h2 id="shop-product-name">{product.name}</h2>
          <p className="shop-page-sheet-price">
            {formatShopPrice(product.price, language)}
          </p>
          {!product.available || left ? (
            <p className="shop-page-note">
              {product.available ? copy.left(left!) : copy.soldOut}
            </p>
          ) : null}

          {product.options.length > 0 ? (
            <fieldset ref={optionsRef}>
              <legend data-alert={askedToPick && !chosen ? "" : undefined}>
                {askedToPick && !chosen ? copy.chooseFirst : copy.choose}
              </legend>
              <div className="shop-page-options">
                {product.options.map((option) => (
                  <label key={option.name}>
                    <input
                      checked={option === chosen}
                      disabled={!option.available}
                      name="option"
                      onChange={() => setPicked(option.name)}
                      type="radio"
                    />
                    <span>
                      {option.name}
                      {option.available ? null : (
                        <span className="sr-only">, {copy.soldOut}</span>
                      )}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}

          {product.description ? (
            <p className="shop-page-description">{product.description}</p>
          ) : null}
        </div>

        <div className="shop-page-actions">
          {product.available || !page.takesOrders ? (
            <>
              <a
                className="shop-page-button"
                data-main=""
                href={chatLink.toString()}
                onClick={checkChoice}
              >
                {page.takesOrders ? copy.orderInChat : copy.writeToUs}
              </a>
              {page.takesOrders && page.telegramBot ? (
                <a
                  className="shop-page-button"
                  href={`https://t.me/${page.telegramBot}?text=${encodeURIComponent(copy.orderMessage(product.name, chosen?.name))}`}
                  onClick={checkChoice}
                >
                  {copy.orderInTelegram}
                </a>
              ) : null}
              {page.takesOrders ? (
                <p className="shop-page-note">{copy.cash}</p>
              ) : null}
            </>
          ) : (
            <button className="shop-page-button" disabled type="button">
              {copy.soldOut}
            </button>
          )}
        </div>
      </div>
    </dialog>
  )
}

export const ShopPageView = ({
  page,
  language,
  first,
  opened,
  widgetOrigin,
}: {
  page: ShopPage
  language: ShopLanguage
  first: ShopProductList
  /** The product in the address, which may not be among the first. */
  opened: ShopPageProduct | null
  widgetOrigin: string
}) => {
  const copy = SHOP_COPY[language]
  const params = useSearchParams()
  const [list, setList] = useState(first)
  const [searchText, setSearchText] = useState("")
  const [state, setState] = useState<"ready" | "loading" | "failed">("ready")
  const requestRef = useRef<AbortController | null>(null)
  const pushedRef = useRef(false)
  const search = searchText.trim()
  const [shownSearch, setShownSearch] = useState("")

  const load = useCallback(
    async (query: string, cursor: string | null) => {
      requestRef.current?.abort()
      const request = new AbortController()
      requestRef.current = request
      setState("loading")

      try {
        const url = new URLSearchParams()
        if (query) url.set("q", query)
        if (cursor) url.set("cursor", cursor)
        const response = await fetch(`/shop/${page.slug}/products?${url}`, {
          signal: request.signal,
        })

        if (!response.ok) {
          throw new Error("Unavailable")
        }

        const next = (await response.json()) as ShopProductList
        setList((current) => {
          if (!cursor) return next
          const known = new Set(current.products.map((item) => item.id))
          return {
            ...next,
            products: [
              ...current.products,
              ...next.products.filter((item) => !known.has(item.id)),
            ],
          }
        })
        setShownSearch(query)
        setState("ready")
      } catch {
        if (!request.signal.aborted) setState("failed")
      }
    },
    [page.slug]
  )

  useEffect(() => {
    if (search === shownSearch) {
      return
    }

    const timeout = window.setTimeout(() => {
      if (search) {
        void load(search, null)
      } else {
        // Clearing the search needs no request.
        requestRef.current?.abort()
        setList(first)
        setShownSearch("")
        setState("ready")
      }
    }, SEARCH_DELAY_MS)

    return () => window.clearTimeout(timeout)
  }, [first, load, search, shownSearch])

  const openId = params.get("p")
  const [lastOpened, setLastOpened] = useState(opened)
  const openProduct = useMemo(
    () =>
      openId
        ? (list.products.find((item) => item.id === openId) ??
          [lastOpened, opened].find((item) => item?.id === openId) ??
          null)
        : null,
    [lastOpened, list.products, openId, opened]
  )

  // Closed, by whichever way: the keyboard goes on from the same product.
  const lastOpenedId = lastOpened?.id
  useEffect(() => {
    if (!openId && lastOpenedId) {
      document
        .getElementById(`product-${lastOpenedId}`)
        ?.focus({ preventScroll: true })
    }
  }, [lastOpenedId, openId])

  const addressWith = (productId: string | null) => {
    const next = new URLSearchParams(params)
    if (productId) next.set("p", productId)
    else next.delete("p")
    return `/shop/${page.slug}${next.size ? `?${next}` : ""}`
  }

  // An open product is a step in the browser's history, so the phone's back
  // button closes it instead of leaving the shop.
  const openDialog = (product: ShopPageProduct) => {
    setLastOpened(product)
    pushedRef.current = true
    window.history.pushState(null, "", addressWith(product.id))
  }

  const closeDialog = () => {
    if (pushedRef.current) {
      pushedRef.current = false
      window.history.back()
    } else {
      window.history.replaceState(null, "", addressWith(null))
    }
  }

  const chatHref = `${widgetOrigin}/?${new URLSearchParams({
    organizationId: page.organizationId,
    lang: language,
  })}`
  // Without a single photo a wall of empty frames says less than a list.
  const isPlain = first.products.every((product) => !product.imageUrl)
  const hasSearch =
    first.cursor !== null || first.products.length >= SEARCH_FROM

  return (
    <div
      className="shop-page"
      lang={language}
      style={accentStyle(page.color)}
      translate="no"
    >
      <header className="shop-page-header">
        <nav aria-label={copy.language} className="shop-page-languages">
          {(Object.keys(SHOP_LANGUAGES) as ShopLanguage[]).map((item) => (
            <a
              aria-current={item === language ? "true" : undefined}
              href={`/shop/${page.slug}?lang=${item}`}
              hrefLang={item}
              key={item}
              lang={item}
            >
              {SHOP_LANGUAGES[item]}
            </a>
          ))}
        </nav>
        {page.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img alt="" className="shop-page-logo" src={page.logoUrl} />
        ) : null}
        <h1>{page.name}</h1>
        <div className="shop-page-contact">
          <a className="shop-page-button" href={chatHref}>
            {copy.writeToUs}
          </a>
          {page.telegramBot ? (
            <a
              className="shop-page-button"
              href={`https://t.me/${page.telegramBot}`}
            >
              Telegram
            </a>
          ) : null}
        </div>
      </header>

      <main id="main">
        {hasSearch ? (
          <label className="shop-page-search">
            <SearchIcon aria-hidden size={18} />
            <input
              aria-label={copy.search}
              autoComplete="off"
              enterKeyHint="search"
              maxLength={80}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder={copy.search}
              type="search"
              value={searchText}
            />
          </label>
        ) : null}

        {list.products.length > 0 ? (
          <ul
            aria-busy={state === "loading"}
            aria-label={copy.products}
            className="shop-page-grid"
            data-plain={isPlain ? "" : undefined}
          >
            {list.products.map((product) => (
              <li
                data-muted={product.available ? undefined : ""}
                key={product.id}
              >
                {isPlain ? null : <Photo url={product.imageUrl} />}
                <button
                  id={`product-${product.id}`}
                  onClick={() => openDialog(product)}
                  type="button"
                >
                  {product.name}
                </button>
                <p className="shop-page-price">
                  {formatShopPrice(product.price, language)}
                </p>
                {!product.available || product.left ? (
                  <p className="shop-page-note">
                    {product.available
                      ? copy.left(product.left!)
                      : copy.soldOut}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        ) : state === "failed" ? null : (
          <div className="shop-page-empty" role="status">
            <h2>{shownSearch ? copy.nothingFound : copy.empty}</h2>
            <p>{shownSearch ? copy.tryAnother : copy.emptyHint}</p>
          </div>
        )}

        {state === "failed" ? (
          <div className="shop-page-more" role="alert">
            <p>{copy.failed}</p>
            <button
              className="shop-page-button"
              onClick={() =>
                void load(search, search === shownSearch ? list.cursor : null)
              }
              type="button"
            >
              {copy.retry}
            </button>
          </div>
        ) : list.cursor ? (
          <div className="shop-page-more">
            <button
              className="shop-page-button"
              disabled={state === "loading"}
              onClick={() => void load(shownSearch, list.cursor)}
              type="button"
            >
              {state === "loading" ? copy.loading : copy.showMore}
            </button>
          </div>
        ) : null}
      </main>

      <footer className="shop-page-footer">
        <a href="https://www.osonflow.uz">{copy.madeWith}</a>
      </footer>

      {openProduct ? (
        <ProductDialog
          key={openProduct.id}
          language={language}
          onClose={closeDialog}
          page={page}
          product={openProduct}
          widgetOrigin={widgetOrigin}
        />
      ) : null}
    </div>
  )
}
