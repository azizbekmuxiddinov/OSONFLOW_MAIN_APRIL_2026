import { fetchMutation } from "convex/nextjs"

import { api } from "@workspace/backend/_generated/api"

import { COURIER_PAGE_STYLE } from "@/modules/couriers/page/page-style"

/**
 * The courier's page. Plain HTML and one small script instead of the app: it is
 * opened by a stranger on a weak phone and a weak network, and the app's own
 * layout would bring sign-in, fonts and React with it. The script is
 * `public/courier/app.js`; it draws from the data put in the page here.
 */

type Props = { params: Promise<{ token: string }> }

const MAX_BODY = 20_000

/** The address is the key, so it must not be stored, listed or passed on. */
const PRIVATE_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
}

const CONTENT_POLICY =
  "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; worker-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"

const drawPage = (data: unknown, slug: string | null) => `<!doctype html>
<html lang="uz">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<meta name="theme-color" content="#f3f1f7">
<title>Kuryer</title>
<style>${COURIER_PAGE_STYLE}</style>
<script id="data" type="application/json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>
<script src="/courier/app.js" defer></script>
</head>
<body><main id="app"></main>${slug ? `<footer class="made"><a class="link" href="https://www.osonflow.uz/see-your-shop?from=${slug}">Osonflow</a></footer>` : ""}</body>
</html>`

export const GET = async (_request: Request, { params }: Props) => {
  const { token } = await params
  // Without an answer the page still opens, with what the phone remembers.
  const answer = await fetchMutation(api.public.couriers.open, {
    token,
  }).catch(() => ({ status: "busy" as const }))

  const slug = answer.status === "ok" ? answer.page.slug : null

  return new Response(drawPage({ ...answer, at: Date.now() }, slug), {
    status: answer.status === "gone" ? 404 : 200,
    headers: {
      ...PRIVATE_HEADERS,
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": CONTENT_POLICY,
    },
  })
}

type CourierRequest =
  | { action: "open" }
  | {
      action: "tap"
      key: string
      orderId: string
      kind: "delivered" | "problem" | "undo"
      reason?: "no_answer" | "refused" | "wrong_address" | "tomorrow"
    }
  | { action: "arrange"; orderIds: string[] }

const run = async (token: string, request: CourierRequest) => {
  switch (request.action) {
    case "tap":
      return await fetchMutation(api.public.couriers.tap, {
        token,
        key: request.key,
        orderId: request.orderId,
        kind: request.kind,
        ...(request.reason ? { reason: request.reason } : {}),
      })
    case "arrange":
      return await fetchMutation(api.public.couriers.arrange, {
        token,
        orderIds: request.orderIds,
      })
    case "open":
      return await fetchMutation(api.public.couriers.open, { token })
  }
}

export const POST = async (request: Request, { params }: Props) => {
  const { token } = await params

  try {
    const body = await request.text()

    if (body.length > MAX_BODY) {
      return Response.json({ error: "too_long" }, { status: 413 })
    }

    const answer = await run(token, JSON.parse(body) as CourierRequest)

    return Response.json(
      { ...answer, at: Date.now() },
      { headers: PRIVATE_HEADERS }
    )
  } catch {
    return Response.json(
      { error: "unavailable" },
      { status: 502, headers: PRIVATE_HEADERS }
    )
  }
}
