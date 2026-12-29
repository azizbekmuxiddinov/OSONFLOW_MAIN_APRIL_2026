import { createHash, randomBytes } from "node:crypto"
import { fetchMutation, fetchQuery } from "convex/nextjs"

import { api } from "@workspace/backend/_generated/api"
import {
  answerAbout,
  answerByCode,
  dontKnow,
} from "@workspace/backend/lib/instantShopChat"
import { isShopLanguage } from "@workspace/ui/lib/shop-window"

import { createRateLimiter } from "@/lib/demo-passages"
import { getClientIp } from "@/lib/polar"
import type {
  AskResult,
  PreviewRequest,
  StartResult,
} from "@/modules/instant-shop/lib/api"
import { pointAt } from "@/modules/instant-shop/lib/point-at"

/**
 * A visitor's channel as a shop, through our own address: some networks here
 * cannot reach Convex. How often it may be asked is decided there; this only
 * says who is asking, without passing the address itself on.
 */

export const runtime = "nodejs"
export const maxDuration = 30

const MAX_BODY = 2_000
const MAX_QUESTION = 200
const functions = api.public.instantShop
/** Looking at a preview is polled; more than this is not a person. */
const isPolledTooMuch = createRateLimiter(60 * 1000, 240)

const visitorOf = (request: Request) =>
  createHash("sha256")
    .update(`see-your-shop:${getClientIp(request.headers) ?? "unknown"}`)
    .digest("hex")
    .slice(0, 32)

const start = async (
  request: Extract<PreviewRequest, { action: "start" }>,
  visitor: string
): Promise<StartResult> => {
  const token = randomBytes(32).toString("base64url")
  const result = await fetchMutation(functions.start, {
    token,
    channel: String(request.channel ?? "").slice(0, 200),
    language: isShopLanguage(request.language) ? request.language : "uz",
    ...(request.from ? { from: String(request.from).slice(0, 40) } : {}),
    ...(request.isExample === true ? { isExample: true } : {}),
    visitor,
  })

  return result.ok ? { ok: true, token } : result
}

const ask = async (
  request: Extract<PreviewRequest, { action: "ask" }>
): Promise<AskResult> => {
  const question = String(request.question ?? "")
    .trim()
    .slice(0, MAX_QUESTION)
  const shop = question
    ? await fetchMutation(functions.takeQuestion, {
        token: String(request.token),
      })
    : null

  if (!shop) {
    return null
  }

  const { products, language, questionsLeft } = shop
  const byCode = answerByCode(question, products, language)

  if (byCode.kind === "answer") {
    return { answer: byCode.text, questionsLeft }
  }

  const pointed = (await pointAt(question, products)).map(
    (index) => products[index]!
  )

  return {
    answer: pointed.length
      ? answerAbout(question, pointed, language)
      : dontKnow(question, language),
    questionsLeft,
  }
}

export const POST = async (request: Request) => {
  const visitor = visitorOf(request)

  try {
    const body = await request.text()

    if (body.length > MAX_BODY || isPolledTooMuch(visitor)) {
      return Response.json({ error: "too_much" }, { status: 429 })
    }

    const asked = JSON.parse(body) as PreviewRequest
    const answer =
      asked.action === "start"
        ? await start(asked, visitor)
        : asked.action === "ask"
          ? await ask(asked)
          : await fetchQuery(functions.get, { token: String(asked.token) })

    return Response.json(answer, { headers: { "Cache-Control": "no-store" } })
  } catch {
    return Response.json({ error: "unavailable" }, { status: 502 })
  }
}
