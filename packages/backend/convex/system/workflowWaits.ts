import { v } from "convex/values"
import { internal } from "../_generated/api"
import { internalMutation } from "../_generated/server"
import {
  getEdgesBySource,
  getNextNodeId,
  getNodeMap,
  isRecord,
  type RuntimeVariables,
} from "../lib/workflowEngine"
import { WAIT_OVER_PORT } from "../lib/workflowWait"
import {
  clearWaitState,
  endWait,
  executeFromNode,
  getActiveDefinition,
  patchSession,
} from "./workflowRuntime"

/**
 * The time of a Wait step is up. It goes on only if nothing has happened since
 * it began: the customer has not written, nobody on the team answered, the
 * chat was not closed and the workflow is still the live one. The scheduler
 * runs this at most once, and `until` ties it to the wait it was set for.
 */
export const wake = internalMutation({
  args: { sessionId: v.id("workflowSessions"), until: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId)

    if (session?.status !== "waiting" || session.wait?.until !== args.until) {
      return null
    }

    const { wait } = session
    const conversation = await ctx.db.get(session.conversationId)
    const workflow = await ctx.db.get(session.workflowId)

    if (!conversation) {
      return null
    }

    if (conversation.status !== "unresolved") {
      await endWait(
        ctx,
        session,
        conversation.status === "resolved"
          ? "The conversation was closed"
          : "A person took over"
      )
      return null
    }

    if (
      conversation.assignedToId ||
      (conversation.firstHumanResponseAt ?? 0) > wait.startedAt
    ) {
      await endWait(ctx, session, "A person took over")
      return null
    }

    const definition = await getActiveDefinition(ctx, session)

    if (!workflow?.isActive || !definition) {
      await endWait(ctx, session, "The workflow was switched off")
      return null
    }

    // The published version may have changed while the customer was away. The
    // step's own wire is followed as it is drawn now, and where it used to
    // lead only if the step itself is gone.
    const target = getNodeMap(definition).has(wait.nodeId)
      ? getNextNodeId(getEdgesBySource(definition), wait.nodeId, WAIT_OVER_PORT)
      : (wait.overTarget ?? null)

    if (target && !getNodeMap(definition).has(target)) {
      await endWait(ctx, session, "The next step no longer exists")
      return null
    }

    const variables = (
      isRecord(session.variables) ? session.variables : {}
    ) as RuntimeVariables

    await patchSession(
      ctx,
      session._id,
      {
        status: "active",
        ...clearWaitState(),
        unansweredWaits: (session.unansweredWaits ?? 0) + 1,
      },
      {
        level: "branch",
        nodeId: wait.nodeId,
        nodeType: "wait",
        title: "The time has passed",
      }
    )

    const result = await executeFromNode(ctx, {
      conversation,
      session: (await ctx.db.get(session._id))!,
      definition,
      startNodeId: target,
      variables,
    })

    if (result.assistantMessagesSent > 0) {
      await ctx.runMutation(
        internal.system.conversations.touchAssistantMessage,
        { conversationId: conversation._id, timestamp: Date.now() }
      )
    }

    return null
  },
})
