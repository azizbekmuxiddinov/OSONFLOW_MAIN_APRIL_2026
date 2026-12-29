import { saveMessage } from "@convex-dev/agent"
import { ConvexError, v } from "convex/values"
import { components, internal } from "../_generated/api"
import type { Doc, Id } from "../_generated/dataModel"
import { internalMutation, internalQuery } from "../_generated/server"
import {
  MAX_STEPS_PER_TURN,
  asBoolean,
  asString,
  evaluateCondition,
  evaluateConditionPaths,
  getSetEntries,
  getCaptureVariableKey,
  getEdgesBySource,
  getNextNodeId,
  getNodeMap,
  getStartNodeId,
  isAiNodeType,
  isBlockNodeType,
  isRecord,
  getBlockSteps,
  matchChoice,
  normalizeButtons,
  renderTemplate,
  stripHtml,
  type JsonRecord,
  type RuntimeVariables,
  type WaitingMode,
  type WorkflowDefinition,
} from "../lib/workflowEngine"
import {
  MAX_PHONE_TRIES,
  ORDER_PREFIX,
  usablePhone,
} from "../lib/workflowOrder"
import { PICK_PREFIX, type StepReply } from "../lib/workflowProducts"
import { shopWords } from "../lib/workflowShopWords"
import { readSplitPaths } from "../lib/workflowSplit"
import {
  finishSplits,
  orderSplits,
  takeSplitPath,
} from "../lib/workflowSplitStore"
import {
  CUSTOMER_WROTE_PORT,
  MAX_UNANSWERED_WAITS,
  WAIT_OVER_PORT,
  waitMs,
} from "../lib/workflowWait"
import { customerLanguage } from "./orderUpdates"
import { runShopStep } from "./workflowShopSteps"

/** A chat kept for a Wait stays open this long after the wait is over. */
const OPEN_AFTER_WAIT_MS = 3 * 24 * 60 * 60 * 1000

const MAX_TRACE_EVENTS = 80
const MAX_COMPONENT_DEPTH = 5

type TraceLevel =
  | "info"
  | "step"
  | "branch"
  | "wait"
  | "ai"
  | "warn"
  | "error"
  | "done"

type TraceEvent = {
  at: number
  level: TraceLevel
  nodeId?: string
  nodeType?: string
  title: string
  detail?: string
}

const appendTrace = (
  existing: TraceEvent[] | undefined,
  event: Omit<TraceEvent, "at"> & { at?: number }
) => {
  const next = [
    ...(existing ?? []),
    {
      at: event.at ?? Date.now(),
      level: event.level,
      nodeId: event.nodeId,
      nodeType: event.nodeType,
      title: event.title,
      detail: event.detail,
    },
  ]
  return next.length > MAX_TRACE_EVENTS
    ? next.slice(next.length - MAX_TRACE_EVENTS)
    : next
}

const getPublishedDefinition = (
  workflow: Doc<"workflows">
): WorkflowDefinition | null => {
  if (!workflow.publishedDefinition) {
    return null
  }

  return workflow.publishedDefinition as WorkflowDefinition
}

/**
 * The graph a session is currently inside. Inside a component this is the
 * child workflow, not the one the conversation started on.
 */
export const getActiveDefinition = async (
  ctx: any,
  session: Doc<"workflowSessions">
): Promise<WorkflowDefinition | null> => {
  const workflow = await ctx.db.get(
    session.activeWorkflowId ?? session.workflowId
  )

  return workflow ? getPublishedDefinition(workflow) : null
}

const getActiveWorkflow = async (ctx: { db: any }, organizationId: string) => {
  const workflow = await ctx.db
    .query("workflows")
    .withIndex("by_organization_id_and_active", (q: any) =>
      q.eq("organizationId", organizationId).eq("isActive", true)
    )
    .first()

  if (!workflow?.publishedDefinition) {
    return null
  }

  return workflow as Doc<"workflows">
}

const saveAssistantMessage = async (
  ctx: any,
  threadId: string,
  content: string
) => {
  const text = content.trim()

  if (!text) {
    return false
  }

  await saveMessage(ctx, components.agent, {
    threadId,
    message: {
      role: "assistant",
      content: text,
    },
  })

  return true
}

const saveUserMessage = async (ctx: any, threadId: string, prompt: string) => {
  // `message` rather than `prompt`: an image-only send has no text, and the
  // agent helper drops an empty prompt instead of saving a bubble for it.
  const saved = await saveMessage(ctx, components.agent, {
    threadId,
    message: {
      role: "user",
      content: prompt,
    },
  })

  return saved.messageId
}

/** Ties this turn's uploads to the bubble the workflow just saved. */
const bindAttachments = async (
  ctx: any,
  {
    conversationId,
    contactSessionId,
    attachmentIds,
    messageId,
  }: {
    conversationId: Id<"conversations">
    contactSessionId: Id<"contactSessions">
    attachmentIds: Id<"chatAttachments">[] | undefined
    messageId: string
  }
) => {
  if (!attachmentIds?.length) {
    return
  }

  await ctx.runMutation(internal.system.chatAttachments.bindToMessage, {
    conversationId,
    attachmentIds,
    messageId,
    source: "contact",
    contactSessionId,
  })
}

export const clearWaitState = () => ({
  pendingNodeId: null as string | null,
  pendingButtons: [] as Array<{ id: string; label: string }>,
  waitingMode: undefined as WaitingMode | undefined,
  pendingCaptureKey: undefined as string | undefined,
  pendingPrompt: undefined as string | undefined,
  pendingAiNodeId: null as string | null,
  pendingApiNodeId: null as string | null,
  pendingActionKind: undefined as
    | "api"
    | "javascript"
    | "tool"
    | "function"
    | undefined,
  shopStep: undefined,
  wait: undefined,
})

/** The chat reads Markdown, where a plain line break would join two lines. */
const inLines = (message: string) =>
  message.startsWith("```") ? message : message.replace(/\n/g, "  \n")

export const patchSession = async (
  ctx: any,
  sessionId: Id<"workflowSessions">,
  patch: Partial<Doc<"workflowSessions">>,
  traceEvent?: Omit<TraceEvent, "at"> & { at?: number }
) => {
  const current = await ctx.db.get(sessionId)
  const executionTrace = traceEvent
    ? appendTrace(
        (current?.executionTrace as TraceEvent[] | undefined) ?? undefined,
        traceEvent
      )
    : undefined

  await ctx.db.patch(sessionId, {
    ...patch,
    ...(executionTrace ? { executionTrace } : {}),
    updatedAt: Date.now(),
  })
}

const markConversationResolvedByWorkflow = async (
  ctx: any,
  conversation: Doc<"conversations">
) => {
  if (conversation.status === "resolved") {
    return
  }

  const now = Date.now()

  await ctx.db.patch(conversation._id, {
    status: "resolved",
    resolvedAt: conversation.resolvedAt ?? now,
    resolutionSource: "workflow",
  })

  await ctx.runMutation(
    (internal as any).system.integrationWebhooks.dispatchEvent,
    {
      organizationId: conversation.organizationId,
      eventType: "conversation.status_changed",
      payload: {
        conversationId: conversation._id,
        threadId: conversation.threadId,
        previousStatus: conversation.status,
        status: "resolved",
        source: "workflow",
      },
    }
  )
}

/**
 * Rich steps are written into the thread as a fenced block the chat renderers
 * understand, so a Card arrives as a card in the widget and in the operator
 * dashboard rather than as a title and a bare image URL.
 */
const richBlock = (kind: "card" | "carousel", payload: unknown) =>
  `\`\`\`osonflow-${kind}\n${JSON.stringify(payload)}\n\`\`\``

const buildCardPayload = (data: JsonRecord, variables: RuntimeVariables) => {
  const title = renderTemplate(stripHtml(asString(data.title)), variables)
  const description = renderTemplate(
    stripHtml(asString(data.description)),
    variables
  )
  const imageUrl = renderTemplate(asString(data.url), variables).trim()
  const alt = renderTemplate(stripHtml(asString(data.alt)), variables)
  // Ids travel with the labels so the surface rendering the card can answer
  // with the right button instead of repeating them in a separate row.
  const buttons = normalizeButtons(data.buttons)

  if (!title && !description && !imageUrl) {
    return null
  }

  return { title, description, imageUrl, alt, buttons }
}

