"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react"
import dynamic from "next/dynamic"
import { useSearchParams } from "next/navigation"
import { ChevronRightIcon, SearchIcon } from "lucide-react"

import { readStartParameter } from "@workspace/backend/lib/channelPost"
import { searchShop } from "@workspace/backend/lib/shopSearch"
import {
  formatShopPrice,
  isShopLanguage,
  SHOP_CART_COPY,
  SHOP_COPY,
  SHOP_LANGUAGES,
  type ShopLanguage,
} from "@workspace/ui/lib/shop-window"

import { cartApi, type PlacedOrder, type ShopOrder } from "./cart-api"
import type { ShopPage, ShopPageProduct, ShopProductList } from "./data"
import { introduceToChat } from "./hand-over"
import { accentStyle, shopColors } from "./look"
import { ProductCard } from "./product-card"
import { PREVIEW_COPY, type ShopPreview } from "./preview"
import { ProductPanel } from "./product-panel"
import { attempt, useBackButton, useMainButton, useTelegram } from "./telegram"
import { useShopCart } from "./use-shop-cart"
import "./shop-page.css"

// Fetched after the shelf is up: nobody checks out in the first second.
const loadCartPanel = () => import("./cart-panel")
const CartPanel = dynamic(() => loadCartPanel().then((m) => m.CartPanel), {
  ssr: false,
})
const OrdersPanel = dynamic(
  () => import("./orders-panel").then((m) => m.OrdersPanel),
  { ssr: false }
)

const SEARCH_DELAY_MS = 300

/** Fewer than this are all in view, so a search box would only be in the way. */
const SEARCH_FROM = 8

const ORDER_NEWS_MS = 14 * 24 * 60 * 60 * 1000

/** `p` is a product's own address; the other two are only this visitor's. */
type PanelName = "p" | "cart" | "orders"

