import type { Doc, Id } from "../_generated/dataModel"
import type { MutationCtx } from "../_generated/server"
import {
  KNOWN_VISITOR_SESSION_MS,
  SESSION_DURATION_MS,
  VISITOR_SESSION_MS,
} from "../constants"
import { getContactChannel } from "./conversationChannel"

/**
 * How a website visitor is recognised, and for how long.
 *
 * The session id is a bearer secret: whoever holds it reads this visitor's
 * chat and orders on this one shop. It is made here, never taken from an
 * address or from the page around the widget, so nobody can seat a customer in
 * a session of their own and read along.
 *
 * It lives 14 days from the last visit, 90 for somebody who ordered or left a
 * way to reach them; a visit moves the date on at most once a day.
 *
 * Where the browser keeps it. The widget is a frame from our domain on the
 * shop's, and every browser gives such a frame its own storage per shop.
 * Chrome and Firefox keep that storage. Safari, and every browser on an
 * iPhone, empties it when the app closes, but since 26.2 keeps a "partitioned"
 * cookie, so there our server also puts the id into one (`api/visitor` in the
 * widget app; no script can read it). We do not leave it in the shop's own
 * storage: that would work on older iPhones too, but every script on the
 * shop's website, and on shared hosts every other shop, could then read
 * customers' chats and addresses. An older iPhone forgets, as it always has.
 *
 * On a shared computer "This is not me" in the widget ends the session here,
 * not only in that browser. Whoever does not press it leaves their chat open
 * to the next person, as on any website that remembers; that is why somebody
 * who only looked around is kept for less.
 *
 * A session whose row is gone, or that has ended, makes its browser a stranger
 * again. Expired rows stay as the contact behind a chat or an order; those
 * nobody ever wrote from are swept (`system/contactSessions.sweepUnused`).
 * Being remembered makes fewer of them: until now each day began a new row.
 */
const visitorSessionMs = (
  session: Pick<Doc<"contactSessions">, "isRemembered" | "metadata">
) =>
  getContactChannel(session as Doc<"contactSessions">) !== "widget" ||
  session.metadata?.source === "api"
    ? SESSION_DURATION_MS
    : session.isRemembered
      ? KNOWN_VISITOR_SESSION_MS
      : VISITOR_SESSION_MS

/** They were here: their time starts again. Writes at most once a day. */
export const keepVisitor = async (
  ctx: MutationCtx,
  session: Doc<"contactSessions">
) => {
  const duration = visitorSessionMs(session)
  const expiresAt = Date.now() + duration
  const step = Math.min(SESSION_DURATION_MS, duration * (5 / 6))

  if (expiresAt - session.expiresAt < step) {
    return session
  }

  await ctx.db.patch(session._id, { expiresAt })

  return { ...session, expiresAt }
}

/** They ordered, or said how to reach them. Never cuts a longer time short. */
export const rememberVisitor = async (
  ctx: MutationCtx,
  contactSessionId: Id<"contactSessions">
) => {
  const session = await ctx.db.get(contactSessionId)

  if (session && !session.isRemembered) {
    const known = { ...session, isRemembered: true }

    await ctx.db.patch(session._id, {
      isRemembered: true,
      expiresAt: Math.max(
        session.expiresAt,
        Date.now() + visitorSessionMs(known)
      ),
    })
  }
}

export const ANONYMOUS_EMAIL_DOMAIN = "anonymous.osonflow.local"

export const isAnonymousContactSession = (
  session: Doc<"contactSessions"> | null | undefined
) => {
  if (!session) {
    return false
  }

  if (session.isAnonymous === true) {
    return true
  }

  return (
    session.email?.toLowerCase().endsWith(`@${ANONYMOUS_EMAIL_DOMAIN}`) ?? false
  )
}
