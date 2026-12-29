"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { PlusIcon } from "lucide-react"

import { readDetails, readPhone } from "@workspace/backend/lib/shopCheckout"
import {
  formatShopPrice,
  SHOP_CART_COPY,
  SHOP_COPY,
  SHOP_MONTHLY_COPY,
  type ShopLanguage,
} from "@workspace/ui/lib/shop-window"

import { cartApi, type CartReview, type PlacedOrder } from "./cart-api"
import type { ShopPage, ShopPageProduct } from "./data"
import { Panel } from "./panel"
import { Photo } from "./photo"
import { PREVIEW_COPY, type ShopPreview } from "./preview"
import { Stepper } from "./stepper"
import { attempt, useMainButton, type TelegramApp } from "./telegram"
import {
  makeSecret,
  MAX_OF_ONE,
  type CartItem,
  type ShopCart,
} from "./use-shop-cart"

const PRICE_DELAY_MS = 250

type Field = "name" | "phone" | "address"
type PromoIssue = NonNullable<CartReview["promoIssue"]>

/** "+998 90 123 45 67", as numbers are written here. */
const prettyPhone = (value: string) => {
  const phone = readPhone(value)
  const parts = phone?.match(/^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/)

  return parts ? `+998 ${parts.slice(1).join(" ")}` : (phone ?? value)
}

const lineKey = (item: { id: string; option?: string | null }) =>
  `${item.id}:${item.option ?? ""}`