const formatCardMessage = (
  data: Record<string, unknown>,
  variables: RuntimeVariables
) => {
  const payload = buildCardPayload(data as JsonRecord, variables)

  return payload ? richBlock("card", payload) : ""
}

const formatCarouselMessage = (
  data: JsonRecord,
  variables: RuntimeVariables
) => {
  const cards = Array.isArray(data.cards) ? data.cards : []
  const intro = renderTemplate(stripHtml(asString(data.description)), variables)
  const payloadCards = cards
    .filter(isRecord)
    .map((card: JsonRecord, index: number) => {
      const payload = buildCardPayload(card, variables)

      return payload
        ? { ...payload, title: payload.title || `Option ${index + 1}` }
        : null
    })
    .filter((card): card is NonNullable<typeof card> => card !== null)

  if (payloadCards.length === 0) {
    return intro
  }

  return richBlock("carousel", { intro, cards: payloadCards })
}

const getCarouselButtons = (data: JsonRecord) => {
  const cards = Array.isArray(data.cards) ? data.cards : []

  return cards
    .filter(isRecord)
    .flatMap((card: JsonRecord) => normalizeButtons(card.buttons))
}

const formatImageMessage = (
  data: Record<string, unknown>,
  variables: RuntimeVariables
) => {
  const url = renderTemplate(asString(data.url), variables).trim()
  const alt = renderTemplate(stripHtml(asString(data.alt)), variables)

  if (!url) {
    return alt || ""
  }

  // Markdown, so the chat renderers show the picture instead of its address.
  return `![${alt.replace(/[[\]]/g, "")}](${url})`
}

/** Our own sentences in the language this customer writes in. */
const wordsFor = async (ctx: any, conversation: Doc<"conversations">) => {
  const contact: Doc<"contactSessions"> | null = await ctx.db.get(
    conversation.contactSessionId
  )

  return contact ? await customerLanguage(ctx, conversation, contact) : "uz"
}

type ExecuteResult = {
  handled: true
  assistantMessagesSent: number
  awaitingAi?: boolean
}

