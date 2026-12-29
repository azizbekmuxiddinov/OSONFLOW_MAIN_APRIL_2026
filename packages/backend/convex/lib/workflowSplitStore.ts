import type { Id } from "../_generated/dataModel"
import type { MutationCtx, QueryCtx } from "../_generated/server"
import { pickSplitPath, type SplitPath } from "./workflowSplit"

/** The newest customers a split is counted over; older ones drop out. */
export const MAX_COUNTED_CUSTOMERS = 4000

/**
 * The path a customer goes down. They keep it when they come back, even after
 * the percents were changed, so one person never sees both wordings.
 */
export const takeSplitPath = async (
  ctx: MutationCtx,
  {
    organizationId,
    workflowId,
    splitId,
    contactSessionId,
    paths,
  }: {
    organizationId: string
    workflowId: Id<"workflows">
    splitId: string
    contactSessionId: Id<"contactSessions">
    paths: SplitPath[]
  }
) => {
  const row = await ctx.db
    .query("workflowSplits")
    .withIndex("by_split_and_contact", (q) =>
      q
        .eq("workflowId", workflowId)
        .eq("splitId", splitId)
        .eq("contactSessionId", contactSessionId)
    )
    .first()
  const kept = paths.find((path) => path.id === row?.pathId)

  if (row && kept) {
    return { path: kept, splitRowId: row._id }
  }

  const path = pickSplitPath(paths, `${splitId}:${contactSessionId}`)

  if (!path) {
    return null
  }

  if (row) {
    await ctx.db.delete(row._id)
  }

  return {
    path,
    splitRowId: await ctx.db.insert("workflowSplits", {
      organizationId,
      workflowId,
      splitId,
      pathId: path.id,
      contactSessionId,
      takenAt: Date.now(),
    }),
  }
}

const mark = async (
  ctx: MutationCtx,
  splits: Id<"workflowSplits">[] | undefined,
  field: "orderedAt" | "finishedAt"
) => {
  for (const splitRowId of splits ?? []) {
    const row = await ctx.db.get(splitRowId)

    if (row && row[field] === undefined) {
      await ctx.db.patch(row._id, { [field]: Date.now() })
    }
  }
}

/** An order counts for every split the customer came through on the way. */
export const orderSplits = async (
  ctx: MutationCtx,
  splits: Id<"workflowSplits">[] | undefined
) => await mark(ctx, splits, "orderedAt")

export const finishSplits = async (
  ctx: MutationCtx,
  splits: Id<"workflowSplits">[] | undefined
) => await mark(ctx, splits, "finishedAt")

export const countSplit = async (
  ctx: QueryCtx,
  {
    workflowId,
    splitId,
    since,
  }: { workflowId: Id<"workflows">; splitId: string; since: number }
) => {
  const rows = await ctx.db
    .query("workflowSplits")
    .withIndex("by_split_and_taken_at", (q) =>
      q
        .eq("workflowId", workflowId)
        .eq("splitId", splitId)
        .gte("takenAt", since)
    )
    .order("desc")
    .take(MAX_COUNTED_CUSTOMERS)
  const counts = new Map<
    string,
    { pathId: string; taken: number; ordered: number; finished: number }
  >()

  for (const row of rows) {
    const count = counts.get(row.pathId) ?? {
      pathId: row.pathId,
      taken: 0,
      ordered: 0,
      finished: 0,
    }

    count.taken += 1
    count.ordered += row.orderedAt === undefined ? 0 : 1
    count.finished += row.finishedAt === undefined ? 0 : 1
    counts.set(row.pathId, count)
  }

  return Array.from(counts.values())
}