/** The cart and the checkout in one sheet: what, how much, where to. */
export const CartPanel = ({
  page,
  preview,
  language,
  cart,
  telegram,
  buttonColors,
  onOpenProduct,
  onPlaced,
  onClose,
}: {
  page: ShopPage
  preview?: ShopPreview
  language: ShopLanguage
  cart: ShopCart
  telegram: TelegramApp | null
  buttonColors: { color: string; text: string }
  onOpenProduct: (product: ShopPageProduct) => void
  onPlaced: (placed: PlacedOrder) => void
  onClose: () => void
}) => {
  const copy = SHOP_COPY[language]
  const words = SHOP_CART_COPY[language]
  const price = (value: number) => formatShopPrice(value, language)
  const { items, promoCode, details, token } = cart
  const formRef = useRef<HTMLFormElement>(null)
  const isPreview = preview !== undefined
  const checkout = useRef<{ content: string; key: string } | null>(null)
  const [priced, setPriced] = useState<{
    of: string
    review: CartReview
  } | null>(null)
  const [couldNotPrice, setCouldNotPrice] = useState<string | null>(null)
  const [isPromoOpen, setIsPromoOpen] = useState(Boolean(promoCode))
  const [typedPromo, setTypedPromo] = useState(promoCode ?? "")
  const [promoIssue, setPromoIssue] = useState<PromoIssue | null>(null)
  const [missing, setMissing] = useState<Field | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [isOrdering, setIsOrdering] = useState(false)
  // The second tap of a quick double comes before React has drawn anything.
  const isSending = useRef(false)
  const [useBonus, setUseBonus] = useState(false)
  const [months, setMonths] = useState<number | null>(null)
  const initData = telegram?.initData

  const lines = useMemo(
    () =>
      items.map(({ id, option, quantity }) => ({
        id,
        ...(option ? { option } : {}),
        quantity,
      })),
    [items]
  )
  // Cashback is asked about only where Telegram says who this is.
  const phone = initData ? (readPhone(details.phone) ?? undefined) : undefined
  const content = JSON.stringify({ lines, promoCode, phone, useBonus })
  const isFresh = priced?.of === content
  const review = isFresh ? priced.review : null

  const { refresh, setPromoCode } = cart
  /** Takes in what the server says, and drops a code that does not work. */
  const accept = useCallback(
    (next: CartReview, of: string) => {
      setPriced({ of, review: next })
      refresh(next.lines.flatMap((line) => (line.item ? [line.item] : [])))

      if (next.promoIssue) {
        setPromoIssue(next.promoIssue)
        setPromoCode(undefined)
      }
    },
    [refresh, setPromoCode]
  )

  useEffect(() => {
    if (isFresh || lines.length === 0 || isPreview) {
      return
    }

    let isCurrent = true
    const timeout = window.setTimeout(() => {
      cartApi
        .review(page.slug, {
          token,
          initData,
          lines,
          promoCode,
          phone,
          useBonus,
        })
        .then((result) => {
          if (!isCurrent) return

          if (result.status === "ok") {
            setCouldNotPrice(null)
            accept(result.review, content)
          } else {
            setCouldNotPrice(content)
            setMessage(result.status === "closed" ? words.closed : words.busy)
          }
        })
        .catch(() => {
          // The order itself is priced again, so this alone stops nothing.
          if (isCurrent) setCouldNotPrice(content)
        })
    }, PRICE_DELAY_MS)

    return () => {
      isCurrent = false
      window.clearTimeout(timeout)
    }
  }, [
    accept,
    content,
    initData,
    isFresh,
    isPreview,
    lines,
    page.slug,
    phone,
    promoCode,
    token,
    useBonus,
    words.busy,
    words.closed,
  ])

  const { fee, freeFrom } = page.delivery
  const guessedDelivery =
    freeFrom !== null && cart.subtotal >= freeFrom ? 0 : fee
  const quote = review?.quote
  const subtotal = quote?.subtotal ?? cart.subtotal
  const delivery = quote?.deliveryFee ?? guessedDelivery
  const discount = quote?.discount ?? 0
  const total = quote?.total ?? cart.subtotal + guessedDelivery
  // A discount is only known once the shop has answered.
  const isPricing =
    !isFresh && couldNotPrice !== content && (Boolean(promoCode) || useBonus)
  const bonusUsed = quote?.bonusUsed ?? 0
  const monthlyWords = SHOP_MONTHLY_COPY[language]
  const monthly = priced?.review.monthly ?? []
  const asked = monthly.find((item) => item.months === months)
  const canUseBonus = priced?.review.bonus?.canUse ?? 0
  const problems = new Map(
    review?.lines.flatMap((line) =>
      line.problem ? [[lineKey(line), line] as const] : []
    )
  )

  const promoText = promoIssue
    ? promoIssue.kind === "min"
      ? words.promoMin(price(promoIssue.from))
      : {
          unknown: words.promoUnknown,
          ended: words.promoEnded,
          used: words.promoUsed,
          used_up: words.promoUsedUp,
        }[promoIssue.kind]
    : null

  const say = (text: string) => {
    setMessage(text)
    attempt(() => telegram?.HapticFeedback.notificationOccurred("warning"))
  }

  const showField = (field: Field) => {
    setMissing(field)
    say(words.missing[field])
    formRef.current
      ?.querySelector<HTMLInputElement>(`[name="${field}"]`)
      ?.focus()
  }

  const applyPromo = () => {
    const code = typedPromo.trim()
    setPromoIssue(null)

    if (code) {
      setPriced(null)
      setPromoCode(code)
    }
  }

  const placeOrder = async () => {
    if (isSending.current || isPricing || lines.length === 0) {
      return
    }

    if (preview) {
      say(PREVIEW_COPY[language].ordered)
      return
    }

    if (problems.size > 0) {
      say(words.changedGone)
      formRef.current
        ?.querySelector("[data-problem]")
        ?.scrollIntoView({ block: "center" })
      return
    }

    const read = readDetails(details)

    if ("missing" in read) {
      showField(read.missing)
      return
    }

    // The same cart and address keep their key, so trying again after a lost
    // answer cannot order twice.
    const whole = JSON.stringify([content, read.details])

    if (checkout.current?.content !== whole) {
      checkout.current = { content: whole, key: makeSecret() }
    }

    isSending.current = true
    setIsOrdering(true)
    setMessage(null)

    try {
      // Without it the bot could not write when the order is on its way.
      if (telegram && !telegram.initDataUnsafe.user?.allows_write_to_pm) {
        await new Promise<void>((resolve) => {
          const timeout = window.setTimeout(resolve, 30_000)
          try {
            telegram.requestWriteAccess(() => {
              window.clearTimeout(timeout)
              resolve()
            })
          } catch {
            window.clearTimeout(timeout)
            resolve()
          }
        })
      }

      const result = await cartApi.place(page.slug, {
        token,
        initData,
        lines,
        promoCode,
        useBonus,
        ...(asked ? { monthlyMonths: asked.months } : {}),
        key: checkout.current.key,
        agreedTotal: total,
        language,
        from: cart.cameFrom(),
        website:
          formRef.current?.querySelector<HTMLInputElement>('[name="website"]')
            ?.value ?? "",
        ...read.details,
      })

      if (result.status === "placed" || result.status === "duplicate") {
        attempt(() => telegram?.HapticFeedback.notificationOccurred("success"))
        cart.finish()
        onPlaced({
          number: result.number,
          isRepeat: result.status === "duplicate",
          bonusToEarn: result.bonusToEarn ?? 0,
        })
        return
      }

      if (result.status === "changed") {
        const next = result.review
        accept(next, content)
        say(
          next.lines.some((line) => line.problem) || !next.quote
            ? words.changedGone
            : words.changed(price(next.quote.total))
        )
      } else if (result.status === "missing") {
        showField(result.field)
      } else {
        say(
          result.status === "expired"
            ? words.expired
            : result.status === "closed"
              ? words.closed
              : words.busy
        )
      }
    } catch {
      say(words.offline)
    } finally {
      isSending.current = false
      setIsOrdering(false)
    }
  }

  useMainButton(
    telegram,
    items.length > 0
      ? {
          text: isOrdering ? words.ordering : words.orderFor(price(total)),
          isBusy: isOrdering || isPricing,
          run: () => void placeOrder(),
        }
      : { text: words.toProducts, run: onClose },
    buttonColors
  )

  const setQuantity = (item: CartItem, quantity: number) => {
    setMessage(null)
    cart.setQuantity(item, item.option, quantity)
    attempt(() => telegram?.HapticFeedback.selectionChanged())
  }

  const field = (name: Field, value: string) => ({
    name,
    value,
    "aria-invalid": missing === name || undefined,
    "aria-describedby": missing === name ? "shop-cart-message" : undefined,
    onChange: (
      event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
    ) => {
      cart.setDetails({ [name]: event.target.value })
      if (missing === name) {
        setMissing(null)
        setMessage(null)
      }
    },
  })

  const canAskPhone = telegram?.isVersionAtLeast("6.9") && !details.phone
  const suggestions = (priced?.review.suggestions ?? []).filter(
    (product) => !items.some((item) => item.id === product.id)
  )
  const missingForFree = freeFrom !== null ? freeFrom - subtotal : 0

  return (
    <Panel
      className="shop-cart"
      closeLabel={copy.close}
      label={words.cart}
      onClose={onClose}
    >
      {items.length === 0 ? (
        <div className="shop-sheet-body shop-cart-empty">
          <h2>{words.emptyCart}</h2>
          <p>{words.emptyCartHint}</p>
          <button
            className="shop-button shop-in-page-main"
            data-main=""
            onClick={onClose}
            type="button"
          >
            {words.toProducts}
          </button>
        </div>
      ) : (
        <form
          className="shop-cart-form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            void placeOrder()
          }}
          ref={formRef}
        >
          <h2 className="shop-sheet-head">{words.cart}</h2>
          <div className="shop-sheet-body">
            <ul className="shop-lines">
              {items.map((item) => {
                const problem = problems.get(lineKey(item))

                return (
                  <li
                    data-problem={problem ? "" : undefined}
                    key={lineKey(item)}
                  >
                    {item.imageUrl ? (
                      <Photo sizes="4.5rem" url={item.imageUrl} />
                    ) : null}
                    <div className="shop-line-text">
                      <p className="shop-line-name">
                        {item.name}
                        {item.option ? (
                          <span>{`\u00a0· ${item.option}`}</span>
                        ) : null}
                      </p>
                      <p className="shop-line-price">
                        {price(item.price * item.quantity)}
                      </p>
                      {problem ? (
                        <p className="shop-alert">
                          {problem.problem === "few"
                            ? words.onlyLeft(problem.left ?? 0)
                            : problem.problem === "gone"
                              ? words.gone
                              : problem.problem === "option"
                                ? words.choiceGone
                                : copy.soldOut}
                        </p>
                      ) : null}
                    </div>
                    {problem ? (
                      <button
                        className="shop-button shop-small"
                        onClick={() => setQuantity(item, problem.left ?? 0)}
                        type="button"
                      >
                        {problem.left
                          ? words.takeLeft(problem.left)
                          : words.remove}
                      </button>
                    ) : (
                      <Stepper
                        language={language}
                        max={MAX_OF_ONE}
                        name={
                          item.option
                            ? `${item.name}, ${item.option}`
                            : item.name
                        }
                        onChange={(quantity) => setQuantity(item, quantity)}
                        quantity={item.quantity}
                      />
                    )}
                  </li>
                )
              })}
            </ul>

            {suggestions.length > 0 ? (
              <section className="shop-goes">
                <h3>{words.goesWith}</h3>
                <ul>
                  {suggestions.map((product) => (
                    <li key={product.id}>
                      {product.imageUrl ? (
                        <Photo sizes="3.5rem" url={product.imageUrl} />
                      ) : null}
                      <span>
                        {product.name}
                        <b>{price(product.price)}</b>
                      </span>
                      <button
                        aria-label={
                          product.options.length
                            ? words.chooseOf(product.name)
                            : words.addOne(product.name)
                        }
                        className="shop-plus"
                        onClick={() => {
                          if (product.options.length) onOpenProduct(product)
                          else cart.setQuantity(product, undefined, 1)
                        }}
                        type="button"
                      >
                        <PlusIcon size={18} />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {preview ? null : (
              <div className="shop-promo">
                {isPromoOpen ? (
                  <>
                    <label htmlFor="shop-promo">{words.promo}</label>
                    <div>
                      <input
                        autoCapitalize="characters"
                        autoComplete="off"
                        id="shop-promo"
                        maxLength={40}
                        onChange={(event) => {
                          setTypedPromo(event.target.value)
                          setPromoIssue(null)
                          if (promoCode) setPromoCode(undefined)
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault()
                            applyPromo()
                          }
                        }}
                        spellCheck={false}
                        value={typedPromo}
                      />
                      <button
                        className="shop-button"
                        disabled={!typedPromo.trim() || Boolean(promoCode)}
                        onClick={applyPromo}
                        type="button"
                      >
                        {words.apply}
                      </button>
                    </div>
                    <p
                      className={promoText ? "shop-alert" : "shop-note"}
                      role="status"
                    >
                      {promoText ??
                        (quote?.promoCode
                          ? words.promoWorks(quote.promoCode)
                          : null)}
                    </p>
                  </>
                ) : (
                  <button
                    className="shop-link"
                    onClick={() => setIsPromoOpen(true)}
                    type="button"
                  >
                    {words.havePromo}
                  </button>
                )}
              </div>
            )}

            {canUseBonus > 0 || useBonus ? (
              <label className="shop-bonus">
                <input
                  checked={useBonus}
                  onChange={(event) => {
                    setMessage(null)
                    setUseBonus(event.target.checked)
                  }}
                  type="checkbox"
                />
                {words.bonusUse(price(canUseBonus))}
              </label>
            ) : null}

            <dl className="shop-sums" data-old={isPricing ? "" : undefined}>
              <div>
                <dt>{words.goods}</dt>
                <dd>{price(subtotal)}</dd>
              </div>
              {discount > 0 ? (
                <div>
                  <dt>{words.discount}</dt>
                  <dd>{`−${price(discount)}`}</dd>
                </div>
              ) : null}
              {bonusUsed > 0 ? (
                <div>
                  <dt>{words.bonus}</dt>
                  <dd>{`−${price(bonusUsed)}`}</dd>
                </div>
              ) : null}
              <div>
                <dt>{words.deliveryLine}</dt>
                <dd>
                  {preview
                    ? PREVIEW_COPY[language].deliveryPrice
                    : delivery
                      ? price(delivery)
                      : words.free}
                </dd>
              </div>
              <div data-total="">
                <dt>{words.total}</dt>
                <dd>{price(total)}</dd>
              </div>
            </dl>
            {delivery > 0 && missingForFree > 0 ? (
              <p className="shop-note">
                {words.moreForFree(price(missingForFree))}
              </p>
            ) : null}
            {review?.bonus?.toEarn ? (
              <p className="shop-note">
                {words.bonusBack(price(review.bonus.toEarn))}
              </p>
            ) : null}
            {telegram && !asked ? (
              <p className="shop-note">{words.payment}</p>
            ) : null}

            {monthly.length > 0 ? (
              <fieldset className="shop-pay">
                <legend>{monthlyWords.howToPay}</legend>
                {[null, ...monthly].map((item) => (
                  <label className="shop-bonus" key={item?.months ?? 0}>
                    <input
                      checked={
                        (item?.months ?? null) === (asked?.months ?? null)
                      }
                      name="pay"
                      onChange={() => setMonths(item?.months ?? null)}
                      type="radio"
                    />
                    {item
                      ? monthlyWords.choice(item.months, price(item.perMonth))
                      : monthlyWords.cash}
                  </label>
                ))}
                {asked ? (
                  <p className="shop-note" role="status">
                    {monthlyWords.asked(price(total))}
                  </p>
                ) : null}
              </fieldset>
            ) : null}

            <fieldset className="shop-fields">
              <legend>{words.details}</legend>
              {page.delivery.note ? (
                <p className="shop-note">{page.delivery.note}</p>
              ) : null}
              <label>
                <span>{words.name}</span>
                <input
                  autoComplete="name"
                  enterKeyHint="next"
                  maxLength={60}
                  {...field("name", details.name)}
                />
              </label>
              <label>
                <span>{words.phone}</span>
                <input
                  autoComplete="tel"
                  enterKeyHint="next"
                  inputMode="tel"
                  maxLength={24}
                  placeholder="90 123 45 67"
                  type="tel"
                  {...field("phone", details.phone)}
                  onBlur={() =>
                    cart.setDetails({ phone: prettyPhone(details.phone) })
                  }
                />
              </label>
              {canAskPhone ? (
                <button
                  className="shop-link"
                  onClick={() =>
                    attempt(() =>
                      telegram!.requestContact((isShared, answer) => {
                        const phone =
                          answer?.responseUnsafe?.contact?.phone_number

                        if (isShared && phone) {
                          cart.setDetails({
                            phone: prettyPhone(`+${phone.replace(/\D/g, "")}`),
                          })
                        }
                      })
                    )
                  }
                  type="button"
                >
                  {words.usePhone}
                </button>
              ) : null}
              <label>
                <span>{words.address}</span>
                <textarea
                  autoComplete="street-address"
                  maxLength={300}
                  placeholder={words.addressHint}
                  rows={2}
                  {...field("address", details.address)}
                />
              </label>
              <label>
                <span>{words.note}</span>
                <input
                  autoComplete="off"
                  maxLength={300}
                  onChange={(event) =>
                    cart.setDetails({ note: event.target.value })
                  }
                  placeholder={words.noteHint}
                  value={details.note}
                />
              </label>
              {/* For scripts that fill in everything they find. */}
              <input
                aria-hidden
                autoComplete="off"
                className="shop-trap"
                name="website"
                tabIndex={-1}
              />
            </fieldset>
          </div>

          <div className="shop-sheet-foot">
            <p className="shop-alert" id="shop-cart-message" role="alert">
              {message}
            </p>
            <button
              className="shop-button shop-in-page-main"
              data-main=""
              disabled={isOrdering || isPricing}
              type="submit"
            >
              {isOrdering ? words.ordering : words.orderFor(price(total))}
            </button>
            {asked ? null : <p className="shop-note">{words.payment}</p>}
          </div>
        </form>
      )}
    </Panel>
  )
}