export const executeFromNode = async (
  ctx: any,
  args: {
    conversation: Doc<"conversations">
    session: Doc<"workflowSessions">
    definition: WorkflowDefinition
    startNodeId: string | null
    startStepIndex?: number
    variables: RuntimeVariables
    /** What the customer answered to the shop step this walk starts on. */
    shopReply?: { state: unknown; reply: StepReply }
  }
): Promise<ExecuteResult> => {
  // The walk can move between workflows: a Component block pushes a frame and
  // continues in the child graph, so the definition is not fixed for the call.
  let currentDefinition = args.definition
  let nodeMap = getNodeMap(currentDefinition)
  let edgesBySource = getEdgesBySource(currentDefinition)
  let callStack = [...(args.session.callStack ?? [])]
  let activeWorkflowId: Id<"workflows"> =
    args.session.activeWorkflowId ?? args.session.workflowId
  let currentNodeId = args.startNodeId
  /** Position inside the current Block; always 0 for standalone nodes. */
  let currentStepIndex = args.startStepIndex ?? 0
  let variables = { ...args.variables }
  let steps = 0
  let assistantMessagesSent = 0
  let traceBuffer: TraceEvent[] = [
    ...(((args.session.executionTrace as TraceEvent[] | undefined) ??
      []) as TraceEvent[]),
  ]

  /**
   * Heatmap counters. The trace buffer above is capped, so these are tracked
   * separately: they are what the canvas reads to show how many runs reached
   * each step and where the ones that never finished stopped.
   */
  let nodeVisits: Record<string, number> = {
    ...((args.session.nodeVisits as Record<string, number> | undefined) ?? {}),
  }
  let lastNodeId: string | undefined = args.session.lastNodeId
  let reachedEnd = args.session.reachedEnd ?? false
  let splits = args.session.splits
  let shopReply = args.shopReply

  const record = (event: Omit<TraceEvent, "at"> & { at?: number }) => {
    traceBuffer = appendTrace(traceBuffer, event)
  }

  /** Counts one entry into a node. Called once per step, from the loop head. */
  const countVisit = (nodeId: string) => {
    nodeVisits = { ...nodeVisits, [nodeId]: (nodeVisits[nodeId] ?? 0) + 1 }
    lastNodeId = nodeId
  }

  const flushPatch = async (
    patch: Partial<Doc<"workflowSessions">>,
    event?: Omit<TraceEvent, "at"> & { at?: number }
  ) => {
    if (event) {
      record(event)
    }
    await ctx.db.patch(args.session._id, {
      callStack,
      activeWorkflowId,
      pendingStepIndex: currentStepIndex,
      ...patch,
      executionTrace: traceBuffer,
      nodeVisits,
      lastNodeId,
      reachedEnd,
      splits,
      updatedAt: Date.now(),
    })
  }

  while (true) {
    if (!currentNodeId) {
      if (callStack.length === 0) {
        break
      }

      // The child graph ran out of steps: return to the caller and continue
      // past its Component block.
      const frame = callStack[callStack.length - 1]!
      callStack = callStack.slice(0, -1)

      const parentWorkflow = await ctx.db.get(frame.workflowId)
      const parentDefinition = parentWorkflow
        ? getPublishedDefinition(parentWorkflow)
        : null

      if (!parentDefinition) {
        record({
          level: "error",
          nodeId: frame.returnNodeId,
          title: "Component caller is unavailable",
        })
        break
      }

      currentDefinition = parentDefinition
      nodeMap = getNodeMap(currentDefinition)
      edgesBySource = getEdgesBySource(currentDefinition)
      activeWorkflowId = frame.workflowId

      record({
        level: "info",
        nodeId: frame.returnNodeId,
        title: "Returned from component",
      })

      const returnNode = nodeMap.get(frame.returnNodeId)

      if (isBlockNodeType(asString(returnNode?.type))) {
        // The Component was a step inside a block: carry on with the block.
        currentNodeId = frame.returnNodeId
        currentStepIndex = (frame.returnStepIndex ?? 0) + 1
      } else {
        currentNodeId = getNextNodeId(edgesBySource, frame.returnNodeId)
        currentStepIndex = 0
      }

      continue
    }

    steps += 1

    if (steps > MAX_STEPS_PER_TURN) {
      await saveAssistantMessage(
        ctx,
        args.conversation.threadId,
        shopWords(await wordsFor(ctx, args.conversation))("noAnswerYet")
      )
      await flushPatch(
        {
          status: "ended",
          currentNodeId,
          ...clearWaitState(),
          variables,
          endedAt: Date.now(),
        },
        {
          level: "error",
          nodeId: currentNodeId,
          title: "Loop guard tripped",
          detail: `Stopped after ${MAX_STEPS_PER_TURN} steps.`,
        }
      )
      return { handled: true, assistantMessagesSent: assistantMessagesSent + 1 }
    }

    const node = nodeMap.get(currentNodeId)

    if (!node) {
      await flushPatch(
        {
          status: "ended",
          currentNodeId,
          ...clearWaitState(),
          variables,
          endedAt: Date.now(),
        },
        {
          level: "error",
          nodeId: currentNodeId ?? undefined,
          title: "Missing node",
          detail: `Node ${currentNodeId} was not found in the published definition.`,
        }
      )
      return { handled: true, assistantMessagesSent }
    }

    const nodeData = isRecord(node.data) ? node.data : {}
    const nodeType = asString(node.type).trim()

    // A Block holds an ordered step list and is wired as a single unit; every
    // other node is one step in itself.
    const blockSteps = isBlockNodeType(nodeType)
      ? getBlockSteps(nodeData)
      : null

    if (blockSteps && currentStepIndex >= blockSteps.length) {
      // Ran off the end of the block: leave by the block's own edge.
      currentNodeId = getNextNodeId(edgesBySource, node.id)
      currentStepIndex = 0
      continue
    }

    const blockStep = blockSteps ? blockSteps[currentStepIndex]! : null
    const data = blockStep ? blockStep.data : nodeData
    const type = blockStep
      ? blockStep.type
      : nodeType || asString(data.label).trim().toLowerCase()

    /** Continue inside the block, or follow the node's outgoing edge. */
    const advance = () => {
      if (blockSteps) {
        currentStepIndex += 1
      } else {
        currentNodeId = getNextNodeId(edgesBySource, node.id)
      }
    }

    /**
     * Leave by a named port. Branching steps are always last in a block, so
     * this exits the block rather than continuing inside it.
     */
    const advanceVia = (handle: string) => {
      currentNodeId = getNextNodeId(edgesBySource, node.id, handle)
      currentStepIndex = 0
    }

    // An answer goes back into the step that asked; it is not a new visit.
    if (!shopReply) {
      countVisit(node.id)
      record({
        level: "step",
        nodeId: node.id,
        nodeType: type,
        title: `Enter ${type || "step"}`,
        detail: blockSteps ? `Block step ${currentStepIndex + 1}` : undefined,
      })
    }

    switch (type) {
      case "start": {
        record({
          level: "info",
          nodeId: node.id,
          nodeType: type,
          title: "Workflow started",
        })
        advance()
        break
      }

      case "message": {
        /* Variants are alternates for the same beat, so one of them is picked
           at random each run. The main text counts as the first option. */
        const variants = (Array.isArray(data.variants) ? data.variants : [])
          .map((variant) => asString(variant))
          .filter((variant) => variant.trim())
        const options = [asString(data.text), ...variants].filter((option) =>
          option.trim()
        )
        const chosen =
          options.length > 0
            ? options[Math.floor(Math.random() * options.length)]!
            : ""
        const text = renderTemplate(stripHtml(chosen), variables)

        if (await saveAssistantMessage(ctx, args.conversation.threadId, text)) {
          assistantMessagesSent += 1
        }

        record({
          level: "info",
          nodeId: node.id,
          nodeType: type,
          title: "Sent message",
          detail: text.slice(0, 160) || "(empty)",
        })

        /* "Wait for user input" turns a Message into a listening step: it
           holds the turn and stores the reply, exactly like Listen. */
        if (data.waitForUserInput === true) {
          await flushPatch(
            {
              status: "waiting",
              currentNodeId: node.id,
              pendingNodeId: node.id,
              pendingButtons: [],
              waitingMode: "capture",
              pendingCaptureKey: "last_utterance",
              pendingPrompt: undefined,
              pendingAiNodeId: null,
              variables,
            },
            {
              level: "wait",
              nodeId: node.id,
              nodeType: type,
              title: "Waiting for a reply",
            }
          )

          return { handled: true, assistantMessagesSent }
        }

        advance()
        break
      }

      case "image": {
        const text = formatImageMessage(data, variables)

        if (await saveAssistantMessage(ctx, args.conversation.threadId, text)) {
          assistantMessagesSent += 1
        }

        record({
          level: text ? "info" : "warn",
          nodeId: node.id,
          nodeType: type,
          title: text ? "Sent image" : "Image missing URL",
          detail: text.slice(0, 160) || undefined,
        })
        advance()
        break
      }

      case "setVariable": {
        const entries = getSetEntries(data)

        for (const entry of entries) {
          variables[entry.key] = renderTemplate(entry.value, variables)
          record({
            level: "info",
            nodeId: node.id,
            nodeType: type,
            title: `Set ${entry.key}`,
            detail: variables[entry.key] || "(empty)",
          })
        }

        if (entries.length === 0) {
          record({
            level: "warn",
            nodeId: node.id,
            nodeType: type,
            title: "Set has nothing to write",
          })
        }

        advance()
        break
      }

      case "condition": {
        const match = evaluateConditionPaths(data, variables)

        if (!match) {
          /* No path matched and no Else is configured, so there is nowhere
             to go. Stopping here beats falling through a wire that the
             author never drew. */
          record({
            level: "warn",
            nodeId: node.id,
            nodeType: type,
            title: "No path matched",
            detail: "Add an else path to catch runs that match nothing.",
          })
          currentNodeId = null
          currentStepIndex = 0
          break
        }

        record({
          level: "branch",
          nodeId: node.id,
          nodeType: type,
          title: `Branch → ${match.label}`,
        })
        advanceVia(match.handle)
        break
      }

      case "buttons":
      case "card": {
        const buttons = normalizeButtons(data.buttons)

        if (type === "card") {
          const cardText = formatCardMessage(data, variables)
          if (
            await saveAssistantMessage(
              ctx,
              args.conversation.threadId,
              cardText
            )
          ) {
            assistantMessagesSent += 1
          }
          record({
            level: "info",
            nodeId: node.id,
            nodeType: type,
            title: "Showed card",
            detail: asString(data.title) || undefined,
          })
        }

        if (buttons.length === 0) {
          advance()
          break
        }

        await flushPatch(
          {
            status: "waiting",
            currentNodeId: node.id,
            pendingNodeId: node.id,
            pendingButtons: buttons,
            waitingMode: "buttons",
            pendingCaptureKey: undefined,
            pendingPrompt: undefined,
            pendingAiNodeId: null,
            variables,
          },
          {
            level: "wait",
            nodeId: node.id,
            nodeType: type,
            title: "Waiting for button",
            detail: buttons.map((button) => button.label).join(" · "),
          }
        )

        return { handled: true, assistantMessagesSent }
      }

      case "choice": {
        const choices = normalizeButtons(data.choices ?? data.buttons)
        const prompt = renderTemplate(
          stripHtml(asString(data.prompt)),
          variables
        )

        if (
          prompt &&
          (await saveAssistantMessage(ctx, args.conversation.threadId, prompt))
        ) {
          assistantMessagesSent += 1
        }

        if (choices.length === 0) {
          advance()
          break
        }

        await flushPatch(
          {
            status: "waiting",
            currentNodeId: node.id,
            pendingNodeId: node.id,
            pendingButtons: choices,
            waitingMode: "choice",
            pendingCaptureKey: getCaptureVariableKey(data),
            pendingPrompt: prompt || undefined,
            pendingAiNodeId: null,
            variables,
          },
          {
            level: "wait",
            nodeId: node.id,
            nodeType: type,
            title: "Waiting for choice",
            detail: choices.map((choice) => choice.label).join(" · "),
          }
        )

        return { handled: true, assistantMessagesSent }
      }

      case "capture": {
        const prompt = renderTemplate(
          stripHtml(asString(data.prompt)),
          variables
        )

        if (
          prompt &&
          (await saveAssistantMessage(ctx, args.conversation.threadId, prompt))
        ) {
          assistantMessagesSent += 1
        }

        await flushPatch(
          {
            status: "waiting",
            currentNodeId: node.id,
            pendingNodeId: node.id,
            pendingButtons: [],
            waitingMode: "capture",
            pendingCaptureKey: getCaptureVariableKey(data),
            pendingPrompt: prompt || undefined,
            pendingAiNodeId: null,
            variables,
          },
          {
            level: "wait",
            nodeId: node.id,
            nodeType: type,
            title: "Waiting for text capture",
            detail: `Stores into {{${getCaptureVariableKey(data)}}}`,
          }
        )

        return { handled: true, assistantMessagesSent }
      }

      case "listen": {
        const captureKey = asString(data.variableKey).trim() || "last_utterance"

        await flushPatch(
          {
            status: "waiting",
            currentNodeId: node.id,
            pendingNodeId: node.id,
            pendingButtons: [],
            waitingMode: "capture",
            pendingCaptureKey: captureKey,
            pendingPrompt: undefined,
            pendingAiNodeId: null,
            variables,
          },
          {
            level: "wait",
            nodeId: node.id,
            nodeType: type,
            title: "Listening for a reply",
            detail: `Stores into {{${captureKey}}}`,
          }
        )

        return { handled: true, assistantMessagesSent }
      }

      case "products":
      case "order": {
        const turn = await runShopStep(ctx, args.conversation, {
          organizationId: args.conversation.organizationId,
          type,
          data,
          variables,
          language: await wordsFor(ctx, args.conversation),
          wired: (edgesBySource.get(node.id) ?? []).map(
            (edge) => edge.sourceHandle ?? ""
          ),
          ...shopReply,
        })

        shopReply = undefined
        variables = turn.variables

        for (const message of turn.messages) {
          if (
            await saveAssistantMessage(
              ctx,
              args.conversation.threadId,
              inLines(message)
            )
          ) {
            assistantMessagesSent += 1
          }
        }

        if (turn.ordered) {
          await orderSplits(ctx, splits)
        }

        if (turn.needsPerson) {
          await flushPatch(
            {
              status: "ended",
              currentNodeId: node.id,
              ...clearWaitState(),
              variables,
              endedAt: Date.now(),
            },
            {
              level: "warn",
              nodeId: node.id,
              nodeType: type,
              title: "Handoff to human",
              detail: turn.note,
            }
          )
          await ctx.runMutation(internal.system.conversations.escalate, {
            threadId: args.conversation.threadId,
          })
          return { handled: true, assistantMessagesSent }
        }

        if (turn.waiting) {
          const { buttons, state } = turn.waiting

          await flushPatch(
            {
              status: "waiting",
              currentNodeId: node.id,
              pendingNodeId: node.id,
              pendingButtons: buttons,
              waitingMode: buttons.length > 0 ? "buttons" : "capture",
              pendingCaptureKey: undefined,
              pendingPrompt: undefined,
              pendingAiNodeId: null,
              shopStep: state,
              variables,
            },
            {
              level: "wait",
              nodeId: node.id,
              nodeType: type,
              title:
                type === "products"
                  ? "Waiting for a product"
                  : "Taking the order",
              detail: turn.note,
            }
          )
          return { handled: true, assistantMessagesSent }
        }

        record({
          level: "branch",
          nodeId: node.id,
          nodeType: type,
          title: `Branch → ${turn.exit}`,
          detail: turn.note,
        })
        advanceVia(turn.exit ?? "")
        break
      }

      case "wait": {
        const unansweredWaits = args.session.unansweredWaits ?? 0

        // A loop of waits must not keep writing to somebody who left.
        if (unansweredWaits >= MAX_UNANSWERED_WAITS) {
          record({
            level: "warn",
            nodeId: node.id,
            nodeType: type,
            title: "Stopped waiting",
            detail: "The customer has not answered several times in a row.",
          })
          currentNodeId = null
          currentStepIndex = 0
          break
        }

        const startedAt = Date.now()
        const until = startedAt + waitMs(data)
        const contact: Doc<"contactSessions"> | null = await ctx.db.get(
          args.conversation.contactSessionId
        )
        const openUntil = until + OPEN_AFTER_WAIT_MS

        // Otherwise the chat has closed on the customer before the flow goes
        // on, and nobody ever sees what it wrote.
        if (contact && contact.expiresAt < openUntil) {
          await ctx.db.patch(contact._id, { expiresAt: openUntil })
        }

        const jobId = await ctx.scheduler.runAt(
          until,
          internal.system.workflowWaits.wake,
          { sessionId: args.session._id, until }
        )
        const overTarget = getNextNodeId(edgesBySource, node.id, WAIT_OVER_PORT)
        const wroteTarget = getNextNodeId(
          edgesBySource,
          node.id,
          CUSTOMER_WROTE_PORT
        )

        await flushPatch(
          {
            status: "waiting",
            currentNodeId: node.id,
            ...clearWaitState(),
            pendingNodeId: node.id,
            wait: {
              nodeId: node.id,
              startedAt,
              until,
              jobId,
              ...(overTarget ? { overTarget } : {}),
              ...(wroteTarget ? { wroteTarget } : {}),
            },
            variables,
          },
          {
            level: "wait",
            nodeId: node.id,
            nodeType: type,
            title: "Waiting",
            detail: `Until ${new Date(until).toISOString()}`,
          }
        )
        return { handled: true, assistantMessagesSent }
      }

      case "split": {
        const taken = await takeSplitPath(ctx, {
          organizationId: args.conversation.organizationId,
          workflowId: activeWorkflowId,
          splitId: blockStep?.id || node.id,
          contactSessionId: args.conversation.contactSessionId,
          paths: readSplitPaths(data),
        })

        if (!taken) {
          record({
            level: "warn",
            nodeId: node.id,
            nodeType: type,
            title: "Split has no paths",
          })
          currentNodeId = null
          currentStepIndex = 0
          break
        }

        splits = Array.from(new Set([...(splits ?? []), taken.splitRowId]))
        record({
          level: "branch",
          nodeId: node.id,
          nodeType: type,
          title: `Branch → ${taken.path.name || taken.path.id}`,
        })
        advanceVia(taken.path.id)
        break
      }

      case "callForward": {
        // The author's own words, or nothing: a canned English line would
        // land in the middle of an Uzbek or Russian conversation.
        const message = renderTemplate(
          stripHtml(asString(data.description)),
          variables
        )

        if (
          await saveAssistantMessage(ctx, args.conversation.threadId, message)
        ) {
          assistantMessagesSent += 1
        }

        await finishSplits(ctx, splits)
        await flushPatch(
          {
            status: "ended",
            currentNodeId: node.id,
            ...clearWaitState(),
            variables,
            endedAt: Date.now(),
          },
          {
            level: "warn",
            nodeId: node.id,
            nodeType: type,
            title: "Handoff to human",
            detail: message,
          }
        )
        await ctx.runMutation(internal.system.conversations.escalate, {
          threadId: args.conversation.threadId,
        })
        return { handled: true, assistantMessagesSent }
      }

      case "end": {
        // The one exit that counts as the flow completing; everything else
        // that stops a run is a drop-off as far as the heatmap is concerned.
        reachedEnd = true
        await finishSplits(ctx, splits)
        // The goodbye is whatever the author wrote — `message`, or the
        // `description` older and AI-drafted End steps kept it in. Nothing is
        // sent when it is empty: an English "Conversation ended." used to
        // close every Uzbek and Russian conversation that had no goodbye.
        const endMessage = renderTemplate(
          stripHtml(
            typeof data.message === "string" && data.message.trim()
              ? data.message
              : typeof data.message === "string"
                ? ""
                : asString(data.description)
          ),
          variables
        )

        if (
          await saveAssistantMessage(
            ctx,
            args.conversation.threadId,
            endMessage
          )
        ) {
          assistantMessagesSent += 1
        }

        await flushPatch(
          {
            status: "ended",
            currentNodeId: node.id,
            ...clearWaitState(),
            variables,
            endedAt: Date.now(),
          },
          {
            level: "done",
            nodeId: node.id,
            nodeType: type,
            title: "Conversation ended",
            detail: endMessage || undefined,
          }
        )
        await markConversationResolvedByWorkflow(ctx, args.conversation)
        return { handled: true, assistantMessagesSent }
      }

      case "carousel": {
        const text = formatCarouselMessage(data, variables)
        const buttons = getCarouselButtons(data)

        if (await saveAssistantMessage(ctx, args.conversation.threadId, text)) {
          assistantMessagesSent += 1
        }

        record({
          level: "info",
          nodeId: node.id,
          nodeType: type,
          title: "Showed carousel",
          detail: `${(Array.isArray(data.cards) ? data.cards : []).length} card(s)`,
        })

        if (buttons.length === 0) {
          advance()
          break
        }

        await flushPatch(
          {
            status: "waiting",
            currentNodeId: node.id,
            pendingNodeId: node.id,
            pendingButtons: buttons,
            waitingMode: "buttons",
            pendingCaptureKey: undefined,
            pendingPrompt: undefined,
            pendingAiNodeId: null,
            variables,
          },
          {
            level: "wait",
            nodeId: node.id,
            nodeType: type,
            title: "Waiting for carousel button",
            detail: buttons
              .map((button: { label: string }) => button.label)
              .join(" · "),
          }
        )

        return { handled: true, assistantMessagesSent }
      }

      case "customAction": {
        const actionName =
          renderTemplate(asString(data.actionName), variables).trim() ||
          "custom_action"
        const rawPayload = renderTemplate(asString(data.payload), variables)

        let payload: unknown = rawPayload

        if (rawPayload.trim()) {
          try {
            payload = JSON.parse(rawPayload)
          } catch {
            // Not JSON — forward the interpolated string as-is.
          }
        } else {
          payload = {}
        }

        await ctx.runMutation(
          (internal as any).system.integrationWebhooks.dispatchEvent,
          {
            organizationId: args.conversation.organizationId,
            eventType: "workflow.action",
            payload: {
              action: actionName,
              data: payload,
              conversationId: args.conversation._id,
              threadId: args.conversation.threadId,
              nodeId: node.id,
            },
          }
        )

        record({
          level: "info",
          nodeId: node.id,
          nodeType: type,
          title: `Dispatched ${actionName}`,
          detail: rawPayload.slice(0, 160) || undefined,
        })

        advance()
        break
      }

      case "component": {
        const targetId = asString(data.workflowId).trim()
        const componentFailure = (detail: string) => {
          record({
            level: "error",
            nodeId: node.id,
            nodeType: type,
            title: "Component skipped",
            detail,
          })
        }

        if (!targetId) {
          componentFailure("No workflow is selected for this component.")
          advance()
          break
        }

        if (callStack.length >= MAX_COMPONENT_DEPTH) {
          componentFailure(
            `Component nesting is capped at ${MAX_COMPONENT_DEPTH} levels.`
          )
          advance()
          break
        }

        const wouldRecurse =
          targetId === activeWorkflowId ||
          callStack.some((frame) => frame.workflowId === targetId)

        if (wouldRecurse) {
          componentFailure("That component is already running (recursion).")
          advance()
          break
        }

        const childWorkflow = await ctx.db.get(targetId as Id<"workflows">)

        if (
          !childWorkflow ||
          childWorkflow.organizationId !== args.conversation.organizationId
        ) {
          componentFailure("That component workflow no longer exists.")
          advance()
          break
        }

        const childDefinition = getPublishedDefinition(childWorkflow)

        if (!childDefinition) {
          componentFailure(
            `"${childWorkflow.name}" has never been published, so it has no runnable version.`
          )
          advance()
          break
        }

        const childStartId = getStartNodeId(childDefinition)

        if (!childStartId) {
          componentFailure(`"${childWorkflow.name}" has no Start block.`)
          advance()
          break
        }

        // Inputs are plain variable assignments: the child shares the parent's
        // variable scope, which keeps {{templates}} working across the call.
        const inputs = Array.isArray(data.inputs) ? data.inputs : []

        for (const input of inputs) {
          if (!isRecord(input)) {
            continue
          }

          const name = asString(input.name).trim()

          if (name) {
            variables[name] = renderTemplate(asString(input.value), variables)
          }
        }

        callStack = [
          ...callStack,
          {
            workflowId: activeWorkflowId,
            returnNodeId: node.id,
            returnStepIndex: currentStepIndex,
          },
        ]
        activeWorkflowId = childWorkflow._id
        currentDefinition = childDefinition
        nodeMap = getNodeMap(currentDefinition)
        edgesBySource = getEdgesBySource(currentDefinition)

        record({
          level: "info",
          nodeId: node.id,
          nodeType: type,
          title: `Entering component ${childWorkflow.name}`,
        })

        currentNodeId = childStartId
        break
      }

      /* Integration and MCP are the same move as Tool: run one named
         assistant tool and branch on whether it succeeded. Only the label
         in the trace differs, so they share the step handler. */
      case "integration":
      case "mcp":
      case "tool": {
        await flushPatch(
          {
            status: "active",
            currentNodeId: node.id,
            ...clearWaitState(),
            pendingApiNodeId: node.id,
            pendingActionKind: "tool",
            variables,
          },
          {
            level: "step",
            nodeId: node.id,
            nodeType: type,
            title:
              type === "mcp"
                ? "Running MCP tool"
                : type === "integration"
                  ? "Running integration"
                  : "Running tool",
            detail: asString(data.toolName) || undefined,
          }
        )

        await ctx.scheduler.runAfter(
          0,
          internal.system.workflowToolSteps.runNode,
          {
            sessionId: args.session._id,
            conversationId: args.conversation._id,
            nodeId: node.id,
          }
        )

        return { handled: true, assistantMessagesSent, awaitingAi: true }
      }

      case "function":
      case "javascript": {
        await flushPatch(
          {
            status: "active",
            currentNodeId: node.id,
            ...clearWaitState(),
            pendingApiNodeId: node.id,
            pendingActionKind: type === "function" ? "function" : "javascript",
            variables,
          },
          {
            level: "step",
            nodeId: node.id,
            nodeType: type,
            title:
              type === "function" ? "Running function" : "Running JavaScript",
          }
        )

        await ctx.scheduler.runAfter(
          0,
          internal.system.workflowJsSteps.runNode,
          {
            sessionId: args.session._id,
            conversationId: args.conversation._id,
            nodeId: node.id,
          }
        )

        return { handled: true, assistantMessagesSent, awaitingAi: true }
      }

      case "api": {
        await flushPatch(
          {
            status: "active",
            currentNodeId: node.id,
            ...clearWaitState(),
            pendingApiNodeId: node.id,
            pendingActionKind: "api",
            variables,
          },
          {
            level: "step",
            nodeId: node.id,
            nodeType: type,
            title: "Calling API",
            detail: asString(data.url) || undefined,
          }
        )

        await ctx.scheduler.runAfter(
          0,
          internal.system.workflowApiSteps.runNode,
          {
            sessionId: args.session._id,
            conversationId: args.conversation._id,
            nodeId: node.id,
          }
        )

        return { handled: true, assistantMessagesSent, awaitingAi: true }
      }

      default: {
        if (isAiNodeType(type)) {
          const talksFirst = asBoolean(data.talksFirst, true)

          if (
            (type === "playbook" ||
              type === "agent" ||
              type === "crew" ||
              type === "operator") &&
            !talksFirst &&
            !variables.__aiTurnReady
          ) {
            await flushPatch(
              {
                status: "waiting",
                currentNodeId: node.id,
                pendingNodeId: node.id,
                pendingButtons: [],
                waitingMode: "ai_turn",
                pendingCaptureKey: "lastInput",
                pendingPrompt: undefined,
                pendingAiNodeId: null,
                variables,
              },
              {
                level: "wait",
                nodeId: node.id,
                nodeType: type,
                title: "Waiting for user before AI turn",
              }
            )
            return { handled: true, assistantMessagesSent }
          }

          const { __aiTurnReady: _ready, ...cleanVariables } = variables
          variables = cleanVariables

          await flushPatch(
            {
              status: "active",
              currentNodeId: node.id,
              ...clearWaitState(),
              pendingAiNodeId: node.id,
              variables,
            },
            {
              level: "ai",
              nodeId: node.id,
              nodeType: type,
              title: `Scheduling ${type}`,
            }
          )

          await ctx.scheduler.runAfter(
            0,
            internal.system.workflowAiSteps.runNode,
            {
              sessionId: args.session._id,
              conversationId: args.conversation._id,
              nodeId: node.id,
            }
          )

          return {
            handled: true,
            assistantMessagesSent,
            awaitingAi: true,
          }
        }

        await saveAssistantMessage(
          ctx,
          args.conversation.threadId,
          shopWords(await wordsFor(ctx, args.conversation))("noAnswerYet")
        )
        await flushPatch(
          {
            status: "ended",
            currentNodeId: node.id,
            ...clearWaitState(),
            variables,
            endedAt: Date.now(),
          },
          {
            level: "error",
            nodeId: node.id,
            nodeType: type,
            title: "Unsupported step",
            detail: type,
          }
        )
        await ctx.runMutation(internal.system.conversations.escalate, {
          threadId: args.conversation.threadId,
        })
        return {
          handled: true,
          assistantMessagesSent: assistantMessagesSent + 1,
        }
      }
    }
  }

  await flushPatch(
    {
      status: "ended",
      currentNodeId: null,
      ...clearWaitState(),
      variables,
      endedAt: Date.now(),
    },
    {
      level: "done",
      title: "Run finished",
      detail: "No more connected steps.",
    }
  )

  return { handled: true, assistantMessagesSent }
}

