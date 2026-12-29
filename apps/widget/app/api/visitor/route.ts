import { NextResponse } from "next/server"
import { ConvexHttpClient } from "convex/browser"
import { api } from "@workspace/backend/_generated/api"

/**
 * Remembers a visitor where the widget's own storage cannot. Why, and what may
 * be kept where: `lib/contactSessionIdentity.ts` in the backend.
 *
 * GET says who this browser is. Inside a shop's website that is the partitioned
 * cookie set by POST, which only this server ever reads. Coming over from the
 * shop page (`?from=shop`) it is whoever ordered there: that page leaves its
 * secret in a cookie for two minutes. Not in the link, because a link can be
 * made by anybody, and would seat its reader in the maker's chat.
 */

const ID = /^[a-z0-9]{20,64}$/i
const ORGANIZATION = /^[\w-]{1,80}$/
const DAYS_90 = 90 * 24 * 60 * 60
const SHOP_COOKIE = "osonflow_shop"

const visitorCookie = (organizationId: string) => `visitor_${organizationId}`

const readCookie = (request: Request, name: string) =>
  request.headers
    .get("cookie")
    ?.split("; ")
    .find((item) => item.startsWith(`${name}=`))
    ?.slice(name.length + 1)

const answer = (contactSessionId: string | null, cookie?: string) =>
  NextResponse.json(
    { contactSessionId },
    {
      headers: {
        "Cache-Control": "no-store",
        ...(cookie ? { "Set-Cookie": cookie } : {}),
      },
    }
  )

/** The page around the widget shares its cookies, but must not use them. */
const isOurOwn = (request: Request) => {
  const site = request.headers.get("sec-fetch-site")
  const origin = request.headers.get("origin")

  return site
    ? site === "same-origin"
    : URL.canParse(origin ?? "") &&
        new URL(origin!).host === request.headers.get("host")
}

/** What the shop page left: its shop and its secret. */
const shopContact = async (request: Request, organizationId: string) => {
  const [shop, token] = (readCookie(request, SHOP_COOKIE) ?? "").split(".")
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL

  if (shop !== organizationId || !token || !convexUrl) {
    return null
  }

  return await new ConvexHttpClient(convexUrl)
    .query(api.public.shopCheckout.chatContact, { organizationId, token })
    .catch(() => null)
}

export const GET = async (request: Request) => {
  const { searchParams, hostname } = new URL(request.url)
  const organizationId = searchParams.get("organizationId") ?? ""

  if (!ORGANIZATION.test(organizationId) || !isOurOwn(request)) {
    return answer(null)
  }

  if (searchParams.get("from") === "shop") {
    const host = request.headers.get("host") ?? hostname

    return answer(
      await shopContact(request, organizationId),
      `${SHOP_COOKIE}=; Path=/api/visitor; Max-Age=0${host.endsWith(".osonflow.uz") ? "; Domain=osonflow.uz" : ""}`
    )
  }

  const id = readCookie(request, visitorCookie(organizationId))

  return answer(id && ID.test(id) ? id : null)
}

/** Keeps the id, or, without one, forgets it. */
export const POST = async (request: Request) => {
  const body = (await request.json().catch(() => null)) as {
    organizationId?: unknown
    contactSessionId?: unknown
  } | null
  const organizationId = body?.organizationId
  const id = body?.contactSessionId

  if (
    typeof organizationId !== "string" ||
    !ORGANIZATION.test(organizationId) ||
    !isOurOwn(request) ||
    (id && (typeof id !== "string" || !ID.test(id)))
  ) {
    return NextResponse.json({ error: "Not accepted" }, { status: 400 })
  }

  return answer(
    null,
    `${visitorCookie(organizationId)}=${id || ""}; Path=/api/visitor; Max-Age=${id ? DAYS_90 : 0}; HttpOnly; Secure; SameSite=None; Partitioned`
  )
}
