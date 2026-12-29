import type { Id } from "@workspace/backend/_generated/dataModel"
import { CONTACT_SESSION_KEY } from "../constants"

/** Who this browser is, beyond the widget's own storage: `app/api/visitor`. */

const TIMEOUT_MS = 4_000

/** Safari, and every browser on an iPhone, empties a frame's storage. */
export const losesItsStorage = () =>
  window.parent !== window && "GestureEvent" in window

export const recallVisitor = async (
  organizationId: string,
  from?: "shop"
): Promise<Id<"contactSessions"> | null> => {
  try {
    const query = new URLSearchParams({
      organizationId,
      ...(from ? { from } : {}),
    })
    const response = await fetch(`/api/visitor?${query}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })

    return response.ok ? (await response.json()).contactSessionId : null
  } catch {
    return null
  }
}

/** Null forgets. */
export const keepVisitor = async (
  organizationId: string,
  contactSessionId: string | null
) => {
  try {
    await fetch("/api/visitor", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ organizationId, contactSessionId }),
      keepalive: true,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch {
    // Not kept: they will be new here next time.
  }
}

/** Empties this device of one shop's visitor and starts the widget again. */
export const forgetVisitor = async (organizationId: string) => {
  try {
    for (const key of [
      `${CONTACT_SESSION_KEY}_${organizationId}`,
      "osonflow_visitor_id",
      "osonflow_offer_code",
      "osonflow_offer_from",
    ]) {
      window.localStorage.removeItem(key)
    }
  } catch {
    // Nothing could have been kept there either.
  }

  if (losesItsStorage()) {
    await keepVisitor(organizationId, null)
  }

  // What brought them here from a shop page was the other person's.
  const address = new URL(window.location.href)
  for (const name of ["product", "option", "from"]) {
    address.searchParams.delete(name)
  }
  window.location.replace(address)
}