export const startForConversation = internalMutation({
  args: {
    conversationId: v.id("conversations"),
  },
  returns: v.object({
    started: v.boolean(),
    sessionId: v.optional(v.id("workflowSessions")),
    assistantMessagesSent: v.optional(v.number()),
  }),
  handler: async (ctx, args) => {
    const conversation = await ctx.db.get(args.conversationId)

    if (!conversation) {
      throw new ConvexError({
        code: "NOT_FOUND",
        message: "Conversation not found",
      })
    }

    const workflow = await getActiveWorkflow(ctx, conversation.organizationId)
    const definition = workflow ? getPublishedDefinition(workflow) : null

    if (!workflow || !definition) {
      return { started: false }
    }

    const existingSession = await ctx.db
      .query("workflowSessions")
      .withIndex("by_conversation_id", (q) =>
        q.eq("conversationId", conversation._id)
      )
      .unique()

    if (existingSession) {
      return { started: true, sessionId: existingSession._id }
    }

    const now = Date.now()
    const sessionId = await ctx.db.insert("workflowSessions", {
      organizationId: conversation.organizationId,
      workflowId: workflow._id,
      conversationId: conversation._id,
      contactSessionId: conversation.contactSessionId,
      status: "active",
      currentNodeId: null,
      pendingNodeId: null,
      pendingButtons: [],
      waitingMode: undefined,
      pendingCaptureKey: undefined,
      pendingPrompt: undefined,
      pendingAiNodeId: null,
      variables: {},
      startedAt: now,
      updatedAt: now,
    })
    const session = (await ctx.db.get(sessionId))!
    const result = await executeFromNode(ctx, {
      conversation,
      session,
      definition,
      startNodeId: getStartNodeId(definition),
      variables: {},
    })

    return {
      started: true,
      sessionId,
      assistantMessagesSent: result.assistantMessagesSent,
    }
  },
})

