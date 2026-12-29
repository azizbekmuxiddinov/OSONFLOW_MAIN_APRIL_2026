import { createClerkClient } from "@clerk/backend"

/**
 * What the sign-in service says about a person and a business right now.
 *
 * `unchecked`: this server has no key to ask with (local development).
 * `unknown`: it could not be asked just now, so nothing may rest on it.
 */
export type Membership = {
  role: "admin" | "member" | "none" | "unknown" | "unchecked"
  shopName?: string
}

/**
 * Asked before every action from Telegram: someone who has left the business
 * still has the bot's messages, and its buttons, on their phone.
 */
export const readMembership = async (
  organizationId: string,
  userId: string
): Promise<Membership> => {
  const secretKey = process.env.CLERK_SECRET_KEY

  if (!secretKey) {
    return { role: "unchecked" }
  }

  try {
    const { data } = await createClerkClient({
      secretKey,
    }).organizations.getOrganizationMembershipList({
      organizationId,
      userId: [userId],
      limit: 1,
    })
    const membership = data.find(
      (item) => item.publicUserData?.userId === userId
    )

    if (!membership) {
      return { role: "none" }
    }

    return {
      role: membership.role === "org:admin" ? "admin" : "member",
      shopName: membership.organization.name.trim().slice(0, 80) || undefined,
    }
  } catch (error) {
    console.error("Team membership could not be checked", error)
    return { role: "unknown" }
  }
}