export const ShopPageView = ({
  page,
  language: firstLanguage,
  first,
  opened,
  widgetOrigin,
  preview,
}: {
  page: ShopPage
  language: ShopLanguage
  first: ShopProductList
  /** The product in the address, which may not be among the first. */
  opened: ShopPageProduct | null
  widgetOrigin: string
  /** Set when the shop is only being looked at, before there is one. */
  preview?: ShopPreview
}) => {
  const params = useSearchParams()
  const telegram = useTelegram()
  const cart = useShopCart(page.organizationId)
  const chosenLanguage = params.get("lang")
  const telegramLanguage = telegram?.initDataUnsafe.user?.language_code?.slice(
    0,
    2
  )
  const language = isShopLanguage(chosenLanguage)
    ? chosenLanguage
    : isShopLanguage(telegramLanguage)
      ? telegramLanguage
      : firstLanguage
  const copy = SHOP_COPY[language]
  const words = SHOP_CART_COPY[language]
  const price = (value: number) => formatShopPrice(value, language)

  const [list, setList] = useState(first)
  const [searchText, setSearchText] = useState("")
  const [state, setState] = useState<"ready" | "loading" | "failed">("ready")
  const requestRef = useRef<AbortController | null>(null)
  const pushedRef = useRef(false)
  const search = searchText.trim()
  const [shownSearch, setShownSearch] = useState("")
  // With every product already here, a search needs no internet at all.
  const isWhole = first.cursor === null

  const colors = useMemo(() => shopColors(page.color), [page.color])
  const isNight = telegram?.colorScheme === "dark"
  const buttonColors = {
    color:
      isNight && colors.isDark
        ? "#ffffff"
        : !isNight && colors.isLight
          ? "#15122b"
          : colors.accent,
    text:
      isNight && colors.isDark
        ? "#111111"
        : !isNight && colors.isLight
          ? "#ffffff"
          : colors.text,
  }

  /* ── products ────────────────────────────────────────────────────────── */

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
    if (isWhole || search === shownSearch) {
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
  }, [first, isWhole, load, search, shownSearch])

  const products = useMemo(
    () =>
      isWhole && search ? searchShop(first.products, search) : list.products,
    [first.products, isWhole, list.products, search]
  )
  const activeSearch = isWhole ? search : shownSearch

  /* ── what is open ────────────────────────────────────────────────────── */

  const openId = params.get("p")
  const isCartOpen = params.has("cart") && page.ordersHere && cart.isReady
  const isOrdersOpen = params.has("orders") && cart.isReady
  const [lastOpened, setLastOpened] = useState(opened)
  const openProduct = useMemo(
    () =>
      openId
        ? ([...list.products, ...first.products, lastOpened, opened].find(
            (item) => item?.id === openId
          ) ?? null)
        : null,
    [first.products, lastOpened, list.products, openId, opened]
  )
  const isAnyOpen = Boolean(openProduct) || isCartOpen || isOrdersOpen

  // Closed, by whichever way: the keyboard goes on from the same product.
  const lastOpenedId = lastOpened?.id
  useEffect(() => {
    if (!openId && lastOpenedId) {
      document
        .getElementById(`product-${lastOpenedId}`)
        ?.focus({ preventScroll: true })
    }
  }, [lastOpenedId, openId])

  const path = preview?.path ?? `/shop/${page.slug}`
  const addressWith = (change: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [name, value] of Object.entries(change)) {
      if (value === null) next.delete(name)
      else next.set(name, value)
    }
    return `${path}${next.size ? `?${next}` : ""}`
  }

  /* ── from a post in the shop's channel ───────────────────────────────── */

  const start = readStartParameter(params.get("tgWebAppStartParam"))
  const fromPost = params.get("from") ?? start?.code
  const { isReady: isCartReady, setFrom } = cart
  useEffect(() => {
    if (!isCartReady || !fromPost) return

    setFrom(fromPost.slice(0, 16))
    // What follows the # is Telegram's, and its script may not have read it yet.
    window.history.replaceState(
      null,
      "",
      addressWith({
        ...(start && !params.has("p") ? { p: start.productId } : {}),
        from: null,
        tgWebAppStartParam: null,
      }) + window.location.hash
    )
    // Once, for the address the page was opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCartReady, fromPost])

  // An open panel is a step in the browser's history, so the phone's back
  // button closes it instead of leaving the shop. One panel replaces another.
  const show = (panel: PanelName, value = "1") => {
    const address = addressWith({
      p: null,
      cart: null,
      orders: null,
      [panel]: value,
    })

    if (isAnyOpen) {
      window.history.replaceState(null, "", address)
    } else {
      pushedRef.current = true
      window.history.pushState(null, "", address)
    }
  }

  const closePanel = () => {
    setPlaced(null)

    if (pushedRef.current) {
      pushedRef.current = false
      window.history.back()
    } else {
      window.history.replaceState(
        null,
        "",
        addressWith({ p: null, cart: null, orders: null })
      )
    }
  }

  const openDialog = (product: ShopPageProduct) => {
    setLastOpened(product)
    show("p", product.id)
  }

  /* ── this customer's orders ──────────────────────────────────────────── */

  const [orders, setOrders] = useState<ShopOrder[]>([])
  const [placed, setPlaced] = useState<PlacedOrder | null>(null)
  const initData = telegram?.initData
  const { token, hasOrders } = cart
  const mayHaveOrders =
    Boolean(token) && (Boolean(hasOrders) || Boolean(initData))

  const loadOrders = useCallback(() => {
    if (!mayHaveOrders) return

    cartApi
      .orders(page.slug, { token, initData })
      .then(setOrders)
      .catch(() => {
        // They stay as last seen; the next look asks again.
      })
  }, [initData, mayHaveOrders, page.slug, token])

  useEffect(() => {
    loadOrders()

    const onVisible = () => {
      if (document.visibilityState === "visible") loadOrders()
    }
    document.addEventListener("visibilitychange", onVisible)

    return () => document.removeEventListener("visibilitychange", onVisible)
  }, [isOrdersOpen, loadOrders])

  const [openedAt] = useState(() => Date.now())
  const current = orders.find(
    (order) =>
      (order.status === "new" || order.status === "sent") &&
      order.createdAt > openedAt - ORDER_NEWS_MS
  )

  /* ── the cart ────────────────────────────────────────────────────────── */

  const add = (product: ShopPageProduct, option?: string) => {
    cart.setQuantity(product, option, cart.quantityOf(product.id, option) + 1)
    attempt(() => telegram?.HapticFeedback.impactOccurred("light"))
    void loadCartPanel()
  }

  const hasCart = page.ordersHere && cart.count > 0
  const { fee, freeFrom, note } = page.delivery
  const missingForFree = freeFrom !== null ? freeFrom - cart.subtotal : 0
  const deliveryNow =
    fee === 0 || (freeFrom !== null && missingForFree <= 0) ? 0 : fee

  useEffect(() => {
    // Back to a cart from last time: its sheet should open at once.
    if (hasCart) void loadCartPanel()
  }, [hasCart])

  /* ── inside Telegram ─────────────────────────────────────────────────── */

  useMainButton(
    isAnyOpen ? null : telegram,
    hasCart
      ? {
          text: `${words.cart} · ${price(cart.subtotal)}`,
          run: () => show("cart"),
        }
      : null,
    buttonColors
  )
  useBackButton(telegram, isAnyOpen ? closePanel : null)

  useEffect(() => {
    if (!telegram) return

    const { bg_color: ground } = telegram.themeParams
    attempt(() =>
      telegram.setHeaderColor(
        isNight && colors.isDark ? "#232030" : colors.accent
      )
    )
    attempt(() => ground && telegram.setBackgroundColor(ground))
    attempt(() => ground && telegram.setBottomBarColor(ground))
  }, [colors, isNight, telegram])

  useEffect(() => {
    if (!telegram) return

    attempt(() =>
      hasCart
        ? telegram.enableClosingConfirmation()
        : telegram.disableClosingConfirmation()
    )
  }, [hasCart, telegram])

  useEffect(() => {
    if (!telegram) return

    // A sheet scrolls; pulling it down must not put the whole shop away.
    attempt(() =>
      isAnyOpen
        ? telegram.disableVerticalSwipes()
        : telegram.enableVerticalSwipes()
    )
  }, [isAnyOpen, telegram])

  const chatHref = (product?: ShopPageProduct, option?: string) => {
    const link = new URL(widgetOrigin)
    link.searchParams.set("organizationId", page.organizationId)
    link.searchParams.set("lang", language)
    if (cart.hasOrders) link.searchParams.set("from", "shop")

    if (product && page.takesOrders) {
      link.searchParams.set("product", product.id)
      if (option) link.searchParams.set("option", option)
    }

    return link.toString()
  }

  const goToChat = () => {
    if (cart.hasOrders) introduceToChat(page.organizationId, cart.token)
  }

  /** In Telegram a question goes to the bot, the chat they came from. */
  const askElsewhere =
    preview?.ask ??
    (telegram && page.telegramBot
      ? (text: string) =>
          attempt(() =>
            telegram.openTelegramLink(
              `https://t.me/${page.telegramBot}?text=${encodeURIComponent(text)}`
            )
          )
      : null)

  // Mostly without photos, a wall of empty frames says less than a price list.
  const isBoard =
    first.products.filter((product) => product.imageUrl).length * 2 <
    first.products.length
  const hasSearch =
    first.cursor !== null || first.products.length >= SEARCH_FROM
  const leadId =
    isBoard || activeSearch
      ? null
      : first.products.find((product) => product.imageUrl && product.available)
          ?.id
  const longest = Math.max(
    ...page.name.split(/\s+/).map((word) => word.length),
    // Two lines at most for a name of ordinary length.
    Math.min(page.name.length, 14)
  )
  const theme = telegram?.themeParams

  return (
    <div
      className="shop-page"
      data-scheme={telegram ? telegram.colorScheme : undefined}
      data-telegram={telegram ? "" : undefined}
      lang={language}
      style={
        {
          ...accentStyle(colors),
          ...(theme?.bg_color ? { "--tg-ground": theme.bg_color } : {}),
          ...(theme?.text_color ? { "--tg-ink": theme.text_color } : {}),
          ...(theme?.secondary_bg_color
            ? { "--tg-well": theme.secondary_bg_color }
            : {}),
        } as CSSProperties
      }
      translate="no"
    >
      <header className="shop-sign">
        <div>
          <nav aria-label={copy.language} className="shop-languages">
            {(Object.keys(SHOP_LANGUAGES) as ShopLanguage[]).map((item) => (
              <a
                aria-current={item === language ? "true" : undefined}
                href={`${path}?lang=${item}`}
                hrefLang={item}
                key={item}
                lang={item}
                onClick={(event) => {
                  if (event.metaKey || event.ctrlKey) return
                  event.preventDefault()
                  window.history.replaceState(
                    null,
                    "",
                    addressWith({ lang: item })
                  )
                }}
              >
                {SHOP_LANGUAGES[item]}
              </a>
            ))}
          </nav>
          <div className="shop-name">
            {page.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img alt="" src={page.logoUrl} />
            ) : null}
            <h1 style={{ "--letters": longest } as CSSProperties}>
              {page.name}
            </h1>
          </div>
          <div className="shop-facts">
            {page.ordersHere || page.takesOrders ? (
              <p>
                {[
                  preview
                    ? PREVIEW_COPY[language].delivery
                    : fee === 0
                      ? words.deliveryFree
                      : `${words.delivery(price(fee))}${freeFrom !== null ? `, ${words.deliveryFreeFrom(price(freeFrom))}` : ""}`,
                  note,
                ]
                  .filter(Boolean)
                  .map((text) => text!.replace(/\.$/, ""))
                  .join(". ")}
                .
              </p>
            ) : null}
            <div>
              <a
                className="shop-sign-link"
                href={chatHref()}
                onClick={(event) => {
                  if (askElsewhere) {
                    event.preventDefault()
                    askElsewhere("")
                  } else {
                    goToChat()
                  }
                }}
              >
                {words.ask}
              </a>
              {page.telegramBot && !telegram ? (
                <a
                  className="shop-sign-link"
                  href={`https://t.me/${page.telegramBot}`}
                >
                  Telegram
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      <main id="main">
        {orders.length > 0 ? (
          <button
            className="shop-order-news"
            onClick={() => show("orders")}
            type="button"
          >
            <span>
              {current ? words.orderNumber(current.number) : words.yourOrders}
            </span>
            {current ? <b>{words.status[current.status]}</b> : null}
            <ChevronRightIcon aria-hidden size={18} />
          </button>
        ) : null}

        {hasSearch ? (
          <div className="shop-search">
            <label>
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
          </div>
        ) : null}

        {products.length > 0 ? (
          <ul
            aria-busy={state === "loading"}
            aria-label={copy.products}
            className={isBoard ? "shop-board" : "shop-shelf"}
          >
            {products.map((product, index) => (
              <ProductCard
                canOrder={page.ordersHere && cart.isReady}
                cart={cart}
                isBoard={isBoard}
                isFirst={index < 3}
                isLead={product.id === leadId}
                key={product.id}
                language={language}
                onAdd={(option) => add(product, option)}
                onOpen={() => openDialog(product)}
                onSetQuantity={(quantity) =>
                  cart.setQuantity(product, undefined, quantity)
                }
                product={product}
              />
            ))}
          </ul>
        ) : state === "failed" ? null : (
          <div className="shop-empty" role="status">
            <h2>{activeSearch ? copy.nothingFound : copy.empty}</h2>
            <p>{activeSearch ? copy.tryAnother : copy.emptyHint}</p>
          </div>
        )}

        {state === "failed" ? (
          <div className="shop-more" role="alert">
            <p>{copy.failed}</p>
            <button
              className="shop-button"
              onClick={() =>
                void load(search, search === shownSearch ? list.cursor : null)
              }
              type="button"
            >
              {copy.retry}
            </button>
          </div>
        ) : list.cursor ? (
          <div className="shop-more">
            <button
              className="shop-button"
              disabled={state === "loading"}
              onClick={() => void load(shownSearch, list.cursor)}
              type="button"
            >
              {state === "loading" ? copy.loading : copy.showMore}
            </button>
          </div>
        ) : null}
      </main>

      <footer className="shop-footer">
        {preview ? (
          PREVIEW_COPY[language].sign
        ) : (
          <a
            href={`https://www.osonflow.uz/see-your-shop?from=${page.slug}&lang=${language}`}
          >
            {copy.madeWith}
          </a>
        )}
      </footer>

      {hasCart ? (
        <div className="shop-bar shop-in-page-main">
          <p role="status">
            {preview
              ? PREVIEW_COPY[language].delivery
              : deliveryNow === 0
                ? words.deliveryFree
                : missingForFree > 0
                  ? words.moreForFree(price(missingForFree))
                  : words.delivery(price(deliveryNow))}
          </p>
          <button
            aria-label={`${words.openCart}. ${words.count(cart.count)}, ${price(cart.subtotal)}`}
            className="shop-button"
            data-main=""
            onClick={() => show("cart")}
            type="button"
          >
            <span>{words.cart}</span>
            <span>{words.count(cart.count)}</span>
            <span>{price(cart.subtotal)}</span>
          </button>
        </div>
      ) : null}

      {openProduct && cart.isReady ? (
        <ProductPanel
          buttonColors={buttonColors}
          cart={cart}
          chatHref={chatHref}
          key={openProduct.id}
          language={language}
          onAsk={askElsewhere}
          onChat={goToChat}
          onClose={closePanel}
          page={page}
          preview={preview}
          product={openProduct}
          telegram={telegram}
        />
      ) : null}
      {isCartOpen ? (
        <CartPanel
          buttonColors={buttonColors}
          cart={cart}
          language={language}
          onClose={closePanel}
          onOpenProduct={openDialog}
          onPlaced={(order) => {
            setPlaced(order)
            show("orders")
          }}
          page={page}
          preview={preview}
          telegram={telegram}
        />
      ) : null}
      {isOrdersOpen ? (
        <OrdersPanel
          buttonColors={buttonColors}
          language={language}
          onClose={closePanel}
          onForget={
            // In Telegram they are whoever Telegram says.
            telegram
              ? null
              : () => {
                  cartApi.forget(page.slug, token).catch(() => undefined)
                  cart.forget()
                  setOrders([])
                  closePanel()
                }
          }
          onReview={async (number) => {
            const link = await cartApi.reviewLink(
              page.slug,
              { token, initData },
              number
            )

            if (!link) {
              throw new Error("Not theirs to rate")
            }

            window.location.assign(`/review/${link.token}?lang=${language}`)
          }}
          orders={orders}
          placed={placed}
          telegram={telegram}
        />
      ) : null}
    </div>
  )
}
