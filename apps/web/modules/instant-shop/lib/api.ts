import type { FunctionReturnType } from "convex/server"

import type { api } from "@workspace/backend/_generated/api"
import type { ShopLanguage } from "@workspace/ui/lib/shop-window"

/** What the page and its own server say to each other. */

export type Preview = NonNullable<
  FunctionReturnType<typeof api.public.instantShop.get>
>

export type StartResult =
  | { ok: true; token: string }
  | { ok: false; problem: string }

/** Null when there are no questions left. */
export type AskResult = { answer: string; questionsLeft: number } | null

export type PreviewRequest =
  | {
      action: "start"
      channel: string
      language: ShopLanguage
      from?: string
      isExample?: boolean
    }
  | { action: "get"; token: string }
  | { action: "ask"; token: string; question: string }

/** Throws when there was no answer, which is not the same as a refusal. */
export const askServer = async <T>(request: PreviewRequest): Promise<T> => {
  const response = await fetch("/api/see-your-shop", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(request),
    signal: AbortSignal.timeout(20_000),
  })

  if (!response.ok) {
    throw new Error("Unavailable")
  }

  return (await response.json()) as T
}

const STORAGE_KEY = "see-your-shop"

/** This browser's own preview. A browser that refuses to keep it loses it. */
export const savedToken = {
  read: () => {
    try {
      return localStorage.getItem(STORAGE_KEY)
    } catch {
      return null
    }
  },
  write: (token: string | null) => {
    try {
      if (token) localStorage.setItem(STORAGE_KEY, token)
      else localStorage.removeItem(STORAGE_KEY)
    } catch {
      // It lasts until the page is closed.
    }
  },
}