export const continueAfterAi = internalMutation({
  args: {
    sessionId: v.id("workflowSessions"),
    conversationId: v.id("conversations"),
    nodeId: v.string(),
    assistantText: v.string(),
    outputVariable: v.optional(v.string()),
    /** When assistantText is empty, still store this into the output variable. */
    outputValue: v.optional(v.string()),
    /** Exit port an Agent node chose; routes like any other branch handle. */
    exitHandle: v.optional(v.string()),
    /** Values an Agent turn collected from the user. */
    collectedVariables: v.optional(v.any()),
    /** Extra assistant messages an exit condition sends before it routes. */
    extraMessages: v.optional(v.array(v.string())),
    /** Quick replies an Agent offered, shown while it waits. */
    pendingButtons: v.optional(
      v.array(v.object({ id: v.string(), label: v.string() }))
    ),
    /**
     * What the step decided. "wait" keeps the turn with the same node until
     * the user speaks again, the way an Agent holds a conversation.
     */
    outcome: v.optional(
      v.union(
        v.literal("continue"),
        v.literal("wait"),
        v.literal("end"),
        v.literal("callForward")
      )
    ),
  },
  returns: v.object({
    handled: v.boolean(),
    assistantMessagesSent: v.number(),
  }),
  handler: async (ctx, args) => {
    const conversation = await ctx.db.get(args.conversationId)
    const session = await ctx.db.get(args.sessionId)

    if (!conversation || !session || session.status === "ended") {
      return { handled: false, assistantMessagesSent: 0 }
    }

    if (session.pendingAiNodeId && session.pendingAiNodeId !== args.nodeId) {
      return { handled: false, assistantMessagesSent: 0 }
    }

    const workflow = await ctx.db.get(session.workflowId)
    const definition = await getActiveDefinition(ctx, session)

    if (!workflow || !definition) {
      return { handled: false, assistantMessagesSent: 0 }
    }

    let assistantMessagesSent = 0
    const text = args.assistantText.trim()
    const storedValue = (args.outputValue ?? args.assistantText).trim()

    if (text) {
      if (await saveAssistantMessage(ctx, conversation.threadId, text)) {
        assistantMessagesSent += 1
      }
    }

    const variables = {
      ...((isRecord(session.variables)
        ? session.variables
        : {}) as RuntimeVariables),
      ...((isRecord(args.collectedVariables)
        ? args.collectedVariables
        : {}) as RuntimeVariables),
    }

    for (const message of args.extraMessages ?? []) {
      const trimmed = message.trim()

      if (
        trimmed &&
        (await saveAssistantMessage(ctx, conversation.threadId, trimmed))
      ) {
        assistantMessagesSent += 1
      }
    }

    if (args.outputVariable?.trim() && storedValue) {
      variables[args.outputVariable.trim()] = storedValue
    }

    if (storedValue) {
      variables.lastAiResponse = storedValue
    }

    const outcome = args.outcome ?? "continue"

    // The agent asked another question: hold the turn on the same node and
    // wait for the user, exactly as an unanswered Capture would.
    if (outcome === "wait") {
      await patchSession(
        ctx,
        session._id,
        {
          status: "waiting",
          currentNodeId: args.nodeId,
          pendingNodeId: args.nodeId,
          pendingButtons: args.pendingButtons ?? [],
          waitingMode: "ai_turn",
          pendingCaptureKey: "lastInput",
          pendingPrompt: undefined,
          pendingAiNodeId: null,
          variables,
        },
        {
          level: "wait",
          nodeId: args.nodeId,
          title: "Agent is waiting for the user",
        }
      )

      if (assistantMessagesSent > 0) {
        await ctx.runMutation(
          internal.system.conversations.touchAssistantMessage,
          {
            conversationId: conversation._id,
            timestamp: Date.now(),
          }
        )
      }

      return { handled: true, assistantMessagesSent }
    }

    if (outcome === "end" || outcome === "callForward") {
      await patchSession(
        ctx,
        session._id,
        {
          status: "ended",
          ...clearWaitState(),
          variables,
        },
        {
          level: outcome === "end" ? "done" : "warn",
          nodeId: args.nodeId,
          title:
            outcome === "end"
              ? "Agent ended the conversation"
              : "Agent handed off to a human",
        }
      )

      if (outcome === "callForward") {
        await ctx.runMutation(internal.system.conversations.escalate, {
          threadId: conversation.threadId,
        })
      }

      if (assistantMessagesSent > 0) {
        await ctx.runMutation(
          internal.system.conversations.touchAssistantMessage,
          {
            conversationId: conversation._id,
            timestamp: Date.now(),
          }
        )
      }

      return { handled: true, assistantMessagesSent }
    }

    const aiNode = getNodeMap(definition).get(args.nodeId)
    const aiInBlock = isBlockNodeType(asString(aiNode?.type))
    const exitHandle = args.exitHandle?.trim() || undefined
    // A plain AI step never branches, so inside a block the run continues with
    // the next step. An agent that took an exit leaves through that port.
    const aiContinuesInBlock = aiInBlock && !exitHandle
    const nextNodeId = aiContinuesInBlock
      ? args.nodeId
      : getNextNodeId(getEdgesBySource(definition), args.nodeId, exitHandle)
    const nextStepIndex = aiContinuesInBlock
      ? (session.pendingStepIndex ?? 0) + 1
      : 0

    await patchSession(
      ctx,
      session._id,
      {
        status: "active",
        ...clearWaitState(),
        variables,
      },
      {
        level: "ai",
        nodeId: args.nodeId,
        title: "AI step completed",
        detail: storedValue.slice(0, 160) || "(no text)",
      }
    )

    const updatedSession = (await ctx.db.get(session._id))!
    const result = await executeFromNode(ctx, {
      conversation,
      session: updatedSession,
      definition,
      startNodeId: nextNodeId,
      startStepIndex: nextStepIndex,
      variables,
    })

    if (assistantMessagesSent + result.assistantMessagesSent > 0) {
      await ctx.runMutation(
        internal.system.conversations.touchAssistantMessage,
        {
          conversationId: conversation._id,
          timestamp: Date.now(),
        }
      )
    }

    return {
      handled: true,
      assistantMessagesSent:
        assistantMessagesSent + result.assistantMessagesSent,
    }
  },
})

