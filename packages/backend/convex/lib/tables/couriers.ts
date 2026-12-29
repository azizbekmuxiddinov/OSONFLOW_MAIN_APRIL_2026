import { defineTable } from "convex/server"
import { v } from "convex/values"

/** Tables of: Couriers, their page and the cash they bring back. */
export const couriersTables = {
  couriers: defineTable({
    organizationId: v.string(),
    name: v.string(),
    phone: v.optional(v.string()),
    isActive: v.boolean(),
    createdAt: v.number(),
  }).index("by_organization_id", ["organizationId"]),
}
