"use client"

import { useState } from "react"
import { PlusIcon, XIcon } from "lucide-react"

import {
  formatShopPrice,
  SHOP_CART_COPY,
  SHOP_COPY,
  SHOP_MONTHLY_COPY,
  smallestMonthly,
  type ShopLanguage,
} from "@workspace/ui/lib/shop-window"

import type { ShopPageProduct } from "./data"
import { Photo } from "./photo"
import { PriceTag } from "./price-tag"
import { Rating } from "./rating"
import { Stepper } from "./stepper"
import { MAX_OF_ONE, type ShopCart } from "./use-shop-cart"

/** More sizes than this are chosen on the product itself. */
const CHIPS_SHOWN = 8

const SizeChips = ({
  product,
  language,
  cart,
  onAdd,
  onOpen,
  onCancel,
}: {
  product: ShopPageProduct
  language: ShopLanguage
  cart: ShopCart
  onAdd: (option?: string) => void
  onOpen: () => void
  /** Set when they lie over the photo and have to go away again. */
  onCancel?: () => void
}) => {
  const copy = SHOP_COPY[language]
  const words = SHOP_CART_COPY[language]
  const rest = product.options.length - CHIPS_SHOWN

  return (
    <div
      aria-label={words.chooseOf(product.name)}
      className="shop-chips"
      role="group"
    >
      {product.options.slice(0, CHIPS_SHOWN).map((option) => {
        const quantity = cart.quantityOf(product.id, option.name)

        return (
          <button
            aria-label={
              option.available
                ? `${words.addOne(`${product.name}, ${option.name}`)}${quantity ? `. ${words.inCart(quantity)}` : ""}`
                : `${option.name}, ${copy.soldOut}`
            }
            className="shop-chip"
            data-on={quantity ? "" : undefined}
            disabled={
              !option.available || quantity >= (option.left ?? MAX_OF_ONE)
            }
            data-out={option.available ? undefined : ""}
            key={option.name}
            onClick={() => onAdd(option.name)}
            type="button"
          >
            {option.name}
            {quantity > 1 ? <b>{`×${quantity}`}</b> : null}
          </button>
        )
      })}
      {rest > 0 ? (
        <button className="shop-chip" onClick={onOpen} type="button">
          {`+${rest}`}
        </button>
      ) : null}
      {onCancel ? (
        <button
          aria-label={copy.close}
          className="shop-chip"
          onClick={onCancel}
          type="button"
        >
          <XIcon size={18} />
        </button>
      ) : null}
    </div>
  )
}

/**
 * One product on the shelf. With photos it is a picture with a plus on it; in a
 * shop without any it is a line of a price board, its sizes already out.
 */
export const ProductCard = ({
  product,
  language,
  cart,
  canOrder,
  isBoard,
  isFirst,
  isLead,
  onAdd,
  onSetQuantity,
  onOpen,
}: {
  product: ShopPageProduct
  language: ShopLanguage
  cart: ShopCart
  canOrder: boolean
  isBoard: boolean
  /** Near the top, so its photo is wanted at once. */
  isFirst: boolean
  /** The newest thing in the shop, shown larger than the rest. */
  isLead: boolean
  onAdd: (option?: string) => void
  onSetQuantity: (quantity: number) => void
  onOpen: () => void
}) => {
  const copy = SHOP_COPY[language]
  const words = SHOP_CART_COPY[language]
  const [isChoosing, setIsChoosing] = useState(false)
  const hasSizes = product.options.length > 0
  const quantity = hasSizes ? 0 : cart.quantityOf(product.id)
  const canBuy = canOrder && product.available
  const monthly = smallestMonthly(product.monthly)

  const buy = !canBuy ? null : quantity > 0 ? (
    <Stepper
      language={language}
      max={product.left ?? MAX_OF_ONE}
      name={product.name}
      onChange={onSetQuantity}
      quantity={quantity}
    />
  ) : hasSizes && (isBoard || isChoosing) ? null : (
    <button
      aria-label={
        hasSizes ? words.chooseOf(product.name) : words.addOne(product.name)
      }
      className="shop-plus"
      onClick={() => (hasSizes ? setIsChoosing(true) : onAdd())}
      type="button"
    >
      <PlusIcon size={20} />
    </button>
  )

  const chips =
    canBuy && hasSizes && (isBoard || isChoosing) ? (
      <SizeChips
        cart={cart}
        language={language}
        onAdd={(option) => {
          onAdd(option)
          setIsChoosing(false)
        }}
        onCancel={isBoard ? undefined : () => setIsChoosing(false)}
        onOpen={onOpen}
        product={product}
      />
    ) : null

  return (
    <li
      data-lead={isLead ? "" : undefined}
      data-muted={product.available ? undefined : ""}
      data-plain={product.imageUrl ? undefined : ""}
    >
      {isBoard ? (
        product.imageUrl ? (
          <Photo sizes="4rem" url={product.imageUrl} />
        ) : null
      ) : (
        <div className="shop-card-photo">
          <Photo
            isFirst={isFirst}
            // A phone with three dots to a point asks for a third fewer: nobody
            // sees the difference, and most phones here are such.
            sizes={
              isLead
                ? "(min-width: 62rem) 36rem, (min-width: 40rem) 66vw, (min-resolution: 2.5dppx) 70vw, 100vw"
                : "(min-width: 62rem) 18rem, (min-width: 40rem) 33vw, (min-resolution: 2.5dppx) 32vw, 48vw"
            }
            url={product.imageUrl}
          >
            <span className="shop-photo-name">{product.name}</span>
          </Photo>
          {chips}
          {buy}
        </div>
      )}
      <div className="shop-card-text">
        <button
          className="shop-card-name"
          id={`product-${product.id}`}
          onClick={onOpen}
          type="button"
        >
          {product.name}
        </button>
        <p className="shop-card-price">
          <PriceTag language={language} product={product} />
          {!product.available || product.left ? (
            <span>
              {product.available ? copy.left(product.left!) : copy.soldOut}
            </span>
          ) : null}
        </p>
        <Rating language={language} rating={product.rating} />
        {monthly && product.available ? (
          <p className="shop-card-monthly">
            {SHOP_MONTHLY_COPY[language].from(
              formatShopPrice(monthly.perMonth, language),
              monthly.months
            )}
          </p>
        ) : null}
      </div>
      {isBoard ? (
        <>
          {buy}
          {chips}
        </>
      ) : null}
    </li>
  )
}