/** Stops a Wait for good, with the reason in the run's history. */
export const endWait = async (
  ctx: any,
  session: Doc<"workflowSessions">,
  reason: string
) => {
  if (!session.wait) {
    return
  }

  await ctx.scheduler.cancel(session.wait.jobId)
  await patchSession(
    ctx,
    session._id,
    { status: "ended", ...clearWaitState(), endedAt: Date.now() },
    {
      level: "info",
      nodeId: session.wait.nodeId,
      nodeType: "wait",
      title: "Stopped waiting",
      detail: reason,
    }
  )
}

/**
 * A product card's button only says "Choose". The chat keeps the product's
 * name instead, so the team can read what was chosen.
 */
const tappedProductName = async (
  ctx: any,
  conversation: Doc<"conversations">,
  args: { prompt: string; workflowButtonId?: string }
) => {
  const productId = args.workflowButtonId?.startsWith(PICK_PREFIX)
    ? ctx.db.normalizeId(
        "products",
        args.workflowButtonId.slice(PICK_PREFIX.length)
      )
    : null
  const product: Doc<"products"> | null = productId
    ? await ctx.db.get(productId)
    : null

  return product?.organizationId === conversation.organizationId
    ? product.name
    : args.prompt.trim()
}

export const handleUserMessage = internalMutation({
  args: {
    threadId: v.string(),
    prompt: v.string(),
    contactSessionId: v.id("contactSessions"),
    workflowButtonId: v.optional(v.string()),
    attachmentIds: v.optional(v.array(v.id("chatAttachments"))),
  },
  returns: v.object({
    handled: v.boolean(),
  }),
  handler: async (ctx, args) => {
    const conversation = await ctx.db
      .query("conversations")
      .withIndex("by_thread_id", (q) => q.eq("threadId", args.threadId))
      .unique()

    if (!conversation) {
      return { handled: false }
    }

    const session = await ctx.db
      .query("workflowSessions")
      .withIndex("by_conversation_id", (q) =>
        q.eq("conversationId", conversation._id)
      )
      .unique()

    if (!session) {
      return { handled: false }
    }

    // A person has this chat now: the message is for them, and the flow must
    // neither answer it nor start again from the top.
    if (
      conversation.status === "escalated" &&
      conversation.source === "workflow"
    ) {
      const messageId = await saveUserMessage(
        ctx,
        conversation.threadId,
        args.prompt.trim()
      )
      await bindAttachments(ctx, {
        conversationId: conversation._id,
        contactSessionId: args.contactSessionId,
        attachmentIds: args.attachmentIds,
        messageId,
      })
      await endWait(ctx, session, "A person took over")
      await ctx.runMutation(
        internal.system.conversations.touchCustomerMessage,
        { conversationId: conversation._id, timestamp: Date.now() }
      )
      return { handled: true }
    }

    // The second of two quick taps on "Yes": the first one placed the order.
    if (args.workflowButtonId?.startsWith(ORDER_PREFIX) && !session.shopStep) {
      return { handled: true }
    }

    // A finished workflow conversation never falls through to the generic
    // assistant — the next message runs the flow again from its Start node.
    if (session.status === "ended") {
      if (conversation.source !== "workflow") {
        return { handled: false }
      }

      const restartWorkflow = await getActiveWorkflow(
        ctx,
        conversation.organizationId
      )
      const restartDefinition = restartWorkflow
        ? getPublishedDefinition(restartWorkflow)
        : null

      if (!restartWorkflow || !restartDefinition) {
        return { handled: false }
      }

      const restartedAt = Date.now()
      const restartMessageId = await saveUserMessage(
        ctx,
        conversation.threadId,
        args.prompt.trim()
      )
      await bindAttachments(ctx, {
        conversationId: conversation._id,
        contactSessionId: args.contactSessionId,
        attachmentIds: args.attachmentIds,
        messageId: restartMessageId,
      })
      await patchSession(
        ctx,
        session._id,
        {
          workflowId: restartWorkflow._id,
          status: "active",
          ...clearWaitState(),
          variables: {},
          unansweredWaits: undefined,
          startedAt: restartedAt,
          endedAt: undefined,
        },
        {
          level: "info",
          title: "Workflow restarted",
          detail: "The visitor spoke again after the flow ended.",
        }
      )

      const restarted = (await ctx.db.get(session._id))!
      await executeFromNode(ctx, {
        conversation,
        session: restarted,
        definition: restartDefinition,
        startNodeId: getStartNodeId(restartDefinition),
        variables: {},
      })

      return { handled: true }
    }

    // An out-of-band step is still running — ignore concurrent user messages.
    if (session.pendingAiNodeId || session.pendingApiNodeId) {
      return { handled: true }
    }

    const workflow = await ctx.db.get(session.workflowId)
    const definition = await getActiveDefinition(ctx, session)

    if (!workflow || !definition) {
      return { handled: false }
    }

    const now = Date.now()
    const prompt = await tappedProductName(ctx, conversation, args)
    const waitingMode = session.waitingMode
    const pendingButtons = session.pendingButtons ?? []

    const userMessageId = await saveUserMessage(
      ctx,
      conversation.threadId,
      prompt
    )
    await bindAttachments(ctx, {
      conversationId: conversation._id,
      contactSessionId: args.contactSessionId,
      attachmentIds: args.attachmentIds,
      messageId: userMessageId,
    })

    const leaveToPerson = async (reason: "noAnswerYet" | "personHelps") => {
      await saveAssistantMessage(
        ctx,
        conversation.threadId,
        shopWords(await wordsFor(ctx, conversation))(reason)
      )
      await patchSession(ctx, session._id, {
        status: "ended",
        ...clearWaitState(),
        endedAt: now,
      })
      await ctx.runMutation(internal.system.conversations.escalate, {
        threadId: conversation.threadId,
      })
      await ctx.runMutation(
        internal.system.conversations.touchCustomerMessage,
        {
          conversationId: conversation._id,
          timestamp: now,
        }
      )
      await ctx.runMutation(
        internal.system.conversations.touchAssistantMessage,
        {
          conversationId: conversation._id,
          timestamp: now,
        }
      )
      return { handled: true }
    }

    if (session.status !== "waiting" || !session.pendingNodeId) {
      return await leaveToPerson("noAnswerYet")
    }

    const baseVariables: RuntimeVariables = {
      ...((isRecord(session.variables)
        ? session.variables
        : {}) as RuntimeVariables),
      lastUserMessage: prompt,
      lastInput: prompt,
    }

    let variables: RuntimeVariables = baseVariables
    let nextNodeId: string | null = null
    let nextStepIndex = 0
    const edgesBySource = getEdgesBySource(definition)
    const pendingNode = getNodeMap(definition).get(session.pendingNodeId)
    const pendingNodeData = isRecord(pendingNode?.data)
      ? pendingNode!.data!
      : {}
    // Inside a block the waiting step is the one that owns the pending state.
    const pendingBlockStep = isBlockNodeType(asString(pendingNode?.type))
      ? getBlockSteps(pendingNodeData)[session.pendingStepIndex ?? 0]
      : undefined
    const pendingData = pendingBlockStep?.data ?? pendingNodeData

    const pendingInBlock = isBlockNodeType(asString(pendingNode?.type))

    let shopReply: { state: unknown; reply: StepReply } | undefined

    if (session.wait) {
      const { wait } = session

      await ctx.scheduler.cancel(wait.jobId)
      // Writing first is also a reason to carry on, so a flow with no path of
      // its own for that goes on as if the time had passed.
      nextNodeId = pendingNode
        ? (getNextNodeId(
            edgesBySource,
            session.pendingNodeId,
            CUSTOMER_WROTE_PORT
          ) ??
          getNextNodeId(edgesBySource, session.pendingNodeId, WAIT_OVER_PORT))
        : (wait.wroteTarget ?? wait.overTarget ?? null)
    } else if (session.shopStep) {
      nextNodeId = session.pendingNodeId
      nextStepIndex = session.pendingStepIndex ?? 0
      shopReply = {
        state: session.shopStep,
        reply: {
          text: prompt,
          ...(args.workflowButtonId ? { buttonId: args.workflowButtonId } : {}),
        },
      }
    } else if (waitingMode === "capture" || waitingMode === "ai_turn") {
      const key =
        session.pendingCaptureKey?.trim() || getCaptureVariableKey(pendingData)
      const phone =
        waitingMode === "capture" && pendingData.expects === "phone"
          ? usablePhone(prompt)
          : undefined

      if (phone === null) {
        const tries = Number(baseVariables.__phoneTries ?? 0) + 1

        if (tries >= MAX_PHONE_TRIES) {
          return await leaveToPerson("personHelps")
        }

        await saveAssistantMessage(
          ctx,
          conversation.threadId,
          shopWords(await wordsFor(ctx, conversation))("wrongPhone")
        )
        await patchSession(ctx, session._id, {
          variables: { ...baseVariables, __phoneTries: String(tries) },
        })
        await ctx.runMutation(
          internal.system.conversations.touchCustomerMessage,
          { conversationId: conversation._id, timestamp: now }
        )
        await ctx.runMutation(
          internal.system.conversations.touchAssistantMessage,
          { conversationId: conversation._id, timestamp: now }
        )
        return { handled: true }
      }

      variables = {
        ...baseVariables,
        [key]: phone ?? prompt,
        ...(phone ? { __phoneTries: "0" } : {}),
        ...(waitingMode === "ai_turn" ? { __aiTurnReady: "1" } : {}),
      }

      if (waitingMode === "ai_turn") {
        // Re-enter the same AI step now that the user has spoken.
        nextNodeId = session.pendingNodeId
        nextStepIndex = session.pendingStepIndex ?? 0
      } else if (pendingInBlock) {
        // Capture is not terminal: carry on with the next step of the block.
        nextNodeId = session.pendingNodeId
        nextStepIndex = (session.pendingStepIndex ?? 0) + 1
      } else {
        nextNodeId = getNextNodeId(edgesBySource, session.pendingNodeId)
      }
    } else if (waitingMode === "choice") {
      const choices = normalizeButtons(pendingData.choices ?? pendingButtons)
      const selected = matchChoice(choices, prompt, args.workflowButtonId)

      if (!selected) {
        await saveAssistantMessage(
          ctx,
          conversation.threadId,
          shopWords(await wordsFor(ctx, conversation))("chooseOneOf", {
            options: choices.map((choice) => choice.label).join(", "),
          })
        )
        await ctx.runMutation(
          internal.system.conversations.touchCustomerMessage,
          {
            conversationId: conversation._id,
            timestamp: now,
          }
        )
        await ctx.runMutation(
          internal.system.conversations.touchAssistantMessage,
          {
            conversationId: conversation._id,
            timestamp: now,
          }
        )
        return { handled: true }
      }

      const key =
        session.pendingCaptureKey?.trim() || getCaptureVariableKey(pendingData)
      variables = {
        ...baseVariables,
        [key]: selected.label,
        lastButtonId: selected.id,
        lastButtonLabel: selected.label,
        lastInput: selected.label,
      }
      nextNodeId = getNextNodeId(
        edgesBySource,
        session.pendingNodeId,
        selected.id
      )
    } else {
      // buttons (default)
      const selectedButton =
        pendingButtons.find((button) => button.id === args.workflowButtonId) ??
        pendingButtons.find(
          (button) => button.label.trim().toLowerCase() === prompt.toLowerCase()
        )

      if (!selectedButton) {
        /* The step can opt into a "no match" port instead of nagging. When
           one is wired the run leaves through it, which is what lets an
           author handle an off-script reply themselves. */
        const noMatchTarget =
          pendingData.noMatch === true
            ? getNextNodeId(edgesBySource, session.pendingNodeId, "noMatch")
            : null

        if (noMatchTarget) {
          variables = { ...baseVariables, lastInput: prompt }

          await patchSession(ctx, session._id, {
            status: "active",
            ...clearWaitState(),
            variables,
          })

          const noMatchSession = (await ctx.db.get(session._id))!
          const noMatchResult = await executeFromNode(ctx, {
            conversation,
            session: noMatchSession,
            definition,
            startNodeId: noMatchTarget,
            variables,
          })

          await ctx.runMutation(
            internal.system.conversations.touchCustomerMessage,
            { conversationId: conversation._id, timestamp: now }
          )

          if (noMatchResult.assistantMessagesSent > 0) {
            await ctx.runMutation(
              internal.system.conversations.touchAssistantMessage,
              { conversationId: conversation._id, timestamp: now }
            )
          }

          return { handled: true }
        }

        await saveAssistantMessage(
          ctx,
          conversation.threadId,
          shopWords(await wordsFor(ctx, conversation))("chooseOneOf", {
            options: pendingButtons.map((button) => button.label).join(", "),
          })
        )
        await ctx.runMutation(
          internal.system.conversations.touchCustomerMessage,
          {
            conversationId: conversation._id,
            timestamp: now,
          }
        )
        await ctx.runMutation(
          internal.system.conversations.touchAssistantMessage,
          {
            conversationId: conversation._id,
            timestamp: now,
          }
        )
        return { handled: true }
      }

      variables = {
        ...baseVariables,
        lastButtonId: selectedButton.id,
        lastButtonLabel: selectedButton.label,
        lastInput: selectedButton.label,
      }
      nextNodeId = getNextNodeId(
        edgesBySource,
        session.pendingNodeId,
        selectedButton.id
      )
    }

    await patchSession(ctx, session._id, {
      status: "active",
      ...clearWaitState(),
      unansweredWaits: undefined,
      variables,
    })

    const updatedSession = (await ctx.db.get(session._id))!
    const result = await executeFromNode(ctx, {
      conversation,
      session: updatedSession,
      definition,
      startNodeId: nextNodeId,
      startStepIndex: nextStepIndex,
      variables,
      shopReply,
    })

    await ctx.runMutation(internal.system.conversations.touchCustomerMessage, {
      conversationId: conversation._id,
      timestamp: now,
    })

    if (result.assistantMessagesSent > 0) {
      await ctx.runMutation(
        internal.system.conversations.touchAssistantMessage,
        {
          conversationId: conversation._id,
          timestamp: now,
        }
      )
    }

    await ctx.scheduler.runAfter(
      0,
      (internal as any).system.intelligence.analyzeChatConversation,
      {
        conversationId: conversation._id,
      }
    )

    await ctx.runMutation(
      (internal as any).system.integrationWebhooks.dispatchEvent,
      {
        organizationId: conversation.organizationId,
        eventType: "message.received",
        payload: {
          conversationId: conversation._id,
          threadId: args.threadId,
          contactSessionId: args.contactSessionId,
          prompt,
          source: "workflow",
          workflowId: workflow._id,
        },
      }
    )

    return { handled: true }
  },
})

