import type { Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"

/**
 * When this person was last asked for a review, wherever the same phone number
 * ordered. Null when not since `since`. Everything else that writes by itself
 * looks here first, so that nobody gets two such messages in a row.
 */
export const reviewAskedAt = async (
  ctx: QueryCtx | MutationCtx,
  person: {
    organizationId: string
    contactSessionId: Id<"contactSessions">
    phone?: string
  },
  since: number
) => {
  const { organizationId, contactSessionId, phone } = person
  const rows = (
    await Promise.all([
      ctx.db
        .query("reviewAsks")
        .withIndex("by_contact_session_id_and_at", (q) =>
          q.eq("contactSessionId", contactSessionId).gt("at", since)
        )
        .order("desc")
        .take(5),
      phone
        ? ctx.db
            .query("reviewAsks")
            .withIndex("by_organization_id_and_phone_and_at", (q) =>
              q
                .eq("organizationId", organizationId)
                .eq("phone", phone)
                .gt("at", since)
            )
            .order("desc")
            .take(5)
        : [],
    ])
  )
    .flat()
    // One that may have arrived counts; one that surely did not does not.
    .filter(
      (ask) =>
        ask.status === "sent" ||
        ask.status === "sending" ||
        ask.reason === "unsure"
    )

  return rows.length ? Math.max(...rows.map((ask) => ask.at!)) : null
}
