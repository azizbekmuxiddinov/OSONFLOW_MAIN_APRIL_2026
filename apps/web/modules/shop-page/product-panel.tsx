"use client"

import { useRef, useState } from "react"
import { MessageCircleIcon, Share2Icon } from "lucide-react"

import {
  formatShopPrice,
  SHOP_CART_COPY,
  SHOP_COPY,
  SHOP_MONTHLY_COPY,
  shopPrice,
  type ShopLanguage,
} from "@workspace/ui/lib/shop-window"

import type { ShopPage, ShopPageProduct } from "./data"
import { Panel } from "./panel"
import { Photo } from "./photo"
import type { ShopPreview } from "./preview"
import { PriceTag } from "./price-tag"
import { ProductReviews } from "./product-reviews"
import { Rating } from "./rating"
import { Stepper } from "./stepper"
import { attempt, useMainButton, type TelegramApp } from "./telegram"
import { MAX_OF_ONE, type ShopCart } from "./use-shop-cart"

/** One product: its photo, its sizes and a way into the cart. */
export const ProductPanel = ({
  product,
  page,
  language,
  cart,
  telegram,
  buttonColors,
  chatHref,
  preview,
  onAsk,
  onChat,
  onClose,
}: {
  product: ShopPageProduct
  page: ShopPage
  language: ShopLanguage
  cart: ShopCart
  telegram: TelegramApp | null
  buttonColors: { color: string; text: string }
  chatHref: (product: ShopPageProduct, option?: string) => string
  /** Set inside Telegram, where questions go to the bot's own chat. */
  onAsk: ((text: string) => void) | null
  preview?: ShopPreview
  /** They follow the link to the chat. */
  onChat: () => void
  onClose: () => void
}) => {
  const copy = SHOP_COPY[language]
  const words = SHOP_CART_COPY[language]
  const optionsRef = useRef<HTMLFieldSetElement>(null)
  const onSale = product.options.filter((option) => option.available)
  const [picked, setPicked] = useState<string | null>(null)
  const [askedToPick, setAskedToPick] = useState(false)
  const [isCopied, setIsCopied] = useState(false)
  const chosen =
    onSale.find((option) => option.name === picked) ??
    (onSale.length === 1 ? onSale[0] : undefined)
  const left = chosen ? chosen.left : product.left
  const inCart = cart.quantityOf(product.id, chosen?.name)
  const price = formatShopPrice(shopPrice(product, language).price, language)
  const monthlyWords = SHOP_MONTHLY_COPY[language]

  /** False, pointing at the sizes, until one is chosen. */
  const hasChoice = () => {
    if (product.options.length === 0 || chosen) {
      return true
    }

    setAskedToPick(true)
    attempt(() => telegram?.HapticFeedback.notificationOccurred("warning"))
    optionsRef.current
      ?.querySelector<HTMLInputElement>("input:not(:disabled)")
      ?.focus()

    return false
  }

  const add = () => {
    if (hasChoice()) {
      cart.setQuantity(product, chosen?.name, inCart + 1)
      attempt(() => telegram?.HapticFeedback.impactOccurred("light"))
      onClose()
    }
  }

  const canBuy = page.ordersHere && product.available

  useMainButton(
    telegram,
    canBuy
      ? inCart > 0
        ? { text: words.done, run: onClose }
        : { text: `${words.addToCart} · ${price}`, run: add }
      : null,
    buttonColors
  )

  const share = async () => {
    const url = `${window.location.origin}/shop/${page.slug}?p=${product.id}`

    if (telegram) {
      attempt(() =>
        telegram.openTelegramLink(
          `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(product.name)}`
        )
      )
      return
    }

    try {
      if (navigator.share) {
        await navigator.share({ title: product.name, url })
      } else {
        await navigator.clipboard.writeText(url)
        setIsCopied(true)
        window.setTimeout(() => setIsCopied(false), 2000)
      }
    } catch {
      // Closed without choosing where to send it.
    }
  }

  return (
    <Panel
      className={product.imageUrl ? "shop-product" : "shop-product-plain"}
      closeLabel={copy.close}
      label={product.name}
      onClose={onClose}
    >
      {product.imageUrl ? (
        <div
          className="shop-product-photo"
          data-muted={product.available ? undefined : ""}
        >
          <Photo
            isFirst
            sizes="(min-width: 48rem) 34rem, (min-resolution: 2.5dppx) 70vw, 100vw"
            url={product.imageUrl}
          />
        </div>
      ) : null}
      <div className="shop-sheet-body">
        <h2>{product.name}</h2>
        <p className="shop-product-price">
          <PriceTag language={language} product={product} />
        </p>
        <Rating language={language} rating={product.rating} />
        {!product.available || left ? (
          <p className="shop-note">
            {product.available ? copy.left(left!) : copy.soldOut}
          </p>
        ) : null}

        {product.options.length > 0 ? (
          <fieldset ref={optionsRef}>
            <legend
              data-alert={askedToPick && !chosen ? "" : undefined}
              role={askedToPick && !chosen ? "alert" : undefined}
            >
              {askedToPick && !chosen ? copy.chooseFirst : copy.choose}
            </legend>
            <div className="shop-chips">
              {product.options.map((option) => (
                <label key={option.name}>
                  <input
                    checked={option === chosen}
                    disabled={!option.available}
                    name="option"
                    onChange={() => {
                      setPicked(option.name)
                      attempt(() => telegram?.HapticFeedback.selectionChanged())
                    }}
                    type="radio"
                  />
                  <span className="shop-chip">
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
          <p className="shop-product-text">{product.description}</p>
        ) : null}

        {product.monthly.length > 0 ? (
          <section className="shop-monthly">
            <h3>{monthlyWords.title}</h3>
            <dl>
              {product.monthly.map((item) => (
                <div key={item.months}>
                  <dt>{monthlyWords.line(item.months)}</dt>
                  <dd>
                    {monthlyWords.each(
                      formatShopPrice(item.perMonth, language)
                    )}
                  </dd>
                </div>
              ))}
            </dl>
            {page.monthly?.note ? <p>{page.monthly.note}</p> : null}
            <p>{monthlyWords.honest}</p>
          </section>
        ) : null}

        <ProductReviews
          language={language}
          product={product}
          slug={page.slug}
        />

        <div className="shop-quiet-links">
          <a
            href={chatHref(product, chosen?.name)}
            onClick={(event) => {
              if (onAsk) {
                event.preventDefault()
                onAsk(words.askMessage(product.name))
              } else {
                onChat()
              }
            }}
          >
            <MessageCircleIcon aria-hidden size={17} />
            {words.ask}
          </a>
          {preview ? null : (
            <button onClick={() => void share()} type="button">
              <Share2Icon aria-hidden size={17} />
              <span aria-live="polite">
                {isCopied ? words.linkCopied : words.share}
              </span>
            </button>
          )}
        </div>
      </div>

      <div className="shop-sheet-foot">
        {!product.available ? (
          <button className="shop-button" data-main="" disabled type="button">
            {copy.soldOut}
          </button>
        ) : page.ordersHere ? (
          <div className="shop-product-buy">
            {inCart > 0 ? (
              <Stepper
                language={language}
                max={left ?? MAX_OF_ONE}
                name={product.name}
                onChange={(quantity) =>
                  cart.setQuantity(product, chosen?.name, quantity)
                }
                quantity={inCart}
              />
            ) : null}
            <button
              className="shop-button shop-in-page-main"
              data-main=""
              onClick={inCart > 0 ? onClose : add}
              type="button"
            >
              {inCart > 0 ? words.done : words.addToCart}
            </button>
          </div>
        ) : page.takesOrders ? (
          <>
            <a
              className="shop-button"
              data-main=""
              href={chatHref(product, chosen?.name)}
              onClick={(event) => {
                if (!hasChoice()) {
                  event.preventDefault()
                } else if (onAsk) {
                  event.preventDefault()
                  onAsk(copy.orderMessage(product.name, chosen?.name))
                } else {
                  onChat()
                }
              }}
            >
              {copy.orderInChat}
            </a>
            {page.telegramBot && !telegram ? (
              <a
                className="shop-button"
                href={`https://t.me/${page.telegramBot}?text=${encodeURIComponent(copy.orderMessage(product.name, chosen?.name))}`}
                onClick={(event) => {
                  if (!hasChoice()) event.preventDefault()
                }}
              >
                {copy.orderInTelegram}
              </a>
            ) : null}
            <p className="shop-note">{copy.cash}</p>
          </>
        ) : null}
      </div>
    </Panel>
  )
}