export const continueAfterAction = internalMutation({
  args: {
    sessionId: v.id("workflowSessions"),
    conversationId: v.id("conversations"),
    nodeId: v.string(),
    kind: v.union(
      v.literal("api"),
      v.literal("javascript"),
      v.literal("tool"),
      v.literal("function")
    ),
    ok: v.boolean(),
    status: v.number(),
    resultVariables: v.any(),
    /** Explicit port to leave by; falls back to success/fail when absent. */
    handle: v.optional(v.string()),
    /** Human-readable name of that port, for the trace. */
    handleLabel: v.optional(v.string()),
    error: v.optional(v.string()),
  },
  returns: v.object({
    handled: v.boolean(),
    assistantMessagesSent: v.number(),
  }),
  handler: async (ctx, args) => {
    const conversation = await ctx.db.get(args.conversationId)
    const session = await ctx.db.get(args.sessionId)

    if (!conversation || !session || session.status === "ended") {
      return { handled: false, assistantMessagesSent: 0 }
    }

    if (session.pendingApiNodeId && session.pendingApiNodeId !== args.nodeId) {
      return { handled: false, assistantMessagesSent: 0 }
    }

    const workflow = await ctx.db.get(session.workflowId)
    const definition = await getActiveDefinition(ctx, session)

    if (!workflow || !definition) {
      return { handled: false, assistantMessagesSent: 0 }
    }

    const variables: RuntimeVariables = {
      ...((isRecord(session.variables)
        ? session.variables
        : {}) as RuntimeVariables),
      ...((isRecord(args.resultVariables)
        ? args.resultVariables
        : {}) as RuntimeVariables),
    }

    const handle = args.handle ?? (args.ok ? "success" : "fail")
    const nextNodeId = getNextNodeId(
      getEdgesBySource(definition),
      args.nodeId,
      handle
    )

    await patchSession(
      ctx,
      session._id,
      {
        status: "active",
        ...clearWaitState(),
        variables,
      },
      {
        level: args.ok ? "branch" : "warn",
        nodeId: args.nodeId,
        title:
          args.kind === "api"
            ? `API ${handle} (${args.status})`
            : args.kind === "function"
              ? `Function → ${args.handleLabel ?? handle}`
              : `${args.kind} ${handle}`,
        detail: args.error,
      }
    )

    const updatedSession = (await ctx.db.get(session._id))!
    const result = await executeFromNode(ctx, {
      conversation,
      session: updatedSession,
      definition,
      startNodeId: nextNodeId,
      variables,
    })

    if (result.assistantMessagesSent > 0) {
      await ctx.runMutation(
        internal.system.conversations.touchAssistantMessage,
        {
          conversationId: conversation._id,
          timestamp: Date.now(),
        }
      )
    }

    return {
      handled: true,
      assistantMessagesSent: result.assistantMessagesSent,
    }
  },
})

/** Whether this conversation's workflow is waiting for a tap on this button. */
export const isOfferingButton = internalQuery({
  args: { conversationId: v.id("conversations"), buttonId: v.string() },
  handler: async (ctx, args): Promise<boolean> => {
    const session = await ctx.db
      .query("workflowSessions")
      .withIndex("by_conversation_id", (q) =>
        q.eq("conversationId", args.conversationId)
      )
      .unique()

    return (
      session?.status === "waiting" &&
      (session.pendingButtons ?? []).some(
        (button) => button.id === args.buttonId
      )
    )
  },
})
