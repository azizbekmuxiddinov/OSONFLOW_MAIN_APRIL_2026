import { defineTable } from "convex/server"
import { v } from "convex/values"

/** Tables of: Workflow shop steps, waits and splits. Spread into `schema.ts`. */
export const workflowShopTables = {
  /**
   * One customer at one Split step: the path they were given, which they keep
   * when they come back, and what they went on to do.
   */
  workflowSplits: defineTable({
    organizationId: v.string(),
    /** The workflow the Split step is drawn in. */
    workflowId: v.id("workflows"),
    splitId: v.string(),
    pathId: v.string(),
    contactSessionId: v.id("contactSessions"),
    takenAt: v.number(),
    orderedAt: v.optional(v.number()),
    finishedAt: v.optional(v.number()),
  })
    .index("by_split_and_contact", [
      "workflowId",
      "splitId",
      "contactSessionId",
    ])
    .index("by_split_and_taken_at", ["workflowId", "splitId", "takenAt"]),
}
