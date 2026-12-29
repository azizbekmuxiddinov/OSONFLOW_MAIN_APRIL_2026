"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { MAX_CART_LINES } from "@workspace/backend/lib/shopCheckout"

import type { ShopPageProduct } from "./data"

/** What this browser remembers about one shop. Nothing here is trusted. */

export type CartItem = {
  id: string
  option?: string
  quantity: number
  /** As last seen, so the cart is there before the shop answers. */
  name: string
  price: number
  imageUrl: string | null
}

type Memory = {
  /** The secret that finds this browser's own orders again. */
  token: string
  items: CartItem[]
  promoCode?: string
  details: { name: string; phone: string; address: string; note: string }
  hasOrders?: boolean
  /** The last post in the shop's channel whose button was pressed here. */
  from?: { code: string; at: number }
}

export const MAX_OF_ONE = 100

/** Later than this they came back by themselves. */
const FROM_POST_MS = 7 * 24 * 60 * 60 * 1000

export const makeSecret = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(24)), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("")

const EMPTY: Memory = {
  token: "",
  items: [],
  details: { name: "", phone: "", address: "", note: "" },
}

// Written out, because a change only replaces what it names.
const NOBODY = { promoCode: undefined, hasOrders: undefined, from: undefined }

const read = (key: string): Memory => {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "") as Memory

    return {
      ...EMPTY,
      ...saved,
      details: { ...EMPTY.details, ...saved.details },
      items: Array.isArray(saved.items)
        ? saved.items.filter((item) => item?.id && item.quantity > 0)
        : [],
      token: saved.token || makeSecret(),
    }
  } catch {
    // Nothing saved, or a browser that refuses to: it lasts for this visit.
    return { ...EMPTY, token: makeSecret() }
  }
}

const isLine = (item: CartItem, id: string, option?: string) =>
  item.id === id && item.option === option

export const useShopCart = (organizationId: string) => {
  const storageKey = `shop:${organizationId}`
  const [memory, setMemory] = useState(EMPTY)
  const isReady = memory.token !== ""
  const latest = useRef(memory)

  useEffect(() => {
    const load = () => {
      latest.current = read(storageKey)
      setMemory(latest.current)
    }
    const onStorage = (event: StorageEvent) => {
      // The same shop in another tab.
      if (event.key === storageKey) load()
    }

    load()
    window.addEventListener("storage", onStorage)

    return () => window.removeEventListener("storage", onStorage)
  }, [storageKey])

  const change = useCallback(
    (next: (current: Memory) => Partial<Memory>) => {
      latest.current = { ...latest.current, ...next(latest.current) }
      setMemory(latest.current)

      try {
        localStorage.setItem(storageKey, JSON.stringify(latest.current))
      } catch {
        // Full or refused; the cart still works until the page is closed.
      }
    },
    [storageKey]
  )

  return useMemo(() => {
    const quantityOf = (id: string, option?: string) =>
      memory.items.find((item) => isLine(item, id, option))?.quantity ?? 0

    return {
      ...memory,
      isReady,
      count: memory.items.reduce((sum, item) => sum + item.quantity, 0),
      subtotal: memory.items.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
      ),
      quantityOf,
      /** Zero takes the line out. Returns whether anything changed. */
      setQuantity: (
        product: Pick<ShopPageProduct, "id" | "name" | "price" | "imageUrl">,
        option: string | undefined,
        quantity: number
      ) => {
        const { items } = latest.current
        const known = items.some((item) => isLine(item, product.id, option))

        if (!known && (quantity < 1 || items.length >= MAX_CART_LINES)) {
          return false
        }

        const line: CartItem = {
          id: product.id,
          ...(option ? { option } : {}),
          quantity: Math.min(MAX_OF_ONE, quantity),
          name: product.name,
          price: product.price,
          imageUrl: product.imageUrl,
        }

        change(() => ({
          items:
            quantity < 1
              ? items.filter((item) => !isLine(item, product.id, option))
              : known
                ? items.map((item) =>
                    isLine(item, product.id, option) ? line : item
                  )
                : [...items, line],
        }))

        return true
      },
      /** What the server says about them now: a new price, name or photo. */
      refresh: (
        products: Array<
          Pick<ShopPageProduct, "id" | "name" | "price" | "imageUrl">
        >
      ) => {
        const fresh = new Map(products.map((item) => [item.id, item]))
        const next = latest.current.items.map((item) => {
          const now = fresh.get(item.id)
          return now
            ? {
                ...item,
                name: now.name,
                price: now.price,
                imageUrl: now.imageUrl,
              }
            : item
        })

        if (JSON.stringify(next) !== JSON.stringify(latest.current.items)) {
          change(() => ({ items: next }))
        }
      },
      setPromoCode: (promoCode: string | undefined) =>
        change(() => ({ promoCode })),
      setFrom: (code: string) =>
        change(() => ({ from: { code, at: Date.now() } })),
      cameFrom: () => {
        const { from } = latest.current

        return from && from.at > Date.now() - FROM_POST_MS
          ? from.code
          : undefined
      },
      setDetails: (details: Partial<Memory["details"]>) =>
        change((current) => ({
          details: { ...current.details, ...details },
        })),
      /** Another person on the same device: nothing of the last one stays. */
      forget: () =>
        change(() => ({ ...EMPTY, ...NOBODY, token: makeSecret() })),
      /** Name, phone and address stay for next time; the note was for this one. */
      finish: () =>
        change((current) => ({
          items: [],
          promoCode: undefined,
          hasOrders: true,
          details: { ...current.details, note: "" },
        })),
    }
  }, [change, isReady, memory])
}

export type ShopCart = ReturnType<typeof useShopCart>
