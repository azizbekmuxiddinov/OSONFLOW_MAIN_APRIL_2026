"use client"

import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react"
import { AnimatePresence, motion, MotionConfig } from "framer-motion"
import {
  applyEdgeChanges,
  applyNodeChanges,
  EdgeLabelRenderer,
  getNodesBounds,
  getViewportForBounds,
  ReactFlowProvider,
  useStoreApi,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
  type OnConnectStart,
  type ReactFlowInstance,
} from "reactflow"
import "reactflow/dist/style.css"
import { useOrganization } from "@clerk/nextjs"
import { useMutation, useQuery } from "convex/react"
import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import { toast } from "sonner"

import { useLanguage } from "@/lib/i18n/language-provider"
import {
  WORKFLOW_SCHEMA_VERSION,
  type BlockColor,
  type AgentNodeData,
  type ButtonOption,
  type ButtonsNodeData,
  type CaptureNodeData,
  type CardNodeData,
  type ChoiceNodeData,
  type ConditionNodeData,
  type GenericNodeData,
  type ImageNodeData,
  type KbSearchNodeData,
  type MessageNodeData,
  type NodeData,
  type NodeVisual,
  type NodeType,
  type PromptNodeData,
  type SetVariableNodeData,
  type ApiNodeData,
  type CarouselCard,
  type CarouselNodeData,
  type CustomActionNodeData,
  type JavascriptNodeData,
  type ToolNodeData,
  type ComponentNodeData,
  type BlockNodeData,
  type BlockStep,
  type FunctionNodeData,
  type ConditionClause,
  type ConditionPath,
  type EndNodeData,
  type IntegrationNodeData,
  type ListenFallbacks,
  type ListenNodeData,
  type McpNodeData,
  type SetEntry,
  type WorkflowDefinition,
} from "../lib/types"
import {
  API_METHODS,
  ELSE_PORT,
  NO_MATCH_PORT,
  NO_REPLY_PORT,
  isAgentStepType,
  normalizeConditionPaths,
  normalizeSetEntries,
  stepPorts,
} from "../lib/types"
import { INTEGRATION_PROVIDERS } from "../lib/agent-config"
import {
  CanvasSignals,
  CanvasSignalsContext,
  markArrival,
  type Arrival,
} from "../lib/canvas-signals"
import { cardUnder, isOverChrome, type Point } from "../lib/drop-targets"
import {
  createId,
  createWorkflowEdge,
  buildEdgeStyle,
  stepsOf,
  wrapStepInBlock,
  type WorkflowEdge,
  type WorkflowNode,
} from "../lib/graph"
import {
  connectCards,
  copyCards,
  extractStep,
  insertIntoWire,
  insertSteps,
  makeRoom,
  mergeCards,
  moveStep,
  removeCards,
  removeStep,
  reorderSteps,
  wireDepths,
  type Graph,
} from "../lib/graph-edits"
import { fadeOutCards } from "../lib/node-motion"
import {
  CANVAS_QUICK_ADD,
  stepOption,
  type PaletteMode,
  type StepCategory,
} from "../lib/step-catalog"
import type { HeldStep, StepLanding } from "../lib/step-drag-context"
import { portY } from "../lib/ports"
import { useShopOnCanvas, WorkflowShopContext } from "../lib/shop-context"
import { newOrder, newProducts, newSplit, newWait } from "../lib/shop-steps"
import { tidyLayout } from "../lib/tidy-layout"
import {
  validateWorkflow,
  type ValidationIssue,
} from "../lib/validate-workflow"
import StartNode from "../nodes/StartNode"
import MessageNode from "../nodes/MessageNode"
import ImageNode from "../nodes/ImageNode"
import CardNode from "../nodes/CardNode"
import ButtonsNode from "../nodes/ButtonsNode"
import CaptureNode from "../nodes/CaptureNode"
import {
  InspectorField,
  InspectorListRow,
  InspectorListSection,
  InspectorNote,
  InspectorSection,
  InspectorSegmented,
  InspectorToggleRow,
} from "./inspector-sections"
import ListenNode from "../nodes/ListenNode"
import IntegrationNode from "../nodes/IntegrationNode"
import McpNode from "../nodes/McpNode"
import ChoiceNode from "../nodes/ChoiceNode"
import SetVariableNode from "../nodes/SetVariableNode"
import ConditionNode from "../nodes/ConditionNode"
import ApiNode from "../nodes/ApiNode"
import CarouselNode from "../nodes/CarouselNode"
import JavascriptNode from "../nodes/JavascriptNode"
import CustomActionNode from "../nodes/CustomActionNode"
import ToolNode from "../nodes/ToolNode"
import ComponentNode from "../nodes/ComponentNode"
import BlockNode, { BlockStepSelectionContext } from "../nodes/BlockNode"
import FunctionNode from "../nodes/FunctionNode"
import GenericStepNode from "../nodes/GenericStepNode"
import AgentNode from "../nodes/AgentNode"
import { NodeRenameContext } from "../nodes/NodeRenameContext"
import { NodeToolbarContext } from "../nodes/NodeToolbarContext"
import Icon from "../nodes/StepIcon"
import { stepLabel } from "../nodes/nodeIcon"
import { useRouter } from "next/navigation"
import RunPanel from "./run-panel"
import ReplayPanel from "./replay-panel"
import CodeEditorModal from "./code-editor-modal"
import CodeField from "./code-field"
import CanvasToolbar from "./canvas/canvas-toolbar"
import {
  FlowCanvas,
  type CanvasNavigationMode,
  type CardDrop,
  type FlowCanvasHandle,
} from "./canvas/flow-canvas"
import { ENTRY_Y, PendingWire } from "./canvas/flow-edge"
import FlowTitle, { type SaveState } from "./canvas/flow-title"
import {
  CanvasMenu,
  CardMenu,
  WireMenu,
  type MenuPlacement,
} from "./canvas/menus"
import { LostPill, RemoteCursors } from "./canvas/overlays"
import { StepDragProvider } from "./canvas/step-drag"
import StepLibrary from "./canvas/step-library"
import StepPicker from "./canvas/step-picker"
import StepStack from "./canvas/step-stack"
import StepTile from "./canvas/step-tile"
import { Pop, sheetMotion } from "./canvas/surfaces"
import { CodeEditorContext } from "../nodes/CodeEditorContext"
import AgentEditor, { type AgentEditorToolSummary } from "./agent-editor"
import { MessageEditorInput } from "./message-editor-input"
import { RichTextField } from "./rich-text-field"
import ShopStepEditor from "./shop-inspectors"
import { VariableInput } from "./variable-input"
import { collectWorkflowVariables } from "../lib/variable-tokens"
import { readableError } from "../lib/readable-error"

type WorkflowSummary = {
  id: Id<"workflows">
  name: string
  description: string | null
  updatedAt: number
  isActive?: boolean
  publishedAt?: number | null
}

type WorkflowRecord = WorkflowSummary & {
  definition: WorkflowDefinition
  publishedDefinition?: WorkflowDefinition | null
  createdAt: number
  updatedBy?: string
  publishedBy?: string | null
}

type WorkflowPresenceMember = {
  userId: string
  name: string
  initials: string
  imageUrl?: string
  color: string
  cursor: { x: number; y: number } | null
  selectedNodeId: string | null
  isSelf: boolean
}

type ComponentCandidate = {
  id: Id<"workflows">
  name: string
  isPublished: boolean
  publishedAt: number | null
}

type AssistantToolSummary = {
  _id: string
  name: string
  description: string
  type: AgentEditorToolSummary["type"]
  isEnabled: boolean
  parameters?: Array<{
    name: string
    description: string
    type: "string" | "number" | "boolean"
    required: boolean
  }>
}

type OrganizationCollaborator = {
  id: string
  name: string
  initials: string
  identifier: string
  role: string
  isActive: boolean
}

type GraphSnapshot = {
  nodes: DefinitionNode[]
  edges: DefinitionEdge[]
}

type DefinitionNode = WorkflowDefinition["nodes"][number]
type DefinitionEdge = WorkflowDefinition["edges"][number]
type JsonRecord = Record<string, unknown>
type DrawerMode = "run" | "replay" | "library" | "settings" | null

/** Per-node traffic for the canvas overlay, as `workflowAnalytics` returns it. */
type NodeHeat = {
  nodeId: string
  entered: number
  runsReached: number
  stoppedHere: number
  errors: number
  reachRate: number
  heat: number
}

/** Badge numbers stay short so they never widen the node they sit on. */
const formatHeatCount = (value: number) =>
  value >= 1000 ? `${Math.round(value / 100) / 10}k` : String(value)
type MessageFormat = "bold" | "italic" | "underline" | "strike" | "link"

type CardMenuState = { nodeId: string; at: MenuPlacement }
type WireMenuState = { edgeId: string; at: MenuPlacement; point: Point }
type CanvasMenuState = { at: MenuPlacement; screen: Point; flow: Point }

/** Where the step chosen in the picker is going to go. */
type PickerTarget =
  | {
      kind: "wire-end"
      source: string
      sourceHandle: string | null
      from: Point
      to: Point
    }
  | { kind: "wire-middle"; edgeId: string }
  | { kind: "canvas"; position: Point }
  | { kind: "library" }

type PickerState = { at: MenuPlacement; target: PickerTarget }

/** What a wire being drawn left from, until it is let go. */
type WireInHand = {
  source: string
  sourceHandle: string | null
  /** An existing wire, pulled off the card it led to. */
  isRewiring: boolean
  /** Set when it was pulled from an exit, which can lead to a new step. */
  fromExit: boolean
  origin: Point
  connected: boolean
  /** Escape was pressed; letting go no longer does anything. */
  cancelled: boolean
}

const DEFAULT_ZOOM = 0.88
/** Keeps a fitted flow clear of the panels without shrinking it to nothing. */
const FIT_PADDING = 0.14

const CARD_WIDTH = 272
/** Space between a card and the next one the builder places after it. */
const CARD_GAP = 104

const PICKER_SIZE = { width: 316, height: 412 }
const MENU_SIZE = {
  card: { width: 236, height: 330 },
  canvas: { width: 236, height: 372 },
  wire: { width: 262, height: 138 },
}

/* Presence pacing. Every cursor broadcast is a Convex write that fans out to
   each subscriber, so it is deliberately coarser than a render frame. */
const CURSOR_BROADCAST_MS = 120
const CURSOR_MOVE_EPSILON = 1.5
const PRESENCE_HEARTBEAT_MS = 15_000

const genericNodeTypes = {
  playbook: AgentNode,
  agent: AgentNode,
  crew: AgentNode,
  operator: AgentNode,
  prompt: GenericStepNode,
  choice: ChoiceNode,
  capture: CaptureNode,
  end: GenericStepNode,
  kbSearch: GenericStepNode,
  callForward: GenericStepNode,
  products: GenericStepNode,
  order: GenericStepNode,
  wait: GenericStepNode,
  split: GenericStepNode,
}

const nodeTypes = {
  start: StartNode,
  message: MessageNode,
  image: ImageNode,
  card: CardNode,
  buttons: ButtonsNode,
  setVariable: SetVariableNode,
  condition: ConditionNode,
  api: ApiNode,
  carousel: CarouselNode,
  javascript: JavascriptNode,
  customAction: CustomActionNode,
  tool: ToolNode,
  component: ComponentNode,
  block: BlockNode,
  function: FunctionNode,
  listen: ListenNode,
  integration: IntegrationNode,
  mcp: McpNode,
  ...genericNodeTypes,
}

/** What a card measures before it has been drawn. */
const estimatedSize = (type: NodeType | null | undefined) =>
  type === "start"
    ? { width: 128, height: 52 }
    : { width: CARD_WIDTH, height: 96 }

const sizeOf = (node: Node) => ({
  width: node.width ?? estimatedSize(node.type as NodeType).width,
  height: node.height ?? estimatedSize(node.type as NodeType).height,
})

const buildInitials = (name: string) => {
  const parts = name
    .split(/\s+/)
    .map((part) => part.trim())
    .filter(Boolean)

  if (parts.length === 0) {
    return "??"
  }

  if (parts.length === 1) {
    return (parts[0] ?? "").slice(0, 2).toUpperCase()
  }

  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase()
}

const NAVIGATION_MODES: Array<{
  mode: CanvasNavigationMode
  label: string
  description: string
}> = [
  {
    mode: "trackpad",
    label: "Trackpad",
    description:
      "Pan the canvas by sliding two fingers on the trackpad. Zoom by pinching.",
  },
  {
    mode: "mouse",
    label: "Mouse",
    description:
      "Click and drag to pan the canvas. Zoom by scrolling the mouse wheel.",
  },
]

/* --- preferences ------------------------------------------------------- */

const PALETTE_MODE_STORAGE_KEY = "osonflow:workflow-palette-mode"
const NAVIGATION_STORAGE_KEY = "osonflow:workflow-navigation"

const readPreference = (key: string) => {
  try {
    return window.localStorage.getItem(key)
  } catch {
    // Private windows and blocked site data just keep the default.
    return null
  }
}

const writePreference = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Nothing to do: the choice simply is not remembered.
  }
}

/** Matches the server's limit for Image and Card pictures. */
const MAX_STEP_IMAGE_BYTES = 5 * 1024 * 1024

/**
 * Step types whose inspector is a purpose-built editor. Anything else falls
 * back to the plain label/description form. The check is on the step, never
 * the node: every node on the canvas is a block, so testing the node's type
 * appended that fallback form under nearly every editor.
 */
const STEPS_WITH_OWN_EDITOR = new Set<NodeType>([
  "start",
  "callForward",
  "message",
  "image",
  "card",
  "carousel",
  "buttons",
  "choice",
  "capture",
  "listen",
  "prompt",
  "kbSearch",
  "setVariable",
  "condition",
  "component",
  "end",
  "tool",
  "function",
  "api",
  "integration",
  "mcp",
  "javascript",
  "customAction",
  "playbook",
  "agent",
  "crew",
  "operator",
  "products",
  "order",
  "wait",
  "split",
])

const createButton = (label: string): ButtonOption => ({
  id: createId("btn"),
  label,
})

const createStarterGraph = () => {
  const nodes: WorkflowNode[] = [
    {
      id: "start",
      type: "start",
      position: { x: 420, y: 260 },
      data: { label: "Start" },
      deletable: false,
    },
  ]

  return { nodes, edges: [] as WorkflowEdge[] }
}

const initialGraph = createStarterGraph()

const getAccent = (type: NodeType): GenericNodeData["accent"] => {
  if (type === "start") {
    return "system"
  }

  const category: StepCategory | undefined = stepOption(type)?.category
  return category ?? "system"
}

/*
 * Docked panel width. Wider than a sidebar by default because a step's whole
 * configuration — an API body, a set of exit conditions, a message with
 * variables in it — is meant to be read without scrolling sideways; the drag
 * handle on the panel's left edge takes it further for people on big screens.
 */
const DEFAULT_PANEL_WIDTH = 468
const MIN_PANEL_WIDTH = 380
const MAX_PANEL_WIDTH = 860
const PANEL_WIDTH_STORAGE_KEY = "osonflow:workflow-panel-width"

const clampPanelWidth = (value: number) =>
  Math.min(MAX_PANEL_WIDTH, Math.max(MIN_PANEL_WIDTH, Math.round(value)))

const createNodeData = (type: NodeType): NodeData => {
  switch (type) {
    case "start":
      return { label: "Start" }
    case "message":
      return { label: "Message", text: "", mode: "scripted", variants: [] }
    case "image":
      return { label: "Image", source: "upload", url: "", alt: "" }
    case "card":
      return {
        label: "Card",
        source: "upload",
        url: "",
        alt: "",
        title: "",
        description: "",
        buttons: [],
      }
    case "buttons":
      return {
        label: "Buttons",
        buttons: [createButton("Option 1"), createButton("Option 2")],
      }
    case "choice":
      return {
        label: "Choice",
        choices: [createButton("Option A"), createButton("Option B")],
        variableKey: "choice",
        prompt: "",
      }
    case "capture":
      return {
        label: "Capture",
        variableKey: "lastInput",
        prompt: "Please reply with your answer.",
      }
    /* Listen keeps the whole reply rather than matching it, so it needs no
       prompt of its own — the step before it does the asking. */
    case "listen":
      return {
        label: "Listen",
        variableKey: "last_utterance",
        listenOtherTriggers: true,
      }
    case "integration":
      return { label: "Integration", toolName: "", outputVariable: "" }
    case "mcp":
      return { label: "MCP", toolName: "", outputVariable: "" }
    /*
     * Empty rather than "variable"/"value". Those read as placeholder text but
     * were real values, so a fresh Condition compared a variable literally
     * named "variable" and was quietly false forever — and the publish checks
     * saw a filled-in key and said nothing. Empty is what the checks can catch.
     */
    case "setVariable":
      return {
        label: "Set Variable",
        variables: [{ id: createId("set"), key: "", value: "" }],
        properties: [],
        key: "",
        value: "",
      }
    case "condition":
      return {
        label: "Condition",
        paths: [{ id: createId("path"), name: "", clauses: [] }],
        elsePath: false,
        key: "",
        operator: "equals",
        value: "",
      }
    case "prompt":
      return {
        label: "Prompt",
        instructions:
          "Write a short helpful reply using the latest user message and workflow variables.",
        useKnowledgeBase: false,
        outputVariable: "lastAiResponse",
      }
    case "kbSearch":
      return {
        label: "KB search",
        query: "{{lastInput}}",
        outputVariable: "kbAnswer",
        sendAsMessage: true,
      }
    case "playbook":
    case "agent":
    case "crew":
    case "operator":
      return {
        label: stepLabel(type),
        instructions:
          "Help the user with their request. Use knowledge base context when available.",
        talksFirst: true,
        useKnowledgeBase: true,
        outputVariable: "lastAiResponse",
        accent: "agent",
      }
    case "api":
      return {
        label: "API",
        method: "GET",
        url: "",
        headers: [],
        body: "",
        responseVariable: "apiResponse",
        statusVariable: "apiStatus",
      }
    case "carousel":
      return {
        label: "Carousel",
        cards: [
          {
            id: createId("card"),
            title: "First option",
            description: "",
            url: "",
            buttons: [createButton("Choose this")],
          },
        ],
      }
    case "component":
      return {
        label: "Component",
        workflowId: "",
        inputs: [],
      }
    case "tool":
      return {
        label: "Tool",
        toolName: "",
        arguments: [],
        outputVariable: "toolResult",
      }
    case "customAction":
      return {
        label: "Custom action",
        actionName: "custom_action",
        payload: '{\n  "source": "workflow"\n}',
      }
    case "function":
      return {
        label: "Function",
        code: [
          "// Return { next, outputs } to choose a path and set variables.",
          'const tier = variables.tier ?? "free";',
          "return {",
          '  next: tier === "pro" ? "pro" : "standard",',
          "  outputs: { greeting: `Hello ${tier} customer` },",
          "};",
        ].join("\n"),
        paths: [
          { id: createId("path"), name: "pro" },
          { id: createId("path"), name: "standard" },
          { id: createId("path"), name: "error" },
        ],
      }
    case "javascript":
      return {
        label: "JavaScript",
        code: '// variables holds the workflow state as strings.\n// Assign to it, or return an object, to set variables.\nreturn { greeting: `Hello ${variables.name ?? "there"}` };',
        outputVariables: [],
        paths: [],
        failurePath: false,
      }
    case "products":
      return newProducts()
    case "order":
      return newOrder()
    case "wait":
      return newWait()
    case "split":
      return newSplit()
    case "callForward":
      return {
        label: "Call forward",
        description: "Connecting you with a human operator now.",
        accent: "dev",
      }
    case "end":
      return {
        label: "End",
        message: "",
        accent: "logic",
      }
    default: {
      const step = stepOption(type)
      return {
        label: step?.label ?? "Step",
        description: step?.description,
        accent: getAccent(type),
      }
    }
  }
}

const cloneNodeData = (data: NodeData): NodeData => {
  const copy = JSON.parse(JSON.stringify(data)) as NodeData

  if ("buttons" in copy && Array.isArray(copy.buttons)) {
    return {
      ...copy,
      buttons: copy.buttons.map((button) => ({
        ...button,
        id: createId("btn"),
      })),
    }
  }

  if ("choices" in copy && Array.isArray(copy.choices)) {
    return {
      ...copy,
      choices: copy.choices.map((choice) => ({
        ...choice,
        id: createId("btn"),
      })),
    }
  }

  return copy
}

const getNodeDisplayName = (node: WorkflowNode) =>
  node.data.customName ?? node.data.label

const isEditableTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    Boolean(
      target.closest('input, textarea, select, [contenteditable="true"]')
    ))

const cloneWorkflowDefinition = (
  definition: WorkflowDefinition
): WorkflowDefinition =>
  JSON.parse(JSON.stringify(definition)) as WorkflowDefinition

const isJsonRecord = (value: unknown): value is JsonRecord =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value)

const normalizeJsonForCompare = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(normalizeJsonForCompare)
  }

  if (!isJsonRecord(value)) {
    return value
  }

  return Object.fromEntries(
    Object.keys(value)
      .filter((key) => value[key] !== undefined)
      .sort()
      .map((key) => [key, normalizeJsonForCompare(value[key])])
  )
}

const stableSerialize = (value: unknown) =>
  JSON.stringify(normalizeJsonForCompare(value))

const valuesEqual = (a: unknown, b: unknown) =>
  stableSerialize(a) === stableSerialize(b)

const definitionsEqual = (a: WorkflowDefinition, b: WorkflowDefinition) =>
  valuesEqual(a, b)

const mergeRecordFields = (
  base: JsonRecord,
  local: JsonRecord,
  remote: JsonRecord
) => {
  const next: JsonRecord = { ...remote }
  const keys = new Set([...Object.keys(base), ...Object.keys(local)])

  for (const key of keys) {
    if (!valuesEqual(local[key], base[key])) {
      if (local[key] === undefined) {
        delete next[key]
      } else {
        next[key] = local[key]
      }
    }
  }

  return next
}

const mergeStructuredValue = (
  base: unknown,
  local: unknown,
  remote: unknown
) => {
  if (isJsonRecord(base) && isJsonRecord(local) && isJsonRecord(remote)) {
    return mergeRecordFields(base, local, remote)
  }

  return valuesEqual(local, base) ? remote : local
}

const mergeDefinitionNode = (
  base: DefinitionNode,
  local: DefinitionNode,
  remote: DefinitionNode
): DefinitionNode => {
  const merged = mergeRecordFields(
    base as unknown as JsonRecord,
    local as unknown as JsonRecord,
    remote as unknown as JsonRecord
  ) as unknown as DefinitionNode

  merged.id = local.id

  if (
    isJsonRecord(base.data) &&
    isJsonRecord(local.data) &&
    isJsonRecord(remote.data)
  ) {
    merged.data = mergeRecordFields(
      base.data as unknown as JsonRecord,
      local.data as unknown as JsonRecord,
      remote.data as unknown as JsonRecord
    ) as NodeData
  }

  return merged
}

const mergeDefinitionEdge = (
  base: DefinitionEdge,
  local: DefinitionEdge,
  remote: DefinitionEdge
): DefinitionEdge => {
  const merged = mergeRecordFields(
    base as unknown as JsonRecord,
    local as unknown as JsonRecord,
    remote as unknown as JsonRecord
  ) as unknown as DefinitionEdge
  const data = mergeStructuredValue(
    base.data ?? null,
    local.data ?? null,
    remote.data ?? null
  )

  merged.id = local.id
  merged.data = data as DefinitionEdge["data"]

  return merged
}

const mapById = <T extends { id: string }>(items: T[]) =>
  new Map(items.map((item) => [item.id, item]))

const mergeDefinitionItems = <T extends { id: string }>(
  baseItems: T[],
  localItems: T[],
  remoteItems: T[],
  mergeItem: (base: T, local: T, remote: T) => T
) => {
  const baseById = mapById(baseItems)
  const localById = mapById(localItems)
  const remoteById = mapById(remoteItems)
  const orderedIds = Array.from(
    new Set([
      ...remoteItems.map((item) => item.id),
      ...localItems.map((item) => item.id),
    ])
  )
  const merged: T[] = []

  for (const id of orderedIds) {
    const baseItem = baseById.get(id)
    const localItem = localById.get(id)
    const remoteItem = remoteById.get(id)

    if (!localItem) {
      if (!baseItem && remoteItem) {
        merged.push(remoteItem)
      }
      continue
    }

    if (!remoteItem) {
      if (!baseItem) {
        merged.push(localItem)
      }
      continue
    }

    if (!baseItem) {
      merged.push(localItem)
      continue
    }

    const localChanged = !valuesEqual(localItem, baseItem)
    const remoteChanged = !valuesEqual(remoteItem, baseItem)

    if (localChanged && remoteChanged) {
      merged.push(mergeItem(baseItem, localItem, remoteItem))
    } else {
      merged.push(localChanged ? localItem : remoteItem)
    }
  }

  return merged
}

const removeDanglingEdges = (
  edges: DefinitionEdge[],
  nodes: DefinitionNode[]
) => {
  const nodeIds = new Set(nodes.map((node) => node.id))

  return edges.filter(
    (edge) => nodeIds.has(edge.source) && nodeIds.has(edge.target)
  )
}

const mergeWorkflowDefinitions = (
  base: WorkflowDefinition,
  local: WorkflowDefinition,
  remote: WorkflowDefinition
): WorkflowDefinition => {
  const description = !valuesEqual(
    local.description ?? null,
    base.description ?? null
  )
    ? local.description
    : remote.description
  const nodes = mergeDefinitionItems(
    base.nodes,
    local.nodes,
    remote.nodes,
    mergeDefinitionNode
  )
  const edges = removeDanglingEdges(
    mergeDefinitionItems(
      base.edges,
      local.edges,
      remote.edges,
      mergeDefinitionEdge
    ),
    nodes
  )

  const merged: WorkflowDefinition = {
    schemaVersion:
      local.schemaVersion || remote.schemaVersion || base.schemaVersion,
    id: local.id ?? remote.id ?? base.id,
    name: !valuesEqual(local.name, base.name) ? local.name : remote.name,
    nodes,
    edges,
  }

  if (description) {
    merged.description = description
  }

  return cloneWorkflowDefinition(merged)
}

const normalizeLoadedWorkflowDefinition = (
  workflow: WorkflowRecord
): WorkflowDefinition => {
  const definition = cloneWorkflowDefinition(workflow.definition)

  definition.id = workflow.id
  definition.name = workflow.name
  definition.nodes = Array.isArray(definition.nodes) ? definition.nodes : []
  definition.edges = Array.isArray(definition.edges) ? definition.edges : []

  if (workflow.description) {
    definition.description = workflow.description
  } else {
    delete definition.description
  }

  return definition
}

/**
 * The cards of a saved workflow. A card that is already on the canvas keeps
 * its measured size, without which React Flow hides it until it has measured
 * it again, and every undo would blink; and it stays selected.
 */
const nodesFromDefinition = (
  definition: WorkflowDefinition,
  current: WorkflowNode[] = []
): WorkflowNode[] =>
  definition.nodes.map((node) => {
    const drawn = current.find((entry) => entry.id === node.id)

    return {
      ...node,
      type: node.type,
      data: node.data,
      width: drawn?.width,
      height: drawn?.height,
      selected: drawn?.selected,
      deletable: node.type !== "start",
    }
  })

const edgesFromDefinition = (definition: WorkflowDefinition): WorkflowEdge[] =>
  definition.edges.map((edge) =>
    createWorkflowEdge(
      {
        id: edge.id,
        source: edge.source,
        target: edge.target,
        sourceHandle: edge.sourceHandle ?? undefined,
        targetHandle: edge.targetHandle ?? undefined,
      },
      edge.data ?? undefined
    )
  )

type PressEvent = {
  clientX: number
  clientY: number
}

/** Where on the screen a mouse or touch event happened. */
const getPointerClientPoint = (
  event: PressEvent | { changedTouches: ArrayLike<PressEvent> }
): Point => {
  const press = "changedTouches" in event ? event.changedTouches[0] : event

  return { x: press?.clientX ?? 0, y: press?.clientY ?? 0 }
}

const clampValue = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), Math.max(min, max))

/**
 * Where a menu opened at a point goes. It hangs from the point, and flips to
 * the other side of it near an edge instead of being pushed out from under the
 * pointer, growing from whichever corner the point is at.
 */
const placeMenu = (
  shell: HTMLElement | null,
  point: Point,
  size: { width: number; height: number }
): MenuPlacement => {
  const rect = shell?.getBoundingClientRect()
  const width = rect?.width ?? window.innerWidth
  const height = rect?.height ?? window.innerHeight
  const x = point.x - (rect?.left ?? 0)
  const y = point.y - (rect?.top ?? 0)
  const flipsX = x + size.width + 12 > width
  const flipsY = y + size.height + 12 > height && y > height / 2

  return {
    x: clampValue(
      flipsX ? x - size.width - 6 : x + 6,
      8,
      width - size.width - 8
    ),
    y: clampValue(
      flipsY ? y - size.height - 6 : y + 6,
      8,
      height - size.height - 8
    ),
    from: `${flipsY ? "bottom" : "top"} ${flipsX ? "right" : "left"}`,
  }
}

const selectOnly = (nodes: WorkflowNode[], ids: string[]) =>
  nodes.map((node) =>
    Boolean(node.selected) === ids.includes(node.id)
      ? node
      : { ...node, selected: ids.includes(node.id) }
  )

const makeStep = (type: NodeType): BlockStep => ({
  id: createId("step"),
  type,
  data: createNodeData(type),
})

type WorkflowBuilderProps = { initialWorkflowId?: string }

export const WorkflowBuilderView = (props: WorkflowBuilderProps) => {
  const [signals] = useState(() => new CanvasSignals())

  return (
    <ReactFlowProvider>
      <CanvasSignalsContext.Provider value={signals}>
        <MotionConfig reducedMotion="user">
          <WorkflowBuilder {...props} />
        </MotionConfig>
      </CanvasSignalsContext.Provider>
    </ReactFlowProvider>
  )
}

const WorkflowBuilder = ({ initialWorkflowId }: WorkflowBuilderProps) => {
  const { t } = useLanguage()
  const signals = useContext(CanvasSignalsContext)
  const flowStore = useStoreApi()
  const canvasRef = useRef<FlowCanvasHandle | null>(null)
  const router = useRouter()
  const {
    organization,
    memberships: organizationMemberships,
    isLoaded: organizationIsLoaded,
  } = useOrganization({
    memberships: {
      pageSize: 24,
      keepPreviousData: true,
    },
  })
  const workflowList = useQuery(api.private.workflows.list) as
    | WorkflowSummary[]
    | undefined
  const assistantTools = useQuery(api.private.assistantTools.list) as
    | AssistantToolSummary[]
    | undefined
  const componentCandidates = useQuery(
    api.private.workflows.listComponentCandidates
  ) as ComponentCandidate[] | undefined
  const saveWorkflow = useMutation(api.private.workflows.save)
  const publishWorkflow = useMutation(api.private.workflows.publish)
  const deactivateWorkflow = useMutation(api.private.workflows.deactivate)
  const generateImageUploadUrl = useMutation(
    api.private.workflows.generateImageUploadUrl
  )
  const resolveUploadedImage = useMutation(
    api.private.workflows.resolveUploadedImage
  )
  /** `nodeId:stepId` of the Image or Card step whose picture is uploading. */
  const [uploadingImageKey, setUploadingImageKey] = useState<string | null>(
    null
  )
  const syncLiveWorkflow = useMutation(api.private.workflows.syncLive)
  const heartbeatPresence = useMutation(api.private.workflows.heartbeatPresence)
  const leavePresence = useMutation(api.private.workflows.leavePresence)
  const movePresenceCursor = useMutation(
    api.private.workflows.movePresenceCursor
  )
  const builderShellRef = useRef<HTMLDivElement | null>(null)
  /**
   * Width of every docked panel. One number, read by the inspector, the agent
   * side sheet and the run chat alike, so widening one widens all of them and
   * moving between steps still never resizes the panel under the cursor.
   */
  const [panelWidth, setPanelWidth] = useState(DEFAULT_PANEL_WIDTH)
  const panelResizeRef = useRef<{ startX: number; startWidth: number } | null>(
    null
  )
  const lastCanvasPointerRef = useRef<{ x: number; y: number } | null>(null)
  const lastFlowCursorRef = useRef<{ x: number; y: number } | null>(null)
  const wireInHandRef = useRef<WireInHand | null>(null)
  /** Letting a wire go also reaches the canvas as a click; until then, ignore it. */
  const ignorePaneClickUntilRef = useRef(0)
  const hasLoadedWorkflowRef = useRef(false)
  const liveSyncTimerRef = useRef<number | null>(null)
  const liveSyncInFlightRef = useRef(false)
  const pendingLiveSyncRef = useRef(false)
  const flushLiveSyncRef = useRef<(() => void) | null>(null)
  /**
   * A definition handed to applyDefinitionToState that React has not rendered
   * yet. Anything that reads "what is on the canvas" between the apply and the
   * render must see it, or a sync fired in that gap re-sends the stale graph
   * and undoes the change that was just applied.
   */
  const pendingAppliedDefinitionRef = useRef<WorkflowDefinition | null>(null)
  /** What this tab is writing right now, so its echo is not taken as news. */
  const inFlightDefinitionRef = useRef<WorkflowDefinition | null>(null)
  const toDefinitionRef = useRef<() => WorkflowDefinition>(() => {
    throw new Error("toDefinition read before the first render")
  })
  /** The in-flight creation of a /workflows/new draft, if one has started. */
  const autoCreateRef = useRef<Promise<WorkflowRecord | null> | null>(null)
  const lastSyncedDefinitionRef = useRef<WorkflowDefinition | null>(null)
  const lastRemoteUpdatedAtRef = useRef(0)
  const lastCursorSentAtRef = useRef(0)
  const selectedNodeIdRef = useRef<string | null>(null)
  const nodesRef = useRef<WorkflowNode[]>([])
  const runLaunchTimerRef = useRef<number | null>(null)
  const loadedWorkflowRef = useRef<string | null>(null)
  /**
   * Undo history. Snapshots are taken at rest rather than per change, so a
   * drag or a burst of typing collapses into one undoable step.
   */
  const historyRef = useRef<{
    past: GraphSnapshot[]
    future: GraphSnapshot[]
  }>({ past: [], future: [] })
  const lastSettledGraphRef = useRef<GraphSnapshot | null>(null)
  const isRestoringHistoryRef = useRef(false)

  /**
   * Reflect the open workflow in the address bar so a refresh reopens it.
   * history.replaceState is used on purpose: router.replace would swap the
   * /workflows route segment for /workflows/[workflowId] and remount the
   * canvas mid-edit.
   */
  const syncWorkflowUrl = useCallback((id: Id<"workflows"> | null) => {
    // /workflows/new offers ready-made flows; an unsaved draft is beside it.
    const nextPath = id ? `/workflows/${id}` : "/workflows/new/blank"

    if (window.location.pathname !== nextPath) {
      window.history.replaceState(null, "", nextPath)
    }
  }, [])
  const [nodes, setNodes] = useState<WorkflowNode[]>(() => initialGraph.nodes)
  const [edges, setEdges] = useState<WorkflowEdge[]>(() => initialGraph.edges)
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([])
  const [workflowId, setWorkflowId] = useState<Id<"workflows"> | null>(null)
  const [loadWorkflowId, setLoadWorkflowId] = useState<Id<"workflows"> | null>(
    (initialWorkflowId as Id<"workflows"> | undefined) ?? null
  )
  const [workflowName, setWorkflowName] = useState("Untitled workflow")
  // Empty until the author writes one: a canned sentence here was saved onto
  // every new workflow and then shown in the list as if they had written it.
  const [workflowDescription, setWorkflowDescription] = useState("")
  const [presenceNow, setPresenceNow] = useState(() => Date.now())
  const [isSavingWorkflow, setIsSavingWorkflow] = useState(false)
  const [isPublishingWorkflow, setIsPublishingWorkflow] = useState(false)
  const [isDeactivatingWorkflow, setIsDeactivatingWorkflow] = useState(false)
  const [isPublishingComponent, setIsPublishingComponent] = useState(false)
  const [isCreatingComponent, setIsCreatingComponent] = useState(false)
  const [validationIssues, setValidationIssues] = useState<
    ValidationIssue[] | null
  >(null)
  const [historyVersion, setHistoryVersion] = useState(0)
  const [blockStepSelection, setBlockStepSelection] = useState<{
    nodeId: string
    stepId: string
  } | null>(null)
  const [paletteMode, setPaletteMode] = useState<PaletteMode>("scripted")
  const [drawerMode, setDrawerMode] = useState<DrawerMode>(null)
  const [cardMenu, setCardMenu] = useState<CardMenuState | null>(null)
  const [wireMenu, setWireMenu] = useState<WireMenuState | null>(null)
  const [canvasMenu, setCanvasMenu] = useState<CanvasMenuState | null>(null)
  const [picker, setPicker] = useState<PickerState | null>(null)
  const [inspectorMenuOpen, setInspectorMenuOpen] = useState(false)
  const [navigationPanelOpen, setNavigationPanelOpen] = useState(false)
  const [collaboratorsPanelOpen, setCollaboratorsPanelOpen] = useState(false)
  const [canvasNavigationMode, setCanvasNavigationMode] =
    useState<CanvasNavigationMode>("mouse")
  /** Set once somebody picks a mode, after which nothing guesses it for them. */
  const navigationChosenRef = useRef(false)
  /** Cards on the clipboard, with the wires between them. */
  const [clipboard, setClipboard] = useState<Graph | null>(null)
  const [saveState, setSaveState] =
    useState<Exclude<SaveState, "draft">>("saved")
  /** The workflow the canvas was last framed for. */
  const [viewKey, setViewKey] = useState(initialWorkflowId ? "" : "new")
  const [runLaunchKey, setRunLaunchKey] = useState(0)
  const [isRunLaunching, setIsRunLaunching] = useState(false)
  const [runActiveNodeId, setRunActiveNodeId] = useState<string | null>(null)
  const [runWaitingNodeId, setRunWaitingNodeId] = useState<string | null>(null)
  /**
   * Traffic overlay. Off by default: the heat tint competes with the step
   * accents, so it is something you switch on to answer a question rather than
   * a permanent state of the canvas.
   */
  const [heatmapOn, setHeatmapOn] = useState(false)
  const [publishMenuOpen, setPublishMenuOpen] = useState(false)
  /** Node whose code is open in the full-window editor, if any. */
  /**
   * Code open in the full-window editor. Every Code and Function step lives
   * inside a block, so the target names the step as well as its node: reading
   * `code` off the block itself opened an empty editor and wrote the snippet
   * onto the block, where nothing runs it.
   */
  const [codeEditorTarget, setCodeEditorTarget] = useState<{
    nodeId: string
    stepId?: string
  } | null>(null)
  const openCodeEditorForNode = useCallback((nodeId: string) => {
    setCodeEditorTarget({ nodeId })
  }, [])
  const [reactFlow, setReactFlow] = useState<ReactFlowInstance<
    WorkflowNode,
    WorkflowEdge
  > | null>(null)
  const loadedWorkflow = useQuery(
    api.private.workflows.get,
    loadWorkflowId ? { workflowId: loadWorkflowId } : "skip"
  ) as WorkflowRecord | null | undefined
  // Presence rides on Convex: listPresence is a live query, so cursors and
  // avatars arrive on the same subscription the graph itself uses.
  const presenceMembers = useQuery(
    api.private.workflows.listPresence,
    workflowId ? { workflowId, now: presenceNow } : "skip"
  ) as WorkflowPresenceMember[] | undefined
  const library = workflowList ?? []
  const currentWorkflowSummary = workflowId
    ? (library.find((workflow) => workflow.id === workflowId) ?? null)
    : null
  const currentWorkflowIsActive = Boolean(currentWorkflowSummary?.isActive)
  /**
   * The dot on Publish. Live sync bumps `updatedAt` on every edit and publish
   * stamps `publishedAt`, so comparing them is enough to say whether what is
   * live has fallen behind the canvas — no local diffing required.
   */
  const hasUnpublishedChanges = Boolean(
    currentWorkflowSummary &&
    (!currentWorkflowSummary.publishedAt ||
      currentWorkflowSummary.updatedAt > currentWorkflowSummary.publishedAt)
  )
  const visiblePresenceMembers = (presenceMembers ?? []).slice(0, 3)
  const hiddenPresenceCount = Math.max(0, (presenceMembers?.length ?? 0) - 3)
  const activePresenceUserIds = useMemo(
    () => new Set((presenceMembers ?? []).map((member) => member.userId)),
    [presenceMembers]
  )
  const organizationCollaborators = useMemo<OrganizationCollaborator[]>(
    () =>
      (organizationMemberships?.data ?? []).map((membership) => {
        const user = membership.publicUserData
        const fullName = [user?.firstName, user?.lastName]
          .filter(Boolean)
          .join(" ")
          .trim()
        const name = fullName || user?.identifier || "Organization member"
        const identifier =
          user?.identifier && user.identifier !== name ? user.identifier : ""
        const id = user?.userId ?? membership.id

        return {
          id,
          name,
          initials: buildInitials(name),
          identifier,
          role: membership.roleName || membership.role,
          isActive: user?.userId
            ? activePresenceUserIds.has(user.userId)
            : false,
        }
      }),
    [activePresenceUserIds, organizationMemberships?.data]
  )
  const organizationMemberCount =
    organizationMemberships?.count ?? organizationCollaborators.length
  const selectedNode = useMemo(
    () => nodes.find((node) => node.id === selectedNodeId) ?? null,
    [nodes, selectedNodeId]
  )

  useEffect(() => {
    selectedNodeIdRef.current = selectedNodeId
  }, [selectedNodeId])

  useEffect(() => {
    nodesRef.current = nodes
  }, [nodes])

  const remoteSelectionByNodeId = useMemo(() => {
    const selections = new Map<string, WorkflowPresenceMember>()

    for (const member of presenceMembers ?? []) {
      if (
        !member.isSelf &&
        member.selectedNodeId &&
        !selections.has(member.selectedNodeId)
      ) {
        selections.set(member.selectedNodeId, member)
      }
    }

    return selections
  }, [presenceMembers])

  const shop = useShopOnCanvas(nodes, workflowId)
  const nodeStats = useQuery(
    api.private.workflowAnalytics.getNodeStats,
    heatmapOn && workflowId ? { workflowId } : "skip"
  )

  const heatByNodeId = useMemo(() => {
    const byId = new Map<string, NodeHeat>()

    // Nothing to compare yet, so nothing is dimmed as "never reached".
    if (!heatmapOn || !nodeStats || nodeStats.totalRuns === 0) {
      return byId
    }

    for (const entry of nodeStats.nodes) {
      byId.set(entry.nodeId, entry)
    }

    return byId
  }, [heatmapOn, nodeStats])

  const hasNoTraffic = heatmapOn && nodeStats?.totalRuns === 0

  useEffect(() => {
    if (hasNoTraffic) {
      toast("No conversations have come through here yet.", {
        id: "no-traffic",
        description: "Numbers appear once customers use this workflow.",
      })
    }
  }, [hasNoTraffic])

  const renderedNodes = useMemo(() => {
    /*
     * A hand-picked colour is stored on the node itself, unlike every other
     * condition here, which is transient canvas state. It has to be part of
     * this guard or the fast path below hands back untouched nodes on an
     * ordinary canvas — no collaborators, no run, no heatmap — and the colour
     * silently never reaches the card.
     */
    const hasCustomColor = nodes.some(
      (node) => (node.data as NodeVisual | undefined)?.customColor
    )

    if (
      remoteSelectionByNodeId.size === 0 &&
      !runActiveNodeId &&
      !runWaitingNodeId &&
      heatByNodeId.size === 0 &&
      !hasCustomColor
    ) {
      return nodes
    }

    return nodes.map((node) => {
      const selection = remoteSelectionByNodeId.get(node.id)
      const runClass =
        node.id === runWaitingNodeId
          ? "node-run-waiting"
          : node.id === runActiveNodeId
            ? "node-run-active"
            : ""
      const heat = heatByNodeId.get(node.id)
      const customColor = (node.data as NodeVisual | undefined)?.customColor

      if (!selection && !runClass && !heat && !customColor) {
        return node
      }

      // A step no run has reached is dimmed rather than tinted: on a big flow
      // the dead branches are the finding, and they only stand out if the
      // travelled path is the part carrying colour.
      const heatClass = heat
        ? heat.runsReached === 0
          ? "node-heat node-heat-cold"
          : `node-heat${heat.stoppedHere > 0 ? " node-heat-drop" : ""}`
        : ""

      return {
        ...node,
        className: [
          node.className,
          selection ? "remote-selected-node" : "",
          runClass,
          heatClass,
          customColor ? "node-has-custom-color" : "",
        ]
          .filter(Boolean)
          .join(" "),
        style: {
          ...node.style,
          ...(selection
            ? ({ "--remote-selection-color": selection.color } as CSSProperties)
            : null),
          ...(customColor
            ? ({ "--custom-accent": customColor } as CSSProperties)
            : null),
          ...(heat
            ? ({
                "--heat": heat.heat.toFixed(3),
                // Quoted because these are read straight back out by `content`.
                "--heat-label": `"${formatHeatCount(heat.runsReached)}"`,
                // Text in CSS is out of the page translator's reach.
                "--drop-label": `"${t(`${heat.stoppedHere.toLocaleString("en-US")} left here`)}"`,
              } as CSSProperties)
            : null),
        } as CSSProperties,
      }
    })
  }, [
    heatByNodeId,
    t,
    nodes,
    remoteSelectionByNodeId,
    runActiveNodeId,
    runWaitingNodeId,
  ])

  const menuNode = nodes.find((node) => node.id === cardMenu?.nodeId) ?? null
  const menuWire = edges.find((edge) => edge.id === wireMenu?.edgeId) ?? null

  const codeEditorSource = useMemo(() => {
    if (!codeEditorTarget) {
      return null
    }

    const node = nodes.find((entry) => entry.id === codeEditorTarget.nodeId)

    if (!node) {
      return null
    }

    const step = codeEditorTarget.stepId
      ? (node.data as BlockNodeData).steps?.find(
          (entry) => entry.id === codeEditorTarget.stepId
        )
      : undefined

    return {
      node,
      step,
      type: (step?.type ?? node.type) as NodeType,
      data: (step?.data ?? node.data) as NodeData & {
        code?: string
        customName?: string
      },
    }
  }, [codeEditorTarget, nodes])
  /* Preferences live in this browser, so they can only be read after the page
     has loaded. */
  useEffect(() => {
    const mode = readPreference(PALETTE_MODE_STORAGE_KEY)
    const navigation = readPreference(NAVIGATION_STORAGE_KEY)

    /* eslint-disable react-hooks/set-state-in-effect -- client-only preferences, necessarily read after hydration */
    if (mode === "scripted" || mode === "agentic") {
      setPaletteMode(mode)
    }

    if (navigation === "trackpad" || navigation === "mouse") {
      navigationChosenRef.current = true
      setCanvasNavigationMode(navigation)
    } else if (/Mac/i.test(navigator.userAgent)) {
      setCanvasNavigationMode("trackpad")
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [])

  const changePaletteMode = useCallback((mode: PaletteMode) => {
    setPaletteMode(mode)
    writePreference(PALETTE_MODE_STORAGE_KEY, mode)
  }, [])

  const chooseNavigation = useCallback((mode: CanvasNavigationMode) => {
    navigationChosenRef.current = true
    setCanvasNavigationMode(mode)
    writePreference(NAVIGATION_STORAGE_KEY, mode)
  }, [])

  /** The first scroll shows which device this is, unless they have said. */
  const detectNavigation = useCallback((mode: CanvasNavigationMode) => {
    if (!navigationChosenRef.current) {
      setCanvasNavigationMode(mode)
    }
  }, [])

  const closeMenus = useCallback(() => {
    setCardMenu(null)
    setWireMenu(null)
    setCanvasMenu(null)
    setPicker(null)
    setInspectorMenuOpen(false)
    signals.set({ menuNodeId: null })
  }, [signals])

  const isAnythingOpen = Boolean(
    cardMenu ||
    wireMenu ||
    canvasMenu ||
    picker ||
    inspectorMenuOpen ||
    publishMenuOpen ||
    navigationPanelOpen ||
    collaboratorsPanelOpen
  )

  // Pressing anywhere else puts an open menu away, on the press itself.
  useEffect(() => {
    if (!isAnythingOpen) {
      return
    }

    const handlePress = (event: PointerEvent) => {
      const target = event.target as Element | null
      const isIn = (selector: string) => Boolean(target?.closest(selector))

      if (!isIn(".node-action-menu, .step-picker, .inspector-actions")) {
        closeMenus()
      }
      if (!isIn(".publish-split")) setPublishMenuOpen(false)
      if (!isIn(".bottom-tools-anchor")) setNavigationPanelOpen(false)
      if (!isIn(".collaboration-strip")) setCollaboratorsPanelOpen(false)
    }

    window.addEventListener("pointerdown", handlePress, true)
    return () => window.removeEventListener("pointerdown", handlePress, true)
  }, [closeMenus, isAnythingOpen])

  useEffect(() => {
    return () => {
      if (runLaunchTimerRef.current !== null) {
        window.clearTimeout(runLaunchTimerRef.current)
      }
    }
  }, [])

  const clearSelectedNode = useCallback(() => {
    setSelectedNodeId(null)
    setSelectedNodeIds([])
    // A step is only ever selected as part of its block, so it cannot outlive
    // the node's selection — left behind, its ring keeps reading as active
    // after a click on empty canvas.
    setBlockStepSelection(null)
    setNodes((next) => {
      let changed = false
      const cleared = next.map((node) => {
        if (!node.selected) {
          return node
        }

        changed = true
        return { ...node, selected: false }
      })

      return changed ? cleared : next
    })
  }, [])

  const openSelectedNode = useCallback((node: WorkflowNode) => {
    setSelectedNodeId(node.id)
    setSelectedNodeIds([node.id])
    setNodes((next) => {
      let changed = false
      const selected = next.map((candidate) => {
        const shouldSelect = candidate.id === node.id

        if (candidate.selected === shouldSelect) {
          return candidate
        }

        changed = true
        return { ...candidate, selected: shouldSelect }
      })

      return changed ? selected : next
    })
  }, [])

  const handleRun = useCallback(() => {
    setDrawerMode("run")
    clearSelectedNode()
    setIsRunLaunching(true)
    setRunLaunchKey((current) => current + 1)
    setRunActiveNodeId(null)
    setRunWaitingNodeId(null)
    closeMenus()

    if (runLaunchTimerRef.current !== null) {
      window.clearTimeout(runLaunchTimerRef.current)
    }

    runLaunchTimerRef.current = window.setTimeout(() => {
      setIsRunLaunching(false)
      runLaunchTimerRef.current = null
    }, 780)
  }, [clearSelectedNode, closeMenus])

  const completeRunLaunch = useCallback(() => {
    if (runLaunchTimerRef.current !== null) {
      window.clearTimeout(runLaunchTimerRef.current)
      runLaunchTimerRef.current = null
    }

    setIsRunLaunching(false)
  }, [])

  /**
   * Bring a block into the strip of canvas that is not covered by the open
   * side panel. Blocks that are already fully visible are left alone: yanking
   * the viewport on every selection (and on every keystroke in the inspector)
   * made the canvas feel like it was fighting the user.
   */
  /**
   * Reads a pixel length off the builder shell. The run dock publishes its live
   * height there, so the canvas can keep clear of whatever is actually docked.
   */
  const readShellLength = (name: string, fallback: number) => {
    const shell = document.querySelector(".builder-shell")

    if (!(shell instanceof HTMLElement)) {
      return fallback
    }

    const value = Number.parseFloat(
      window.getComputedStyle(shell).getPropertyValue(name)
    )

    return Number.isFinite(value) ? value : fallback
  }

  /**
   * The strip of canvas nothing is docked over, in the canvas's own
   * coordinates.
   *
   * Everything here used to be measured against the window, but the builder
   * does not start at the window's left edge — the dashboard's navigation sits
   * in front of it. Framing a node against `window.innerWidth` therefore parked
   * it under that navigation and called it visible. Measuring the shell is what
   * makes "centred" mean centred in the canvas the user can actually see.
   */
  const visibleCanvasRect = useCallback(() => {
    const shell = builderShellRef.current
    const bounds = shell?.getBoundingClientRect()
    const shellWidth = bounds?.width ?? window.innerWidth
    const shellHeight = bounds?.height ?? window.innerHeight

    const inset = readShellLength("--panel-inset", 14)
    const panel = readShellLength("--panel-w", DEFAULT_PANEL_WIDTH)

    // The step library down the left, plus a little air. It is measured
    // rather than assumed: a fixed 96px was the width of an older, narrower
    // rail, so "Fit canvas" tucked the start of every flow under the library.
    // During a run the library slides away and the canvas gets that back.
    const library = shell
      ?.querySelector<HTMLElement>(".step-library")
      ?.getBoundingClientRect()
    // On a narrow screen the library is a strip along the bottom instead, and
    // open panels are sheets over the canvas rather than a column beside it.
    const isStrip = Boolean(library && library.width > shellWidth / 2)
    const isRunning = drawerMode === "run" || drawerMode === "replay"
    const libraryRight =
      library && bounds && !isStrip ? library.right - bounds.left : 0
    const left = isRunning ? 28 : Math.max(28, libraryRight + 24)
    // The inspector and the run chat both dock right at the same width; when
    // both are open they sit side by side. The shell already carries a class
    // for the open inspector, so read that rather than depend on state that is
    // derived further down the component.
    const dockedPanels = isStrip
      ? 0
      : (shell?.classList.contains("inspector-open") ? 1 : 0) +
        (isRunning ? 1 : 0)
    const right = Math.max(
      left + 240,
      shellWidth - dockedPanels * (panel + inset) - inset
    )
    // Room for the toolbar, which lifts away once a run is on screen.
    const top = isRunning ? 28 : 84
    const bottom = Math.max(
      top + 180,
      shellHeight -
        (isRunning ? readShellLength("--dock-h", 264) + inset : 0) -
        (isStrip ? 134 : 70)
    )

    return {
      left,
      right,
      top,
      bottom,
      width: right - left,
      height: bottom - top,
      offsetX: bounds?.left ?? 0,
      offsetY: bounds?.top ?? 0,
    }
  }, [drawerMode])

  /**
   * Puts a node in the middle of the canvas the run leaves visible — between
   * the step rail and the chat panel, above the log dock. The run follows the
   * conversation, so the step that just fired is always under the eye instead
   * of somewhere off screen.
   */
  const centerNodeForRun = useCallback(
    (node: WorkflowNode, duration: number) => {
      if (!reactFlow) {
        return
      }

      const zoom = reactFlow.getZoom()
      const area = visibleCanvasRect()

      const { width, height } = sizeOf(node)

      reactFlow.setViewport(
        {
          x:
            (area.left + area.right) / 2 - (node.position.x + width / 2) * zoom,
          y:
            (area.top + area.bottom) / 2 -
            (node.position.y + height / 2) * zoom,
          zoom,
        },
        { duration }
      )
    },
    [reactFlow, visibleCanvasRect]
  )

  const revealNodeBesidePanel = useCallback(
    (node: WorkflowNode, duration: number) => {
      if (!reactFlow) {
        return
      }

      const zoom = reactFlow.getZoom()
      const size = sizeOf(node)
      const width = size.width * zoom
      const height = size.height * zoom
      const screen = reactFlow.flowToScreenPosition(node.position)
      const area = visibleCanvasRect()
      // flowToScreenPosition answers in window coordinates; the safe area is
      // measured from the shell, so bring the two into the same frame.
      const topLeft = {
        x: screen.x - area.offsetX,
        y: screen.y - area.offsetY,
      }

      const isVisible =
        topLeft.x >= area.left &&
        topLeft.x + width <= area.right &&
        topLeft.y >= area.top &&
        topLeft.y + height <= area.bottom

      if (isVisible) {
        return
      }

      const nextZoom = Math.min(1, Math.max(0.65, zoom))
      const centerX = node.position.x + width / (2 * zoom)
      const centerY = node.position.y + height / (2 * zoom)

      reactFlow.setViewport(
        {
          x: (area.left + area.right) / 2 - centerX * nextZoom,
          y: (area.top + area.bottom) / 2 - centerY * nextZoom,
          zoom: nextZoom,
        },
        { duration }
      )
    },
    [reactFlow, visibleCanvasRect]
  )

  /** Centres one node in the strip the docked panels leave visible. */
  const centerNodeInView = useCallback(
    (node: WorkflowNode, zoom: number, duration: number) => {
      if (!reactFlow) {
        return
      }

      const area = visibleCanvasRect()
      const { width, height } = sizeOf(node)

      reactFlow.setViewport(
        {
          x:
            (area.left + area.right) / 2 - (node.position.x + width / 2) * zoom,
          y:
            (area.top + area.bottom) / 2 -
            (node.position.y + height / 2) * zoom,
          zoom,
        },
        { duration }
      )
    },
    [reactFlow, visibleCanvasRect]
  )

  /**
   * Fits the whole graph into the visible strip rather than into the canvas
   * element, so "Fit canvas" never tucks the right-hand third of a flow behind
   * the open inspector. Tidying up passes where the cards are about to be.
   */
  const fitCanvas = useCallback(
    (duration = 420, cards?: WorkflowNode[]) => {
      // React Flow's own store, not our state: only it knows the sizes.
      const shown = cards ?? reactFlow?.getNodes() ?? []

      if (!reactFlow || shown.length === 0) {
        return
      }

      const area = visibleCanvasRect()
      const { x, y, zoom } = getViewportForBounds(
        getNodesBounds(shown),
        area.width,
        area.height,
        0.2,
        1,
        FIT_PADDING
      )

      reactFlow.setViewport(
        { x: x + area.left, y: y + area.top, zoom },
        { duration }
      )
    },
    [reactFlow, visibleCanvasRect]
  )

  const frameFirstView = useCallback(() => fitCanvas(0), [fitCanvas])

  const remoteCursors = useMemo(
    () =>
      (presenceMembers ?? []).flatMap((member) =>
        member.isSelf || !member.cursor ? [] : [{ ...member.cursor, ...member }]
      ),
    [presenceMembers]
  )

  // Follow the run: whichever node is waiting on the user, or just fired.
  useEffect(() => {
    const focusId = runWaitingNodeId ?? runActiveNodeId

    if (
      !focusId ||
      !reactFlow ||
      (drawerMode !== "run" && drawerMode !== "replay")
    ) {
      return
    }

    const node = nodesRef.current.find((candidate) => candidate.id === focusId)

    if (!node) {
      return
    }

    const frame = window.requestAnimationFrame(() => {
      centerNodeForRun(node, 420)
    })

    return () => window.cancelAnimationFrame(frame)
  }, [
    centerNodeForRun,
    drawerMode,
    reactFlow,
    runActiveNodeId,
    runWaitingNodeId,
  ])

  // The run is seen travelling: light runs down the wire it just took.
  const runCameFromRef = useRef<string | null>(null)
  useEffect(() => {
    const from = runCameFromRef.current
    const to = runWaitingNodeId ?? runActiveNodeId
    runCameFromRef.current = to

    const wire =
      from && to && from !== to
        ? edges.find((edge) => edge.source === from && edge.target === to)
        : undefined

    if (wire) {
      signals.set({
        pulse: { key: performance.now(), delays: new Map([[wire.id, 0]]) },
      })
    }
    // The wire is looked up when the run moves, not when the graph changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runActiveNodeId, runWaitingNodeId, signals])

  useEffect(() => {
    if (!selectedNodeId || !reactFlow) {
      return
    }

    const node = nodesRef.current.find(
      (candidate) => candidate.id === selectedNodeId
    )

    if (!node || (drawerMode !== "run" && node.type === "start")) {
      return
    }

    const frame = window.requestAnimationFrame(() => {
      revealNodeBesidePanel(node, drawerMode === "run" ? 360 : 320)
    })

    return () => window.cancelAnimationFrame(frame)
    // Deliberately keyed on the selected id, not the node object: the node
    // identity changes on every inspector keystroke.
  }, [drawerMode, reactFlow, revealNodeBesidePanel, selectedNodeId])

  const onNodesChange = useCallback((changes: NodeChange[]) => {
    setNodes((next) => applyNodeChanges(changes, next))
  }, [])

  const graph: Graph = { nodes, edges }

  /** Puts an edited graph on the canvas, opening a card in it if asked to. */
  const commitGraph = (
    next: Graph | null,
    open?: { nodeId: string; stepId?: string }
  ) => {
    if (!next) {
      return false
    }

    setNodes(open ? selectOnly(next.nodes, [open.nodeId]) : next.nodes)
    setEdges(next.edges)

    if (open) {
      setSelectedNodeId(open.nodeId)
      setSelectedNodeIds([open.nodeId])
      setBlockStepSelection(
        open.stepId ? { nodeId: open.nodeId, stepId: open.stepId } : null
      )
    }

    return true
  }

  /** Has cards that an edit moved travel there instead of jumping. */
  const glideFrom = (before: WorkflowNode[], after: WorkflowNode[]) => {
    const moved = new Map<string, Point>()

    for (const node of after) {
      const was = before.find((entry) => entry.id === node.id)?.position

      if (was && (was.x !== node.position.x || was.y !== node.position.y)) {
        moved.set(node.id, was)
      }
    }

    canvasRef.current?.glide(moved)
  }

  /**
   * Nudges a new card down until it stops sitting on an existing one. A step
   * that landed on top of another read as the step having failed to appear.
   */
  const findFreePosition = (
    wanted: Point,
    ignore: ReadonlySet<string> = new Set()
  ): Point => {
    const size = estimatedSize("block")
    const gap = 24
    let y = Math.round(wanted.y)
    const x = Math.round(wanted.x)
    const taken = nodes
      .filter(
        (node) =>
          !ignore.has(node.id) &&
          x < node.position.x + sizeOf(node).width + gap &&
          x + size.width + gap > node.position.x
      )
      .sort((a, b) => a.position.y - b.position.y)

    for (const node of taken) {
      const bottom = node.position.y + sizeOf(node).height + gap

      if (y < bottom && y + size.height + gap > node.position.y) {
        y = Math.round(bottom)
      }
    }

    return { x, y }
  }

  /** Where a wire leaving this exit starts, on the canvas. */
  const exitPoint = (nodeId: string, handle: string | null): Point | null => {
    const node = flowStore.getState().nodeInternals.get(nodeId)

    return node
      ? {
          x: node.position.x + sizeOf(node).width,
          y: node.position.y + (portY(node, "source", handle) ?? ENTRY_Y),
        }
      : null
  }

  /** The natural place for the card an exit leads to: beside it, wire level. */
  const besideExit = (
    nodeId: string,
    handle: string | null,
    ignore?: ReadonlySet<string>
  ) => {
    const exit = exitPoint(nodeId, handle) ?? { x: 0, y: 0 }

    return findFreePosition(
      { x: exit.x + CARD_GAP, y: exit.y - ENTRY_Y },
      ignore
    )
  }

  /** Where the wire a card is being put into starts, for `makeRoom`. */
  const leadInto = (edgeId: string) => {
    const edge = edges.find((entry) => entry.id === edgeId)
    const exit = edge && exitPoint(edge.source, edge.sourceHandle ?? null)

    return exit ? { ...exit, entryY: ENTRY_Y } : null
  }

  /** Adds a card holding one new step, wired in if it was asked for on a wire. */
  const addCard = (
    step: BlockStep,
    position: Point,
    {
      arrival = "appear",
      from,
      intoWire,
    }: {
      arrival?: Arrival
      from?: { source: string; sourceHandle: string | null }
      intoWire?: string
    } = {}
  ) => {
    const card: WorkflowNode = {
      ...wrapStepInBlock(step, {
        id: createId(step.type),
        position: { x: Math.round(position.x), y: Math.round(position.y) },
      }),
      // A card with no size is hidden until it has been measured. Guessing one
      // has it on screen in the very frame the ghost in the hand goes away.
      ...estimatedSize("block"),
    }
    let next: Graph = { nodes: [...nodes, card], edges }

    if (from) {
      next = connectCards(next, { ...from, target: card.id }) ?? next
    }

    if (intoWire) {
      const spliced = insertIntoWire(next, intoWire, card.id) ?? next
      next = makeRoom(spliced, card.id, CARD_WIDTH, leadInto(intoWire))
      glideFrom(spliced.nodes, next.nodes)
    }

    markArrival(card.id, arrival)
    next.edges
      .filter((edge) => !edges.some((existing) => existing.id === edge.id))
      .forEach((edge) => markArrival(edge.id))
    commitGraph(next, { nodeId: card.id, stepId: step.id })
  }

  const handleCardDragStart = (ids: string[]) => {
    closeMenus()

    // Picking up a card that is not the open one closes the panel, so it can
    // never be left showing a card other than the one in your hand.
    if (selectedNodeId && !ids.includes(selectedNodeId)) {
      clearSelectedNode()
    }
  }

  const handleCardDrop = ({ ids, positions, slot, wireId }: CardDrop) => {
    if (positions.size === 0) {
      return
    }

    const moved: Graph = {
      edges,
      nodes: nodes.map((node) => {
        const at = positions.get(node.id)

        return at
          ? {
              ...node,
              position: { x: Math.round(at.x), y: Math.round(at.y) },
            }
          : node
      }),
    }
    const card = moved.nodes.find((node) => node.id === ids[0])

    if (slot && card) {
      const steps = stepsOf(card)
      const merged = mergeCards(moved, slot.nodeId, card.id, slot.index)

      steps.forEach((step) => markArrival(step.id, "land"))
      if (
        commitGraph(
          merged,
          selectedNodeId === card.id
            ? { nodeId: slot.nodeId, stepId: steps[0]?.id }
            : undefined
        )
      ) {
        return
      }
    }

    const spliced =
      wireId && card ? insertIntoWire(moved, wireId, card.id) : null

    if (spliced && card && wireId) {
      const roomy = makeRoom(
        spliced,
        card.id,
        sizeOf(card).width,
        leadInto(wireId)
      )
      glideFrom(spliced.nodes, roomy.nodes)
      commitGraph(roomy)
      return
    }

    commitGraph(moved)
  }

  /** A step was let go: a new one from the library, or one out of a block. */
  const handleStepLand = ({ step, from }: HeldStep, landing: StepLanding) => {
    markArrival(step.id, "land")

    if (!from) {
      if (landing.kind === "slot") {
        commitGraph(insertSteps(graph, landing.nodeId, [step], landing.index), {
          nodeId: landing.nodeId,
          stepId: step.id,
        })
      } else {
        addCard(step, landing.position, {
          arrival: "land",
          intoWire: landing.kind === "wire" ? landing.edgeId : undefined,
        })
      }
      return
    }

    const origin = { nodeId: from.nodeId, stepId: step.id }
    const isOpen = selectedNodeId === from.nodeId

    if (landing.kind === "slot") {
      commitGraph(
        moveStep(graph, origin, landing),
        isOpen ? { nodeId: landing.nodeId, stepId: step.id } : undefined
      )
      return
    }

    const id = createId(step.type)
    markArrival(id, "land")
    commitGraph(
      extractStep(graph, origin, {
        id,
        position: {
          x: Math.round(landing.position.x),
          y: Math.round(landing.position.y),
        },
      }),
      isOpen ? { nodeId: id, stepId: step.id } : undefined
    )
  }

  /** The panel's own way of taking a step out: it goes beside its block. */
  const pullOutStep = (node: WorkflowNode, stepId: string) => {
    const step = stepsOf(node).find((entry) => entry.id === stepId)

    if (!step) {
      return
    }

    const id = createId(step.type)
    markArrival(id)
    commitGraph(
      extractStep(
        graph,
        { nodeId: node.id, stepId },
        {
          id,
          position: findFreePosition({
            x: node.position.x + sizeOf(node).width + CARD_GAP,
            y: node.position.y,
          }),
        }
      ),
      { nodeId: id, stepId }
    )
  }

  /** Break a block back into separate wired nodes. */
  const splitBlock = (node: WorkflowNode) => {
    closeMenus()
    const [first, ...rest] = stepsOf(node)

    if (!first || rest.length === 0) {
      return
    }

    let next: Graph = graph

    // Taking the last step out each time leaves every step leading to the next.
    for (const step of rest.slice().reverse()) {
      const id = createId(step.type)
      markArrival(id)
      next =
        extractStep(
          next,
          { nodeId: node.id, stepId: step.id },
          {
            id,
            position: {
              x:
                node.position.x +
                (rest.indexOf(step) + 1) * (CARD_WIDTH + CARD_GAP),
              y: node.position.y,
            },
          }
        ) ?? next
    }

    setBlockStepSelection(null)
    commitGraph(next)
  }

  const onEdgesChange = useCallback((changes: EdgeChange[]) => {
    setEdges((next) => applyEdgeChanges(changes, next))
  }, [])

  const handleConnect = (connection: Connection) => {
    const wire = wireInHandRef.current

    if (wire?.cancelled) {
      return
    }

    if (wire) {
      wire.connected = true
    }

    if (connection.source && connection.target) {
      commitGraph(
        connectCards(graph, {
          source: connection.source,
          sourceHandle: connection.sourceHandle,
          target: connection.target,
        })
      )
    }
  }

  const onSelectionChange = useCallback(
    ({ nodes: selected }: { nodes: Node[] }) => {
      setSelectedNodeIds(selected.map((node) => node.id))
      // The inspector edits one block at a time; a multi-selection shows the
      // bulk bar instead.
      setSelectedNodeId(selected.length === 1 ? selected[0]!.id : null)
      setInspectorMenuOpen(false)
    },
    []
  )

  const updateNodeData = useCallback((nodeId: string, data: NodeData) => {
    setNodes((next) =>
      next.map((node) => (node.id === nodeId ? { ...node, data } : node))
    )
  }, [])

  /**
   * Agent exits are ports, so editing them has to move the wires with them:
   * the first exit takes over the node's plain outgoing edge, and a deleted
   * exit leaves a wire pointing at a handle that no longer exists.
   */
  const applyAgentDataChange = (next: AgentNodeData) => {
    updateInspectorData(next)

    if (!selectedNode) {
      return
    }

    // Only the last step of a Block contributes the block's ports, so an agent
    // sitting earlier in the stack must not touch the block's own wiring.
    const steps =
      selectedNode.type === "block"
        ? ((selectedNode.data as BlockNodeData).steps ?? [])
        : []
    const ownsNodePorts =
      steps.length === 0 || steps[steps.length - 1]?.id === selectedStep?.id

    if (!ownsNodePorts) {
      return
    }

    const exitIds = new Set((next.exitConditions ?? []).map((exit) => exit.id))
    const nodeId = selectedNode.id

    setEdges((edges) =>
      edges.filter((edge) => {
        if (edge.source !== nodeId) {
          return true
        }

        return edge.sourceHandle
          ? exitIds.has(edge.sourceHandle)
          : exitIds.size === 0
      })
    )
  }

  /**
   * Reads an image into whichever inspector target is open — a standalone
   * node, or one step inside a Block.
   */
  /**
   * Uploads an Image or Card picture to storage and points the step at it.
   *
   * Pictures used to be inlined into the graph as data URLs. An ordinary photo
   * is a few megabytes of base64, which is past what one workflow document may
   * hold, so every save after it failed. The target step is fixed when the
   * upload starts: selecting something else while it runs must not land the
   * picture on the wrong step.
   */
  const uploadImageIntoInspector = async (file: File | undefined) => {
    if (!file || !selectedNode) {
      return
    }

    if (!file.type.startsWith("image/")) {
      toast.error("Choose a PNG, JPG or GIF image.")
      return
    }

    if (file.size > MAX_STEP_IMAGE_BYTES) {
      toast.error("That image is over 5 MB. Choose a smaller one.")
      return
    }

    const target = { nodeId: selectedNode.id, stepId: selectedStep?.id }
    const uploadKey = `${target.nodeId}:${target.stepId ?? ""}`

    setUploadingImageKey(uploadKey)

    try {
      const uploadUrl = await generateImageUploadUrl()
      const response = await fetch(uploadUrl, {
        method: "POST",
        headers: { "Content-Type": file.type },
        body: file,
      })

      if (!response.ok) {
        throw new Error(`Upload failed with ${response.status}`)
      }

      const { storageId } = (await response.json()) as {
        storageId: Id<"_storage">
      }
      const { url } = await resolveUploadedImage({ storageId })

      const node = nodesRef.current.find((entry) => entry.id === target.nodeId)
      const step = target.stepId
        ? (node?.data as BlockNodeData | undefined)?.steps?.find(
            (entry) => entry.id === target.stepId
          )
        : undefined
      const current = (step?.data ?? node?.data) as
        | ImageNodeData
        | CardNodeData
        | undefined

      if (!node || !current) {
        return
      }

      const next = {
        ...current,
        source: "upload",
        url,
        alt: current.alt || file.name,
        fileName: file.name,
      } as NodeData

      if (target.stepId) {
        updateBlockStepData(target.nodeId, target.stepId, next)
      } else {
        updateNodeData(target.nodeId, next)
      }
    } catch (error) {
      console.error("Image upload failed", error)
      toast.error(readableError(error, "The image could not be uploaded."))
    } finally {
      setUploadingImageKey((current) =>
        current === uploadKey ? null : current
      )
    }
  }

  const formatRichText = useCallback(
    (
      format: MessageFormat,
      editor: HTMLElement | null,
      onSync: (html: string) => void
    ) => {
      if (!editor) {
        return
      }

      editor.focus()

      if (format === "link") {
        const selection = window.getSelection()
        if (!selection || selection.isCollapsed) {
          document.execCommand(
            "insertHTML",
            false,
            '<a href="https://" target="_blank" rel="noreferrer">link</a>'
          )
        } else {
          document.execCommand("createLink", false, "https://")
        }
      } else {
        const commands: Record<Exclude<MessageFormat, "link">, string> = {
          bold: "bold",
          italic: "italic",
          underline: "underline",
          strike: "strikeThrough",
        }
        document.execCommand(commands[format], false)
      }

      onSync(editor.innerHTML)
    },
    []
  )

  const patchNodeData = useCallback(
    (nodeId: string, patch: Partial<NodeData>) => {
      setNodes((next) =>
        next.map((node) =>
          node.id === nodeId
            ? { ...node, data: { ...node.data, ...patch } }
            : node
        )
      )
    },
    []
  )

  const renameNodeInline = useCallback(
    (nodeId: string, name: string) => {
      patchNodeData(nodeId, { customName: name })
    },
    [patchNodeData]
  )

  const openPicker = (target: PickerTarget, point: Point) => {
    closeMenus()
    setPicker({
      target,
      at: placeMenu(builderShellRef.current, point, PICKER_SIZE),
    })
  }

  /**
   * Clicking a step in the library adds it, the same as dragging it out does:
   * beside whatever is selected, and wired up, because that is what somebody
   * was going to do with it anyway.
   */
  const addStepFromLibrary = (type: NodeType) => {
    const anchor =
      nodes.find((node) => node.id === selectedNodeId) ??
      nodes[nodes.length - 1]

    if (!anchor) {
      return
    }

    const steps = stepsOf(anchor)
    const last = steps[steps.length - 1]
    // Only the plain "next" exit, and only while it leads nowhere: guessing at
    // one of several branches would put the step on the wrong one.
    const carriesOn =
      !last ||
      (stepPorts(last).length === 0 &&
        last.type !== "end" &&
        last.type !== "callForward")
    const isFree =
      carriesOn &&
      !edges.some((edge) => edge.source === anchor.id && !edge.sourceHandle)

    addCard(makeStep(type), besideExit(anchor.id, null), {
      from: isFree ? { source: anchor.id, sourceHandle: null } : undefined,
    })
  }

  /** A place in the middle of a wire that reads left to right. */
  const middleOfWire = (edge: WorkflowEdge): Point => {
    const source = nodes.find((node) => node.id === edge.source)
    const target = nodes.find((node) => node.id === edge.target)

    if (!source || !target) {
      return { x: 0, y: 0 }
    }

    if (target.position.x < source.position.x) {
      return findFreePosition({
        x: (source.position.x + target.position.x) / 2,
        y: Math.max(source.position.y, target.position.y),
      })
    }

    // What follows is about to be moved along, so it is not in the way.
    const following = new Set(
      nodes
        .filter((node) => node.position.x >= target.position.x)
        .map((node) => node.id)
    )

    return besideExit(source.id, edge.sourceHandle ?? null, following)
  }

  const pickStep = (type: NodeType) => {
    const target = picker?.target
    closeMenus()

    if (!target) {
      return
    }

    if (target.kind === "library") {
      addStepFromLibrary(type)
    } else if (target.kind === "canvas") {
      addCard(
        makeStep(type),
        findFreePosition({
          x: target.position.x - ENTRY_Y,
          y: target.position.y - ENTRY_Y,
        })
      )
    } else if (target.kind === "wire-end") {
      const { to, source, sourceHandle } = target

      addCard(
        makeStep(type),
        findFreePosition({ x: to.x, y: to.y - ENTRY_Y }),
        { from: { source, sourceHandle } }
      )
    } else {
      const wire = edges.find((edge) => edge.id === target.edgeId)

      if (wire) {
        addCard(makeStep(type), middleOfWire(wire), { intoWire: wire.id })
      }
    }
  }

  const handleCanvasPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const screenPoint = {
        x: event.clientX,
        y: event.clientY,
      }

      lastCanvasPointerRef.current = screenPoint

      if (!workflowId || !reactFlow) {
        return
      }

      const flowPoint = reactFlow.screenToFlowPosition(screenPoint)
      const previous = lastFlowCursorRef.current
      lastFlowCursorRef.current = flowPoint
      const now = Date.now()

      // Each broadcast is a Convex write that every subscriber re-reads, so
      // rate-limit it and drop sub-pixel jitter rather than streaming frames.
      if (now - lastCursorSentAtRef.current < CURSOR_BROADCAST_MS) {
        return
      }

      if (
        previous &&
        Math.abs(previous.x - flowPoint.x) < CURSOR_MOVE_EPSILON &&
        Math.abs(previous.y - flowPoint.y) < CURSOR_MOVE_EPSILON
      ) {
        return
      }

      lastCursorSentAtRef.current = now
      void movePresenceCursor({
        workflowId,
        cursorX: flowPoint.x,
        cursorY: flowPoint.y,
        selectedNodeId: selectedNodeIdRef.current,
      }).catch(() => undefined)
    },
    [movePresenceCursor, reactFlow, workflowId]
  )

  /** Marks the card a wire would join, wherever on it the pointer is. */
  const trackWire = useCallback(
    (event: PointerEvent) => {
      const wire = wireInHandRef.current
      const id = cardUnder({ x: event.clientX, y: event.clientY })?.id
      const card = nodesRef.current.find((node) => node.id === id)

      signals.set({
        connectNodeId:
          wire?.fromExit &&
          card &&
          card.id !== wire.source &&
          card.type !== "start"
            ? card.id
            : null,
      })
    },
    [signals]
  )

  const dropWire = useCallback(() => {
    window.removeEventListener("pointermove", trackWire)
    signals.set({ connectNodeId: null })
    wireInHandRef.current = null
  }, [signals, trackWire])

  useEffect(() => dropWire, [dropWire])

  const handleConnectStart: OnConnectStart = (event, params) => {
    closeMenus()
    clearSelectedNode()
    setDrawerMode(null)

    if (!params.nodeId) {
      return
    }

    wireInHandRef.current = {
      source: params.nodeId,
      sourceHandle: params.handleId,
      fromExit: params.handleType === "source",
      origin: getPointerClientPoint(event),
      isRewiring: Boolean(
        (event.target as Element | null)?.closest(".react-flow__edgeupdater")
      ),
      connected: false,
      cancelled: false,
    }
    window.addEventListener("pointermove", trackWire)
  }

  /**
   * A wire was let go. Anywhere on a card connects to it. On open canvas, or
   * back on the exit it came from, it asks which step should go there.
   */
  const handleConnectEnd = (event: MouseEvent | TouchEvent) => {
    const wire = wireInHandRef.current
    const reached = signals.get().connectNodeId
    dropWire()
    ignorePaneClickUntilRef.current = performance.now() + 80

    if (
      !wire ||
      wire.connected ||
      wire.cancelled ||
      !wire.fromExit ||
      !reactFlow
    ) {
      return
    }

    const { source, sourceHandle } = wire

    if (reached) {
      commitGraph(
        connectCards(graph, { source, sourceHandle, target: reached })
      )
      return
    }

    const point = getPointerClientPoint(event)
    const from = exitPoint(source, sourceHandle)
    const isPress =
      Math.hypot(point.x - wire.origin.x, point.y - wire.origin.y) < 6

    if (!from || isOverChrome(point) || (isPress && wire.isRewiring)) {
      return
    }

    if (isPress) {
      const beside = besideExit(source, sourceHandle)
      const to = { x: beside.x, y: beside.y + ENTRY_Y }

      openPicker(
        { kind: "wire-end", source, sourceHandle, from, to },
        reactFlow.flowToScreenPosition(to)
      )
    } else if (!cardUnder(point)) {
      openPicker(
        {
          kind: "wire-end",
          source,
          sourceHandle,
          from,
          to: reactFlow.screenToFlowPosition(point),
        },
        point
      )
    }
  }

  const openCardMenu = useCallback(
    (nodeId: string, point: Point) => {
      closeMenus()
      setCardMenu({
        nodeId,
        at: placeMenu(builderShellRef.current, point, MENU_SIZE.card),
      })
      signals.set({ menuNodeId: nodeId })
    },
    [closeMenus, signals]
  )

  const handleNodeClick = (event: ReactMouseEvent, node: Node) => {
    openSelectedNode(node as WorkflowNode)
    setDrawerMode(null)
    closeMenus()

    // A press on the card itself, not on one of its steps, means the card.
    if (!(event.target as Element).closest(".block-step")) {
      setBlockStepSelection(null)
    }
  }

  const closeInspector = useCallback(() => {
    clearSelectedNode()
    closeMenus()
  }, [clearSelectedNode, closeMenus])

  const handleNodeContextMenu = (event: ReactMouseEvent, node: Node) => {
    event.preventDefault()

    if (node.id !== selectedNodeId) {
      clearSelectedNode()
    }

    openCardMenu(node.id, { x: event.clientX, y: event.clientY })
  }

  const handleEdgeClick = (event: ReactMouseEvent, edge: Edge) => {
    const point = { x: event.clientX, y: event.clientY }

    event.stopPropagation()
    clearSelectedNode()
    setDrawerMode(null)
    closeMenus()
    setWireMenu({
      edgeId: edge.id,
      point,
      at: placeMenu(builderShellRef.current, point, MENU_SIZE.wire),
    })
  }

  const handlePaneClick = () => {
    if (performance.now() >= ignorePaneClickUntilRef.current) {
      closeInspector()
    }
  }

  const handlePaneContextMenu = (event: ReactMouseEvent) => {
    event.preventDefault()

    if (!reactFlow) {
      return
    }

    const screen = { x: event.clientX, y: event.clientY }

    clearSelectedNode()
    setDrawerMode(null)
    closeMenus()
    setCanvasMenu({
      screen,
      flow: reactFlow.screenToFlowPosition(screen),
      at: placeMenu(builderShellRef.current, screen, MENU_SIZE.canvas),
    })
  }

  /** A preset replaces a hand-picked hue: a card has one colour at a time. */
  const setBlockColor = (nodeId: string, color: BlockColor) =>
    patchNodeData(nodeId, { blockColor: color, customColor: undefined })

  const patchWire = (
    edgeId: string,
    patch: { color?: string; label?: string }
  ) =>
    setEdges((current) =>
      current.map((edge) =>
        edge.id === edgeId
          ? {
              ...edge,
              data: { ...edge.data, ...patch },
              style: patch.color
                ? { ...edge.style, ...buildEdgeStyle(patch.color) }
                : edge.style,
            }
          : edge
      )
    )

  const deleteWires = (ids: string[]) => {
    setEdges((current) => current.filter((edge) => !ids.includes(edge.id)))
    closeMenus()
  }

  const copyToClipboard = (ids: string[]) => {
    const copied = copyCards(graph, ids)

    if (copied.nodes.length > 0) {
      setClipboard(copied)
    }
    closeMenus()
  }

  /** Puts copied cards down with the top-left of the group at this point. */
  /** Moves the canvas no further than it takes to bring these into view. */
  const bringIntoView = (cards: WorkflowNode[]) => {
    if (!reactFlow) {
      return
    }

    const { x, y, zoom } = reactFlow.getViewport()
    const area = visibleCanvasRect()
    const bounds = getNodesBounds(cards)
    const left = bounds.x * zoom + x
    const top = bounds.y * zoom + y
    const right = left + bounds.width * zoom
    const bottom = top + bounds.height * zoom

    if (right - left > area.width || bottom - top > area.height) {
      fitCanvas(420, cards)
      return
    }

    const by = {
      x: Math.max(0, area.left - left) - Math.max(0, right - area.right),
      y: Math.max(0, area.top - top) - Math.max(0, bottom - area.bottom),
    }

    if (by.x !== 0 || by.y !== 0) {
      reactFlow.setViewport(
        { x: x + by.x, y: y + by.y, zoom },
        { duration: 420 }
      )
    }
  }

  const placeCopies = (source: Graph, at: Point) => {
    // Copied again, so pasting twice never makes two cards with one id.
    const copies = copyCards(
      source,
      source.nodes.map((node) => node.id)
    )

    if (copies.nodes.length === 0) {
      return
    }

    const left = Math.min(...copies.nodes.map((node) => node.position.x))
    const top = Math.min(...copies.nodes.map((node) => node.position.y))
    const placed = copies.nodes.map((node) => ({
      ...node,
      position: {
        x: Math.round(node.position.x - left + at.x),
        y: Math.round(node.position.y - top + at.y),
      },
    }))
    const ids = placed.map((node) => node.id)

    ids.forEach((id) => markArrival(id))
    setNodes(selectOnly([...nodes, ...placed], ids))
    setEdges([...edges, ...copies.edges])
    setSelectedNodeIds(ids)
    setSelectedNodeId(ids.length === 1 ? ids[0]! : null)
    setBlockStepSelection(null)
    closeMenus()
    bringIntoView(placed)
  }

  const duplicateCards = (ids: string[]) => {
    const originals = nodes.filter(
      (node) => ids.includes(node.id) && node.type !== "start"
    )

    if (originals.length === 0) {
      return
    }

    const bounds = getNodesBounds(originals)
    const below = { x: bounds.x, y: bounds.y + bounds.height + 32 }

    placeCopies(
      copyCards(graph, ids),
      originals.length === 1 ? findFreePosition(below) : below
    )
  }

  /** Removes cards, with a way back that puts exactly these ones back. */
  const deleteCards = (ids: string[]) => {
    const gone = nodes.filter(
      (node) => ids.includes(node.id) && node.type !== "start"
    )
    closeMenus()

    if (gone.length === 0) {
      return
    }

    const next = removeCards(
      graph,
      gone.map((node) => node.id)
    )
    const changed = edges.filter((edge) => !next.edges.includes(edge))

    fadeOutCards(
      builderShellRef.current,
      gone.map((node) => node.id)
    )
    clearSelectedNode()
    commitGraph(next)
    toast(
      gone.length === 1 ? "Block deleted" : `${gone.length} blocks deleted`,
      {
        action: {
          label: "Undo",
          onClick: () => {
            gone.forEach((node) => markArrival(node.id))
            setNodes((current) => [
              ...current,
              ...gone.filter(
                (node) => !current.some((entry) => entry.id === node.id)
              ),
            ])
            setEdges((current) => [
              ...current.filter(
                (edge) => !changed.some((entry) => entry.id === edge.id)
              ),
              ...changed,
            ])
          },
        },
      }
    )
  }

  const deleteStep = (nodeId: string, stepId: string) => {
    const node = nodes.find((entry) => entry.id === nodeId)

    if (node && stepsOf(node).length > 1) {
      commitGraph(removeStep(graph, { nodeId, stepId }))
      setBlockStepSelection(null)
    } else {
      deleteCards([nodeId])
    }
  }

  const selectEverything = () => {
    const ids = nodes
      .filter((node) => node.type !== "start")
      .map((node) => node.id)

    closeMenus()
    setBlockStepSelection(null)
    setNodes(selectOnly(nodes, ids))
    setSelectedNodeIds(ids)
    setSelectedNodeId(ids.length === 1 ? ids[0]! : null)
  }

  /** Lines the whole flow up, then shows all of it. */
  const tidyUp = () => {
    const internals = flowStore.getState().nodeInternals
    const places = tidyLayout(
      nodes.map((node) => ({
        id: node.id,
        ...node.position,
        ...sizeOf(node),
        entryY: ENTRY_Y,
      })),
      edges.map((edge) => ({
        source: edge.source,
        target: edge.target,
        exitY:
          portY(internals.get(edge.source), "source", edge.sourceHandle) ??
          ENTRY_Y,
      })),
      nodes.find((node) => node.type === "start")?.id
    )
    const next = nodes.map((node) => ({
      ...node,
      position: places.get(node.id) ?? node.position,
    }))

    closeMenus()
    glideFrom(nodes, next)
    setNodes(next)
    fitCanvas(520, next)
  }

  const returnToStart = () => {
    const start = nodes.find((node) => node.type === "start")

    closeMenus()
    if (start) {
      centerNodeInView(start, DEFAULT_ZOOM, 420)
    }
  }

  const createComponentFromNode = async (node: WorkflowNode) => {
    closeMenus()

    if (node.type === "start") {
      toast("Start cannot be converted into a component.")
      return
    }

    // A component returns to a single point, so a block whose exits fan out
    // cannot survive extraction. Refuse rather than silently drop branches.
    const outgoing = edges.filter((edge) => edge.source === node.id)

    if (outgoing.length > 1) {
      toast.error("That block has multiple exits")
      return
    }

    if (isCreatingComponent) {
      return
    }

    setIsCreatingComponent(true)

    const previousName = getNodeDisplayName(node)
    const componentName = `${previousName} component`

    try {
      const startNodeId = createId("start")
      const innerNodeId = createId(node.type ?? "node")
      const definition: WorkflowDefinition = {
        schemaVersion: WORKFLOW_SCHEMA_VERSION,
        name: componentName,
        description: `Extracted from ${workflowName.trim() || "a workflow"}.`,
        nodes: [
          {
            id: startNodeId,
            type: "start",
            position: { x: 160, y: 220 },
            data: { label: "Start" },
          },
          {
            id: innerNodeId,
            type: node.type as NodeType,
            position: { x: 460, y: 190 },
            data: cloneNodeData(node.data),
          },
        ],
        edges: [
          {
            id: createId("edge"),
            source: startNodeId,
            target: innerNodeId,
            sourceHandle: null,
            targetHandle: null,
            data: null,
          },
        ],
      }

      const saved = (await saveWorkflow({
        name: componentName,
        description: definition.description ?? null,
        definition,
      })) as WorkflowRecord

      // activate:false so extracting a block never steals activation from the
      // workflow that is actually live.
      await publishWorkflow({ workflowId: saved.id, activate: false })

      // Keep the node id so existing connections stay attached.
      setNodes((next) =>
        next.map((candidate) =>
          candidate.id === node.id
            ? {
                ...candidate,
                type: "component",
                data: {
                  label: "Component",
                  customName: previousName,
                  blockColor: candidate.data.blockColor,
                  workflowId: saved.id,
                  workflowName: componentName,
                  inputs: [],
                } as NodeData,
              }
            : candidate
        )
      )
      // The single remaining exit leaves the component's unnamed handle.
      setEdges((next) =>
        next.map((edge) =>
          edge.source === node.id ? { ...edge, sourceHandle: null } : edge
        )
      )

      toast.success(`${componentName} created`)
    } catch (error) {
      console.error("Failed to create component", error)
      toast.error("Could not create component")
    } finally {
      setIsCreatingComponent(false)
    }
  }

  const captureGraph = useCallback(
    (): GraphSnapshot => ({
      nodes: nodes.map((node) => ({
        id: node.id,
        type: node.type as NodeType,
        position: { ...node.position },
        data: node.data,
      })),
      edges: edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        sourceHandle: edge.sourceHandle ?? null,
        targetHandle: edge.targetHandle ?? null,
        data: edge.data ?? null,
      })),
    }),
    [edges, nodes]
  )

  const restoreGraph = (snapshot: GraphSnapshot) => {
    const definition: WorkflowDefinition = {
      schemaVersion: WORKFLOW_SCHEMA_VERSION,
      name: "",
      nodes: snapshot.nodes,
      edges: snapshot.edges,
    }
    const next = nodesFromDefinition(definition, nodes)
    const kept = new Set(next.map((node) => node.id))

    isRestoringHistoryRef.current = true
    fadeOutCards(
      builderShellRef.current,
      nodes.filter((node) => !kept.has(node.id)).map((node) => node.id)
    )
    next
      .filter((node) => !nodes.some((entry) => entry.id === node.id))
      .forEach((node) => markArrival(node.id))
    glideFrom(nodes, next)
    setNodes(selectOnly(next, []))
    setEdges(edgesFromDefinition(definition))
    clearSelectedNode()
    closeMenus()
  }

  /** Files the graph as an undo step if it has changed since the last one. */
  const settleHistory = useCallback(() => {
    const current = captureGraph()
    const previous = lastSettledGraphRef.current
    lastSettledGraphRef.current = current

    if (!previous || stableSerialize(previous) === stableSerialize(current)) {
      return
    }

    historyRef.current.past.push(previous)

    if (historyRef.current.past.length > 60) {
      historyRef.current.past.shift()
    }

    historyRef.current.future = []
    setHistoryVersion((version) => version + 1)
  }, [captureGraph])

  // Snapshot once the graph stops changing, so a drag or a burst of typing is
  // a single undo step rather than dozens.
  useEffect(() => {
    if (isRestoringHistoryRef.current) {
      isRestoringHistoryRef.current = false
      lastSettledGraphRef.current = captureGraph()
      return
    }

    const timer = window.setTimeout(settleHistory, 420)

    return () => window.clearTimeout(timer)
  }, [captureGraph, settleHistory])

  const stepHistory = (direction: "undo" | "redo") => {
    // An edit made a moment ago may not have been filed yet. Without this,
    // undoing straight after it took back the edit before it instead.
    settleHistory()

    const { past, future } = historyRef.current
    const [from, to] = direction === "undo" ? [past, future] : [future, past]
    const snapshot = from.pop()

    if (snapshot) {
      to.push(captureGraph())
      restoreGraph(snapshot)
      setHistoryVersion((version) => version + 1)
    }
  }

  const undoGraph = () => stepHistory("undo")
  const redoGraph = () => stepHistory("redo")

  const canUndo = historyRef.current.past.length > 0
  const canRedo = historyRef.current.future.length > 0
  void historyVersion

  /**
   * Where a keyboard-created step lands: under the pointer when it is over the
   * canvas, otherwise in the middle of the strip the panels leave visible.
   */
  const keyboardPoint = (): Point => {
    const area = visibleCanvasRect()

    return (
      lastCanvasPointerRef.current ?? {
        x: area.offsetX + (area.left + area.right) / 2,
        y: area.offsetY + (area.top + area.bottom) / 2,
      }
    )
  }

  /**
   * One listener for the whole builder, installed once. It reads the latest
   * render through a ref, so the shortcuts always see current state without
   * re-subscribing on every keystroke or selection change.
   */
  const handleBuilderKeyDownRef = useRef<(event: KeyboardEvent) => void>(
    () => undefined
  )

  useEffect(() => {
    handleBuilderKeyDownRef.current = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isEditableTarget(event.target)) {
        return
      }

      // A dialog over the canvas has the keyboard to itself.
      if (document.querySelector('[aria-modal="true"]')) {
        return
      }

      if (event.key === "Escape") {
        const wire = wireInHandRef.current

        if (wire) {
          wire.cancelled = true
          signals.set({ connectNodeId: null })
          flowStore.getState().cancelConnection()
          return
        }

        // One press, one thing: a menu first, then the panel behind it.
        if (isAnythingOpen) {
          closeMenus()
          setPublishMenuOpen(false)
          setNavigationPanelOpen(false)
          setCollaboratorsPanelOpen(false)
          return
        }

        setValidationIssues(null)
        closeInspector()
        return
      }

      const withCommand = event.metaKey || event.ctrlKey

      if (withCommand) {
        if (event.altKey) {
          return
        }

        const key = event.key.toLowerCase()

        const chosen =
          selectedNodeIds.length > 0
            ? selectedNodeIds
            : selectedNodeId
              ? [selectedNodeId]
              : []

        if (key === "c" && !event.shiftKey) {
          // Text selected in a panel is what somebody means to copy.
          if (chosen.length === 0 || window.getSelection()?.toString()) return
          event.preventDefault()
          copyToClipboard(chosen)
          return
        }

        if (key === "v" && !event.shiftKey) {
          if (!clipboard || !reactFlow) return
          event.preventDefault()
          placeCopies(
            clipboard,
            reactFlow.screenToFlowPosition(keyboardPoint())
          )
          return
        }

        if (key === "d" && !event.shiftKey) {
          event.preventDefault()
          duplicateCards(chosen)
          return
        }

        if (key === "a" && !event.shiftKey) {
          event.preventDefault()
          selectEverything()
          return
        }

        if (key === "z") {
          event.preventDefault()
          if (event.shiftKey) {
            redoGraph()
          } else {
            undoGraph()
          }
          return
        }

        if (key === "y") {
          event.preventDefault()
          redoGraph()
        }

        return
      }

      if (event.altKey || event.shiftKey) {
        // "+" arrives shifted on most layouts; everything else stays unmodified.
        if (event.key !== "+") return
      }

      const quickAdd = CANVAS_QUICK_ADD.find(
        (entry) => entry.key.toLowerCase() === event.key.toLowerCase()
      )

      if (quickAdd && reactFlow) {
        event.preventDefault()
        addCard(
          makeStep(quickAdd.type),
          findFreePosition(reactFlow.screenToFlowPosition(keyboardPoint()))
        )
        return
      }

      if (event.key === "Backspace" || event.key === "Delete") {
        event.preventDefault()

        if (selectedNodeIds.length > 1) {
          deleteCards(selectedNodeIds)
        } else if (
          blockStepSelection &&
          blockStepSelection.nodeId === selectedNodeId
        ) {
          deleteStep(blockStepSelection.nodeId, blockStepSelection.stepId)
        } else if (selectedNodeId) {
          deleteCards([selectedNodeId])
        } else {
          deleteWires(
            edges.filter((edge) => edge.selected).map((edge) => edge.id)
          )
        }
        return
      }

      const shortcuts: Record<string, () => void> = {
        "/": () => {
          const point = keyboardPoint()

          if (reactFlow) {
            openPicker(
              {
                kind: "canvas",
                position: reactFlow.screenToFlowPosition(point),
              },
              point
            )
          }
        },
        f: () => fitCanvas(),
        t: tidyUp,
        s: returnToStart,
        "0": () => reactFlow?.zoomTo(1, { duration: 200 }),
        "+": () => reactFlow?.zoomIn({ duration: 200 }),
        "=": () => reactFlow?.zoomIn({ duration: 200 }),
        "-": () => reactFlow?.zoomOut({ duration: 200 }),
        _: () => reactFlow?.zoomOut({ duration: 200 }),
      }
      const run = shortcuts[event.key.toLowerCase()]

      if (run) {
        event.preventDefault()
        run()
      }
    }
  })

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) =>
      handleBuilderKeyDownRef.current(event)

    // React Flow reads Escape on a focused card or wire as "select it" when it
    // was not selected, so closing a card's menu opened its panel. Escape is
    // the builder's alone. This sits on the document, so a drag in progress,
    // which listens on the window, still gets it first.
    const handleEscape = (event: KeyboardEvent) => {
      const { target } = event

      if (
        event.key !== "Escape" ||
        !(target instanceof HTMLElement || target instanceof SVGElement) ||
        isEditableTarget(target) ||
        !target.closest(".react-flow__node, .react-flow__edge")
      ) {
        return
      }

      event.stopPropagation()
      target.blur()
      handleBuilderKeyDownRef.current(event)
    }

    window.addEventListener("keydown", handleKeyDown)
    document.addEventListener("keydown", handleEscape, true)

    return () => {
      window.removeEventListener("keydown", handleKeyDown)
      document.removeEventListener("keydown", handleEscape, true)
    }
  }, [])

  const toDefinition = useCallback(
    (): WorkflowDefinition =>
      JSON.parse(
        JSON.stringify({
          schemaVersion: WORKFLOW_SCHEMA_VERSION,
          id: workflowId ?? undefined,
          name: workflowName.trim() || "Untitled workflow",
          description: workflowDescription.trim() || undefined,
          nodes: nodes.map((node) => ({
            id: node.id,
            type: node.type as NodeType,
            position: node.position,
            data: node.data,
          })),
          edges: edges.map((edge) => ({
            id: edge.id,
            source: edge.source,
            target: edge.target,
            sourceHandle: edge.sourceHandle ?? null,
            targetHandle: edge.targetHandle ?? null,
            data: edge.data ?? null,
          })),
        })
      ) as WorkflowDefinition,
    [edges, nodes, workflowDescription, workflowId, workflowName]
  )

  const applyDefinitionToState = useCallback(
    (definition: WorkflowDefinition) => {
      const nextDefinition = cloneWorkflowDefinition(definition)

      pendingAppliedDefinitionRef.current = nextDefinition
      setNodes((current) => nodesFromDefinition(nextDefinition, current))
      setEdges(edgesFromDefinition(nextDefinition))
      setWorkflowName(nextDefinition.name)
      setWorkflowDescription(nextDefinition.description ?? "")
    },
    []
  )

  useEffect(() => {
    toDefinitionRef.current = toDefinition
    pendingAppliedDefinitionRef.current = null
  }, [toDefinition])

  /** The graph as it stands, including an apply React has not rendered yet. */
  const readCurrentDefinition = useCallback(
    () => pendingAppliedDefinitionRef.current ?? toDefinitionRef.current(),
    []
  )

  /**
   * Makes the graph now on screen the undo baseline. `clear` also forgets the
   * history: after a load or a collaborator's change, stepping back would put
   * back a graph that no longer describes this workflow — at worst another
   * workflow's, or an empty canvas that live sync would then save.
   */
  const resetUndoBaseline = useCallback((clear: boolean) => {
    isRestoringHistoryRef.current = true

    if (clear) {
      historyRef.current = { past: [], future: [] }
      setHistoryVersion((version) => version + 1)
    }
  }, [])

  const flushLiveSync = useCallback(() => {
    if (!workflowId || !hasLoadedWorkflowRef.current) {
      return
    }

    if (liveSyncInFlightRef.current) {
      pendingLiveSyncRef.current = true
      return
    }

    const currentDefinition = readCurrentDefinition()
    const currentBaseDefinition = lastSyncedDefinitionRef.current

    if (
      !currentBaseDefinition ||
      definitionsEqual(currentBaseDefinition, currentDefinition)
    ) {
      pendingLiveSyncRef.current = false
      return
    }

    liveSyncInFlightRef.current = true
    inFlightDefinitionRef.current = currentDefinition
    setSaveState("saving")

    void syncLiveWorkflow({
      workflowId,
      name: currentDefinition.name,
      description: currentDefinition.description ?? null,
      definition: currentDefinition,
      baseDefinition: currentBaseDefinition,
    })
      .then((record) => {
        const syncedDefinition = normalizeLoadedWorkflowDefinition(
          record as WorkflowRecord
        )
        const latestDefinition = readCurrentDefinition()

        setSaveState("saved")
        lastSyncedDefinitionRef.current = syncedDefinition
        lastRemoteUpdatedAtRef.current = Math.max(
          lastRemoteUpdatedAtRef.current,
          record.updatedAt
        )

        if (
          latestDefinition &&
          definitionsEqual(latestDefinition, currentDefinition) &&
          !definitionsEqual(latestDefinition, syncedDefinition)
        ) {
          // The server folded a collaborator's edit into ours.
          resetUndoBaseline(true)
          applyDefinitionToState(syncedDefinition)
        }
      })
      .catch((error: unknown) => {
        // This used to be swallowed: somebody could build for an hour on a
        // dropped connection and be told nothing.
        console.error("Failed to save workflow changes", error)
        setSaveState("failed")
        window.setTimeout(() => flushLiveSyncRef.current?.(), 4000)
      })
      .finally(() => {
        liveSyncInFlightRef.current = false
        inFlightDefinitionRef.current = null

        if (pendingLiveSyncRef.current) {
          pendingLiveSyncRef.current = false
          window.setTimeout(() => flushLiveSyncRef.current?.(), 0)
        }
      })
  }, [
    applyDefinitionToState,
    readCurrentDefinition,
    resetUndoBaseline,
    syncLiveWorkflow,
    workflowId,
  ])

  useEffect(() => {
    flushLiveSyncRef.current = flushLiveSync
  }, [flushLiveSync])

  /*
   * Schedule a sync whenever the graph settles. The comparison against the
   * last synced definition lives in flushLiveSync, so it runs once per pause
   * rather than serialising the whole graph on every frame of a drag.
   */
  useEffect(() => {
    if (!workflowId || !hasLoadedWorkflowRef.current) {
      return
    }

    if (liveSyncTimerRef.current !== null) {
      window.clearTimeout(liveSyncTimerRef.current)
    }

    liveSyncTimerRef.current = window.setTimeout(() => {
      liveSyncTimerRef.current = null
      flushLiveSyncRef.current?.()
    }, 420)
  }, [edges, nodes, workflowDescription, workflowId, workflowName])

  useEffect(() => {
    if (!loadedWorkflow) {
      return
    }

    const incomingDefinition = normalizeLoadedWorkflowDefinition(loadedWorkflow)
    const isInitialLoad = loadedWorkflowRef.current !== loadedWorkflow.id

    if (!isInitialLoad) {
      /*
       * Our own write coming back is recognised by what it contains — the
       * graph this tab last synced, or the one it is sending right now — not
       * by who wrote it. Keying on the author treated a second tab of the
       * same person as an echo: its edit was never shown here, yet became the
       * merge base, so the next change in this tab deleted it on the server.
       */
      const syncedBase = lastSyncedDefinitionRef.current
      const inFlight = inFlightDefinitionRef.current
      const isEcho =
        (syncedBase && definitionsEqual(syncedBase, incomingDefinition)) ||
        (inFlight && definitionsEqual(inFlight, incomingDefinition))

      if (isEcho || loadedWorkflow.updatedAt < lastRemoteUpdatedAtRef.current) {
        if (isEcho) {
          lastSyncedDefinitionRef.current = incomingDefinition
        }
        lastRemoteUpdatedAtRef.current = Math.max(
          lastRemoteUpdatedAtRef.current,
          loadedWorkflow.updatedAt
        )
        return
      }
    }

    const baseDefinition = lastSyncedDefinitionRef.current
    const localDefinition = readCurrentDefinition()
    const hasLocalChanges = Boolean(
      !isInitialLoad &&
      baseDefinition &&
      !definitionsEqual(baseDefinition, localDefinition)
    )
    const nextDefinition =
      hasLocalChanges && baseDefinition
        ? mergeWorkflowDefinitions(
            baseDefinition,
            localDefinition,
            incomingDefinition
          )
        : incomingDefinition
    const selectedNodeStillExists = selectedNodeIdRef.current
      ? nextDefinition.nodes.some(
          (node) => node.id === selectedNodeIdRef.current
        )
      : true

    lastSyncedDefinitionRef.current = incomingDefinition
    resetUndoBaseline(true)
    applyDefinitionToState(nextDefinition)
    setWorkflowId(loadedWorkflow.id)
    loadedWorkflowRef.current = loadedWorkflow.id
    hasLoadedWorkflowRef.current = true
    lastRemoteUpdatedAtRef.current = loadedWorkflow.updatedAt

    if (isInitialLoad) {
      clearSelectedNode()
      setDrawerMode(null)
      closeMenus()
      setSaveState("saved")
      // The canvas frames the new graph itself, once it has measured it.
      setViewKey(loadedWorkflow.id)
    } else if (!selectedNodeStillExists) {
      clearSelectedNode()
      closeMenus()
    }
  }, [
    applyDefinitionToState,
    clearSelectedNode,
    closeMenus,
    loadedWorkflow,
    readCurrentDefinition,
    resetUndoBaseline,
  ])

  // Leaving by any route — the sidebar, the back button, a closing tab — sends
  // what is still waiting in the debounce instead of dropping it.
  useEffect(() => {
    const flushPending = () => {
      if (liveSyncTimerRef.current !== null) {
        window.clearTimeout(liveSyncTimerRef.current)
        liveSyncTimerRef.current = null
      }
      flushLiveSyncRef.current?.()
    }

    window.addEventListener("pagehide", flushPending)

    return () => {
      window.removeEventListener("pagehide", flushPending)
      flushPending()
    }
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => {
      setPresenceNow(Date.now())
    }, 10_000)

    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!workflowId) {
      return
    }

    const sendHeartbeat = () => {
      const cursor = lastFlowCursorRef.current
      void heartbeatPresence({
        workflowId,
        cursorX: cursor?.x,
        cursorY: cursor?.y,
        selectedNodeId: selectedNodeIdRef.current,
      }).catch(() => undefined)
    }

    sendHeartbeat()
    const timer = window.setInterval(sendHeartbeat, PRESENCE_HEARTBEAT_MS)

    return () => window.clearInterval(timer)
  }, [heartbeatPresence, workflowId])

  // Drop out of the room promptly instead of leaving a ghost avatar behind
  // until the stale cutoff catches it.
  useEffect(() => {
    if (!workflowId) {
      return
    }

    const leave = () => {
      void leavePresence({ workflowId }).catch(() => undefined)
    }

    window.addEventListener("pagehide", leave)

    return () => {
      window.removeEventListener("pagehide", leave)
      leave()
    }
  }, [leavePresence, workflowId])

  useEffect(() => {
    if (!workflowId || !hasLoadedWorkflowRef.current) {
      return
    }

    const cursor = lastFlowCursorRef.current
    void heartbeatPresence({
      workflowId,
      cursorX: cursor?.x,
      cursorY: cursor?.y,
      selectedNodeId,
    }).catch(() => undefined)
  }, [heartbeatPresence, selectedNodeId, workflowId])

  /**
   * Takes a record the server just wrote as the new sync baseline. The saved
   * graph is only put back on the canvas when nothing was edited while the
   * request was in flight; otherwise live sync sends those edits on top.
   */
  const adoptSavedRecord = (
    saved: WorkflowRecord,
    sent: WorkflowDefinition
  ) => {
    const savedDefinition = normalizeLoadedWorkflowDefinition(saved)
    const editedSince = !definitionsEqual(
      { ...readCurrentDefinition(), id: undefined },
      { ...sent, id: undefined }
    )

    // Marking the record as loaded keeps its query echo from being treated as
    // a fresh open, which re-fitted the canvas and closed the inspector.
    loadedWorkflowRef.current = saved.id
    lastSyncedDefinitionRef.current = savedDefinition
    hasLoadedWorkflowRef.current = true
    lastRemoteUpdatedAtRef.current = saved.updatedAt
    setWorkflowId(saved.id)
    setLoadWorkflowId(saved.id)
    syncWorkflowUrl(saved.id)

    // The id is the one thing a first save always adds, and it is not an edit.
    if (
      !editedSince &&
      !definitionsEqual(
        { ...savedDefinition, id: undefined },
        { ...sent, id: undefined }
      )
    ) {
      resetUndoBaseline(false)
      applyDefinitionToState(savedDefinition)
    }
  }

  const handleSave = async ({
    allowDuringPublish = false,
    showToast = true,
  }: {
    allowDuringPublish?: boolean
    showToast?: boolean
  } = {}) => {
    const definition = toDefinition()
    if (
      isSavingWorkflow ||
      (isPublishingWorkflow && !allowDuringPublish) ||
      isDeactivatingWorkflow
    ) {
      return null
    }

    setIsSavingWorkflow(true)

    try {
      const payload = {
        name: definition.name,
        description: definition.description ?? null,
        definition,
      }

      // A draft that is being created right now must not be created twice.
      const targetId = workflowId ?? (await autoCreateRef.current)?.id ?? null
      const baseDefinition = lastSyncedDefinitionRef.current
      inFlightDefinitionRef.current = targetId
        ? { ...definition, id: targetId }
        : null
      const saved =
        targetId && baseDefinition
          ? ((await syncLiveWorkflow({
              workflowId: targetId,
              ...payload,
              definition: { ...definition, id: targetId },
              baseDefinition,
            })) as WorkflowRecord)
          : ((await saveWorkflow({
              workflowId: targetId ?? undefined,
              ...payload,
            })) as WorkflowRecord)
      adoptSavedRecord(saved, definition)
      if (showToast) {
        toast.success("Workflow saved")
      }
      return saved
    } catch (error) {
      console.error("Failed to save workflow", error)
      toast.error("Save failed")
      return null
    } finally {
      inFlightDefinitionRef.current = null
      setIsSavingWorkflow(false)
    }
  }

  /*
   * A flow opened at /workflows/new lived only in this tab until Save was
   * pressed — live sync needs an id — so leaving first threw it away without a
   * word. It is now created as soon as it has a step, the way Voiceflow never
   * asks you to save a new project.
   */
  useEffect(() => {
    if (workflowId || loadWorkflowId || autoCreateRef.current) {
      return
    }

    const hasContent =
      nodes.some((node) => node.type !== "start") || edges.length > 0

    if (!hasContent) {
      return
    }

    const definition = toDefinition()

    autoCreateRef.current = saveWorkflow({
      name: definition.name,
      description: definition.description ?? null,
      definition,
    })
      .then((saved) => {
        adoptSavedRecord(saved as WorkflowRecord, definition)
        return saved as WorkflowRecord
      })
      .catch((error: unknown) => {
        console.error("Failed to create workflow", error)
        toast.error("This workflow isn't saved yet. Check your connection.")
        // Try again on a later edit, but not on every render in between.
        window.setTimeout(() => {
          autoCreateRef.current = null
        }, 5000)
        return null
      })
  })

  const runValidation = () => {
    const componentStatus = new Map(
      (componentCandidates ?? []).map((candidate) => [
        candidate.id as string,
        { name: candidate.name, isPublished: candidate.isPublished },
      ])
    )

    return validateWorkflow(nodes, edges, componentStatus, shop)
  }

  const handlePublish = async ({
    skipValidation = false,
  }: { skipValidation?: boolean } = {}) => {
    if (isSavingWorkflow || isPublishingWorkflow || isDeactivatingWorkflow) {
      return null
    }

    if (!skipValidation) {
      const issues = runValidation()

      // Errors stop the publish; warnings are shown but can be waved through.
      if (issues.length > 0) {
        setValidationIssues(issues)
        return null
      }
    }

    setIsPublishingWorkflow(true)

    try {
      const saved = await handleSave({
        allowDuringPublish: true,
        showToast: false,
      })

      if (!saved) {
        return null
      }

      const published = (await publishWorkflow({
        workflowId: saved.id,
      })) as WorkflowRecord

      // Publishing snapshots the stored graph without changing it, so only
      // the sync bookkeeping moves; the canvas keeps whatever is on it now.
      lastSyncedDefinitionRef.current =
        normalizeLoadedWorkflowDefinition(published)
      lastRemoteUpdatedAtRef.current = published.updatedAt
      toast.success("Workflow published")
      // One light down every wire, in the order a customer will meet them.
      signals.set({
        pulse: {
          key: performance.now(),
          delays: new Map(
            Array.from(wireDepths(graph), ([id, depth]) => [id, depth * 260])
          ),
        },
      })
      return published
    } catch (error) {
      console.error("Failed to publish workflow", error)
      toast.error("Publish failed")
      return null
    } finally {
      setIsPublishingWorkflow(false)
    }
  }

  const handleDeactivate = async () => {
    if (
      !workflowId ||
      isSavingWorkflow ||
      isPublishingWorkflow ||
      isDeactivatingWorkflow
    ) {
      return null
    }

    setIsDeactivatingWorkflow(true)

    try {
      // Going offline touches the live flag only; the graph is untouched.
      const deactivated = (await deactivateWorkflow({
        workflowId,
      })) as WorkflowRecord
      toast.success("Workflow taken offline")
      return deactivated
    } catch (error) {
      console.error("Failed to deactivate workflow", error)
      toast.error("Deactivate failed")
      return null
    } finally {
      setIsDeactivatingWorkflow(false)
    }
  }

  /**
   * Leaves the builder for the workflow list. The live sync runs on a short
   * debounce, so anything typed in the last moment is flushed first rather
   * than left behind in a timer that is about to be unmounted.
   */
  const handleExit = () => {
    flushLiveSyncRef.current?.()
    router.push("/workflows")
  }

  const handleLoad = (id: Id<"workflows">) => {
    if (id === workflowId) {
      setDrawerMode(null)
      return
    }

    // Send the outgoing workflow's last edits before its refs are reset.
    if (liveSyncTimerRef.current !== null) {
      window.clearTimeout(liveSyncTimerRef.current)
      liveSyncTimerRef.current = null
    }
    flushLiveSyncRef.current?.()

    loadedWorkflowRef.current = null
    hasLoadedWorkflowRef.current = false
    pendingAppliedDefinitionRef.current = null
    lastSyncedDefinitionRef.current = null
    liveSyncInFlightRef.current = false
    pendingLiveSyncRef.current = false
    setLoadWorkflowId(id)
    syncWorkflowUrl(id)
    setCollaboratorsPanelOpen(false)
  }

  const publishComponent = async (
    componentId: Id<"workflows">,
    name: string
  ) => {
    if (isPublishingComponent) {
      return
    }

    setIsPublishingComponent(true)

    try {
      // activate:false keeps the live workflow live.
      await publishWorkflow({ workflowId: componentId, activate: false })
      toast.success(`${name} published as a component`)
    } catch (error) {
      console.error("Failed to publish component", error)
      toast.error("Could not publish that component")
    } finally {
      setIsPublishingComponent(false)
    }
  }

  const handleCollaboratorsClick = () => {
    if (!workflowId) {
      void (async () => {
        const saved = await handleSave()

        if (saved) {
          setCollaboratorsPanelOpen(true)
        }
      })()
      return
    }

    setCollaboratorsPanelOpen((current) => !current)
  }

  // --- inspector target: a whole node, or one step inside a Block ---
  const selectedBlockSteps =
    selectedNode?.type === "block"
      ? ((selectedNode.data as BlockNodeData).steps ?? [])
      : []
  const selectedStep =
    selectedBlockSteps.length > 0
      ? ((blockStepSelection?.nodeId === selectedNode?.id
          ? selectedBlockSteps.find(
              (step) => step.id === blockStepSelection?.stepId
            )
          : undefined) ?? selectedBlockSteps[0])
      : undefined
  const inspectorType = (selectedStep?.type ?? selectedNode?.type) as
    | NodeType
    | undefined
  const inspectorData = (selectedStep?.data ?? selectedNode?.data) as NodeData
  const inspectorGenericData = inspectorData as GenericNodeData | undefined
  // Agent-family steps open the full editor rather than the docked inspector:
  // instructions, tools, capabilities and exit conditions need the room.
  const agentEditorOpen = Boolean(
    selectedNode && inspectorType && isAgentStepType(inspectorType)
  )
  // Everything this graph can produce, for the {{variable}} pills and picker.
  const workflowVariables = useMemo(
    () => collectWorkflowVariables(nodes),
    [nodes]
  )

  const updateBlockStepData = (
    nodeId: string,
    stepId: string,
    data: NodeData
  ) => {
    setNodes((next) =>
      next.map((node) => {
        if (node.id !== nodeId) {
          return node
        }

        const blockData = node.data as BlockNodeData

        return {
          ...node,
          data: {
            ...blockData,
            steps: (blockData.steps ?? []).map((step) =>
              step.id === stepId ? { ...step, data } : step
            ),
          } as NodeData,
        }
      })
    )
  }

  /** Writes to the selected step when a Block is open, else to the node. */
  const blockStepSelectionValue = useMemo(
    () => ({
      selected: blockStepSelection,
      select: (nodeId: string, stepId: string) => {
        setBlockStepSelection({ nodeId, stepId })
        setSelectedNodeId(nodeId)
      },
    }),
    [blockStepSelection]
  )

  const formatInspectorMessage = (
    format: MessageFormat,
    editor: HTMLElement | null
  ) => {
    formatRichText(format, editor, (html) =>
      updateInspectorData({
        ...(inspectorData as MessageNodeData),
        text: html,
      })
    )
  }

  /**
   * Swaps the open step for one of another type in place — same position in
   * its block, same incoming wire — and drops any exit the new type lacks.
   */
  const replaceInspectorStep = (type: NodeType, data: NodeData) => {
    if (!selectedNode) {
      return
    }

    const nodeId = selectedNode.id

    if (!selectedStep) {
      setNodes((current) =>
        current.map((node) =>
          node.id === nodeId ? { ...node, type, data } : node
        )
      )
      return
    }

    const stepId = selectedStep.id
    const steps = (selectedNode.data as BlockNodeData).steps ?? []
    const isLast = steps[steps.length - 1]?.id === stepId

    setNodes((current) =>
      current.map((node) => {
        if (node.id !== nodeId) {
          return node
        }

        const block = node.data as BlockNodeData

        return {
          ...node,
          data: {
            ...block,
            steps: (block.steps ?? []).map((step) =>
              step.id === stepId ? { ...step, type, data } : step
            ),
          } as NodeData,
        }
      })
    )

    if (isLast) {
      const kept = new Set(
        stepPorts({ id: stepId, type, data }).map((port) => port.id)
      )

      setEdges((current) =>
        current.filter(
          (edge) =>
            edge.source !== nodeId ||
            !edge.sourceHandle ||
            kept.has(edge.sourceHandle)
        )
      )
    }
  }

  const updateInspectorData = (data: NodeData) => {
    if (!selectedNode) {
      return
    }

    if (selectedStep) {
      updateBlockStepData(selectedNode.id, selectedStep.id, data)

      // A block's exits are its last step's ports. When an edit takes one
      // away — a button, a path, a fallback switched off — its wire goes too,
      // instead of pointing at a handle that is no longer drawn. Only ports
      // that existed before the edit are considered, so a wire this step
      // never owned is left alone.
      const steps = (selectedNode.data as BlockNodeData).steps ?? []

      if (steps[steps.length - 1]?.id === selectedStep.id) {
        const kept = new Set(
          stepPorts({ ...selectedStep, data }).map((port) => port.id)
        )
        const removed = new Set(
          stepPorts(selectedStep)
            .map((port) => port.id)
            .filter((id) => !kept.has(id))
        )

        if (removed.size > 0) {
          const nodeId = selectedNode.id

          setEdges((current) =>
            current.filter(
              (edge) =>
                edge.source !== nodeId ||
                !edge.sourceHandle ||
                !removed.has(edge.sourceHandle)
            )
          )
        }
      }
      return
    }

    updateNodeData(selectedNode.id, data)
  }
  const inspectorOpen = Boolean(
    selectedNode && selectedNode.type !== "start" && !agentEditorOpen
  )
  /*
   * Restore the width this user last dragged the panel to.
   *
   * The stored value exists only on the client, so it cannot be the initial
   * state without the first client render disagreeing with the server's HTML.
   * Reading it after mount is the one correct place, and the single extra
   * render it costs happens once per builder session.
   */
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(PANEL_WIDTH_STORAGE_KEY)
      const parsed = stored ? Number.parseFloat(stored) : Number.NaN

      if (Number.isFinite(parsed)) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- client-only preference, necessarily read after hydration
        setPanelWidth(clampPanelWidth(parsed))
      }
    } catch {
      // Private windows and blocked site data just keep the default.
    }
  }, [])

  const startPanelResize = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      event.preventDefault()
      panelResizeRef.current = { startX: event.clientX, startWidth: panelWidth }

      const onMove = (move: PointerEvent) => {
        const drag = panelResizeRef.current

        if (!drag) return

        // The panel is docked right, so dragging left has to widen it.
        setPanelWidth(
          clampPanelWidth(drag.startWidth + (drag.startX - move.clientX))
        )
      }

      const onUp = () => {
        panelResizeRef.current = null
        window.removeEventListener("pointermove", onMove)
        window.removeEventListener("pointerup", onUp)
        document.body.classList.remove("panel-resizing")

        setPanelWidth((current) => {
          try {
            window.localStorage.setItem(
              PANEL_WIDTH_STORAGE_KEY,
              String(current)
            )
          } catch {
            // Nothing to do: the width simply resets next session.
          }
          return current
        })
      }

      document.body.classList.add("panel-resizing")
      window.addEventListener("pointermove", onMove)
      window.addEventListener("pointerup", onUp)
    },
    [panelWidth]
  )

  /** Keyboard equivalent of the drag handle, in one sensible step. */
  const nudgePanelWidth = useCallback((delta: number) => {
    setPanelWidth((current) => {
      const next = clampPanelWidth(current + delta)
      try {
        window.localStorage.setItem(PANEL_WIDTH_STORAGE_KEY, String(next))
      } catch {
        // See above.
      }
      return next
    })
  }, [])

  const panelResizeHandle = (
    <div
      className="panel-resize-handle"
      role="separator"
      aria-label="Resize panel"
      aria-orientation="vertical"
      aria-valuenow={panelWidth}
      aria-valuemin={MIN_PANEL_WIDTH}
      aria-valuemax={MAX_PANEL_WIDTH}
      tabIndex={0}
      onPointerDown={startPanelResize}
      onDoubleClick={() => {
        setPanelWidth(DEFAULT_PANEL_WIDTH)
        try {
          window.localStorage.setItem(
            PANEL_WIDTH_STORAGE_KEY,
            String(DEFAULT_PANEL_WIDTH)
          )
        } catch {
          // See above.
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") {
          event.preventDefault()
          nudgePanelWidth(24)
        } else if (event.key === "ArrowRight") {
          event.preventDefault()
          nudgePanelWidth(-24)
        }
      }}
      title="Drag to resize · double-click to reset"
    />
  )

  const shellClasses = [
    "builder-shell",
    inspectorOpen ? "inspector-open" : "",
    drawerMode ? "drawer-open" : "",
    drawerMode === "run" || drawerMode === "replay" ? "run-drawer-open" : "",
  ]
    .filter(Boolean)
    .join(" ")

  /**
   * The fallback switches shared by every listening step. Turning one off has
   * to drop the wire that left through its port, otherwise the edge survives
   * pointing at a handle the node no longer renders.
   */
  const renderFallbackToggles = <T extends ListenFallbacks>(
    nodeId: string,
    data: T,
    apply: (next: T) => void,
    show: { noMatch?: boolean; noReply?: boolean; triggers?: boolean } = {}
  ) => {
    const showNoMatch = show.noMatch !== false
    const showNoReply = show.noReply !== false
    const showTriggers = show.triggers !== false

    const setFlag = (key: keyof ListenFallbacks, value: boolean) => {
      const next = { ...data, [key]: value }
      apply(next)

      if (!value && (key === "noMatch" || key === "noReply")) {
        const port = key === "noMatch" ? NO_MATCH_PORT : NO_REPLY_PORT
        setEdges((edges) =>
          edges.filter(
            (edge) => edge.source !== nodeId || edge.sourceHandle !== port
          )
        )
      }
    }

    return (
      <>
        {showNoMatch ? (
          <InspectorToggleRow
            label="No match"
            checked={Boolean(data.noMatch)}
            onChange={(next) => setFlag("noMatch", next)}
          />
        ) : null}
        {showNoReply ? (
          <InspectorToggleRow
            label="No reply"
            checked={Boolean(data.noReply)}
            onChange={(next) => setFlag("noReply", next)}
          />
        ) : null}
        {showTriggers ? (
          <InspectorToggleRow
            label="Listen for other triggers"
            checked={data.listenOtherTriggers !== false}
            onChange={(next) => setFlag("listenOtherTriggers", next)}
          />
        ) : null}
      </>
    )
  }

  const renderInspectorActions = (node: WorkflowNode) => (
    <div
      className="inspector-actions"
      onClick={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        className={`inspector-more-button ${inspectorMenuOpen ? "active" : ""}`}
        title="Block options"
        aria-label="Block options"
        aria-expanded={inspectorMenuOpen}
        onClick={() => setInspectorMenuOpen((current) => !current)}
      >
        <Icon name="more" size={20} />
      </button>
      <button
        type="button"
        className="inspector-more-button"
        title="Close"
        aria-label="Close"
        onClick={closeInspector}
      >
        <Icon name="close" size={18} />
      </button>
      <AnimatePresence>
        {inspectorMenuOpen && (
          <Pop
            className="node-action-menu inspector-actions-menu"
            from="top right"
            role="menu"
            aria-label="Block options menu"
          >
            <button
              type="button"
              role="menuitem"
              className="node-menu-row"
              onClick={() => duplicateCards([node.id])}
            >
              <Icon name="duplicate" size={16} />
              <span>Duplicate</span>
              <kbd className="node-menu-shortcut">⌘D</kbd>
            </button>
            <button
              type="button"
              role="menuitem"
              className="node-menu-row danger"
              onClick={() =>
                selectedStep
                  ? deleteStep(node.id, selectedStep.id)
                  : deleteCards([node.id])
              }
            >
              <Icon name="trash" size={16} />
              <span>Delete</span>
              <kbd className="node-menu-shortcut">⌫</kbd>
            </button>
          </Pop>
        )}
      </AnimatePresence>
    </div>
  )

  const toggleDrawer = (mode: Exclude<DrawerMode, null>) =>
    setDrawerMode((current) => (current === mode ? null : mode))

  const openWirePicker = (edgeId: string, point: Point) =>
    openPicker({ kind: "wire-middle", edgeId }, point)

  /* An empty workflow says what to do next, where the next step would go. */
  const start = nodes.length === 1 ? nodes[0] : undefined
  const firstStep: Extract<PickerTarget, { kind: "wire-end" }> | null =
    start?.type === "start"
      ? {
          kind: "wire-end",
          source: start.id,
          sourceHandle: null,
          from: {
            x: start.position.x + sizeOf(start).width,
            y: start.position.y + sizeOf(start).height / 2,
          },
          to: {
            x: start.position.x + sizeOf(start).width + CARD_GAP,
            y: start.position.y + sizeOf(start).height / 2,
          },
        }
      : null

  const navigationPanel = (
    <AnimatePresence>
      {navigationPanelOpen && (
        <Pop
          className="canvas-navigation-panel"
          from="bottom center"
          role="radiogroup"
          aria-label="Canvas navigation mode"
        >
          {NAVIGATION_MODES.map((entry) => (
            <button
              key={entry.mode}
              type="button"
              role="radio"
              aria-checked={canvasNavigationMode === entry.mode}
              className={`canvas-navigation-option ${
                canvasNavigationMode === entry.mode ? "active" : ""
              }`}
              onClick={() => chooseNavigation(entry.mode)}
            >
              <span className="canvas-navigation-radio" aria-hidden />
              <span>
                <strong>{entry.label}</strong>
                <em>{entry.description}</em>
              </span>
            </button>
          ))}
        </Pop>
      )}
    </AnimatePresence>
  )

  const builder = (
    <StepDragProvider nodes={nodes} onLand={handleStepLand}>
      <div
        className={shellClasses}
        ref={builderShellRef}
        style={{ "--panel-w": `${panelWidth}px` } as CSSProperties}
      >
        <StepLibrary
          mode={paletteMode}
          onModeChange={changePaletteMode}
          onAdd={addStepFromLibrary}
          makeStep={makeStep}
          onSearch={(button) => {
            const box = button.getBoundingClientRect()
            openPicker(
              { kind: "library" },
              { x: box.right + 4, y: box.top - 14 }
            )
          }}
        />

        <FlowTitle
          name={workflowName}
          onRename={setWorkflowName}
          saveState={workflowId ? saveState : "draft"}
          isLive={currentWorkflowIsActive}
          hasUnpublishedChanges={hasUnpublishedChanges}
        />

        <div className="top-bar">
          <div
            className="collaboration-strip"
            aria-label="Workflow collaborators"
          >
            <button
              type="button"
              className="collaborator-invite"
              title={
                workflowId
                  ? "Show organization collaborators"
                  : "Save this workflow to enable collaboration."
              }
              aria-label="Show organization collaborators"
              aria-expanded={collaboratorsPanelOpen}
              onClick={handleCollaboratorsClick}
            >
              <Icon name="plus" size={20} />
            </button>
            {visiblePresenceMembers.map((member) => (
              <span
                key={member.userId}
                className={`collaborator-avatar ${member.isSelf ? "self" : ""}`}
                title={`${member.name}${member.isSelf ? " (you)" : ""}`}
                style={{ "--avatar-color": member.color } as CSSProperties}
              >
                <span>{member.initials}</span>
              </span>
            ))}
            {hiddenPresenceCount > 0 ? (
              <span
                className="collaborator-avatar overflow"
                title={`${hiddenPresenceCount} more`}
              >
                +{hiddenPresenceCount}
              </span>
            ) : null}
            <AnimatePresence>
              {collaboratorsPanelOpen && (
                <Pop
                  className="collaborators-panel"
                  from="top right"
                  role="dialog"
                  aria-label="Organization collaborators"
                  onClick={(event) => event.stopPropagation()}
                >
                  <div className="collaborators-panel-header">
                    <div>
                      <strong>
                        {organization?.name ?? "Organization"} members
                      </strong>
                      <span>
                        {workflowId
                          ? `${organizationMemberCount} member${
                              organizationMemberCount === 1 ? "" : "s"
                            } can open this workflow.`
                          : "Save this workflow so the organization can join it."}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="collaborators-close"
                      aria-label="Close collaborators"
                      onClick={() => setCollaboratorsPanelOpen(false)}
                    >
                      <Icon name="close" size={16} />
                    </button>
                  </div>

                  {!workflowId ? (
                    <p className="collaborators-empty">
                      Saving creates the shared org workspace.
                    </p>
                  ) : !organizationIsLoaded ||
                    organizationMemberships?.isLoading ? (
                    <p className="collaborators-empty">
                      Loading organization members...
                    </p>
                  ) : !organization ? (
                    <p className="collaborators-empty">
                      Pick a Clerk organization to share this canvas.
                    </p>
                  ) : organizationCollaborators.length === 0 ? (
                    <p className="collaborators-empty">
                      No organization members found.
                    </p>
                  ) : (
                    <>
                      <div className="collaborators-list">
                        {organizationCollaborators.map((member) => (
                          <div key={member.id} className="collaborator-row">
                            <span className="collaborator-row-avatar">
                              {member.initials}
                            </span>
                            <span className="collaborator-row-copy">
                              <strong>{member.name}</strong>
                              <small>{member.identifier || member.role}</small>
                            </span>
                            <span
                              className={`collaborator-status ${
                                member.isActive ? "active" : ""
                              }`}
                            >
                              {member.isActive ? "Live" : "Can join"}
                            </span>
                          </div>
                        ))}
                      </div>
                      {organizationMemberships?.hasNextPage ? (
                        <button
                          type="button"
                          className="collaborators-load-more"
                          onClick={() => organizationMemberships.fetchNext()}
                        >
                          Load more
                        </button>
                      ) : null}
                    </>
                  )}
                </Pop>
              )}
            </AnimatePresence>
          </div>

          <div className="top-actions" aria-label="Workflow actions">
            <button
              className={`action-button run ${isRunLaunching ? "loading" : ""}`}
              onClick={handleRun}
              aria-label="Run"
              aria-busy={isRunLaunching}
            >
              {isRunLaunching ? (
                <i className="button-spinner" aria-hidden />
              ) : (
                <Icon name="play" size={18} />
              )}
              <span>{isRunLaunching ? "Running" : "Run"}</span>
            </button>

            {/* Publish is a split control: the face publishes, the chevron opens
            the quieter actions that used to have their own toolbar buttons. */}
            <div className="publish-split">
              <button
                className="action-button publish"
                disabled={
                  isSavingWorkflow ||
                  isPublishingWorkflow ||
                  isDeactivatingWorkflow
                }
                onClick={() => void handlePublish()}
                aria-label="Publish"
                aria-busy={isPublishingWorkflow}
              >
                {isPublishingWorkflow ? (
                  <i className="button-spinner" aria-hidden />
                ) : (
                  <Icon name="publish" size={18} />
                )}
                <span>{isPublishingWorkflow ? "Publishing" : "Publish"}</span>
              </button>
              <button
                className="action-button publish publish-more"
                disabled={
                  isSavingWorkflow ||
                  isPublishingWorkflow ||
                  isDeactivatingWorkflow
                }
                title="More publish options"
                aria-label="More publish options"
                aria-expanded={publishMenuOpen}
                onClick={() => setPublishMenuOpen((current) => !current)}
              >
                <Icon name="chevronDown" size={16} />
              </button>
              {hasUnpublishedChanges && (
                <span
                  className="publish-dot"
                  title="This workflow has changes that are not live yet"
                  aria-hidden
                />
              )}
              <AnimatePresence>
                {publishMenuOpen && (
                  <Pop className="publish-menu" from="top right" role="menu">
                    <button
                      type="button"
                      role="menuitem"
                      disabled={isSavingWorkflow}
                      onClick={() => {
                        setPublishMenuOpen(false)
                        void handleSave()
                      }}
                    >
                      Save draft
                    </button>
                    {currentWorkflowIsActive && (
                      <button
                        type="button"
                        role="menuitem"
                        className="danger"
                        disabled={isDeactivatingWorkflow}
                        onClick={() => {
                          setPublishMenuOpen(false)
                          handleDeactivate()
                        }}
                      >
                        Take offline
                      </button>
                    )}
                  </Pop>
                )}
              </AnimatePresence>
            </div>

            <button
              className="action-button close"
              onClick={handleExit}
              title="Close and go back to your workflows"
              aria-label="Close workflow"
            >
              <Icon name="close" size={18} />
            </button>
          </div>
        </div>

        <AnimatePresence>
          {validationIssues !== null && (
            <motion.section
              className="validation-panel"
              aria-label="Publish checks"
              {...sheetMotion}
            >
              <div className="validation-header">
                <div>
                  <strong>
                    {validationIssues.some((issue) => issue.level === "error")
                      ? "This workflow can't be published yet"
                      : "Publish checks"}
                  </strong>
                  <span>
                    {validationIssues.filter((i) => i.level === "error").length}{" "}
                    blocking ·{" "}
                    {
                      validationIssues.filter((i) => i.level === "warning")
                        .length
                    }{" "}
                    warnings
                  </span>
                </div>
                <button
                  type="button"
                  className="validation-close"
                  aria-label="Close publish checks"
                  onClick={() => setValidationIssues(null)}
                >
                  <Icon name="close" size={16} />
                </button>
              </div>

              <div className="validation-list">
                {validationIssues.map((issue) => (
                  <button
                    key={issue.id}
                    type="button"
                    className={`validation-row ${issue.level}`}
                    onClick={() => {
                      if (!issue.nodeId) return
                      const node = nodes.find(
                        (entry) => entry.id === issue.nodeId
                      )
                      if (!node) return
                      openSelectedNode(node)
                      // Centre it in the canvas the panels leave visible, not in
                      // the container they are sitting on top of.
                      centerNodeInView(node, 0.9, 320)
                    }}
                  >
                    <span className="validation-dot" aria-hidden />
                    <span>
                      <strong>{issue.title}</strong>
                      <em>{issue.detail}</em>
                    </span>
                  </button>
                ))}
              </div>

              {!validationIssues.some((issue) => issue.level === "error") && (
                <button
                  type="button"
                  className="validation-publish"
                  onClick={() => {
                    setValidationIssues(null)
                    void handlePublish({ skipValidation: true })
                  }}
                >
                  Publish anyway
                </button>
              )}
            </motion.section>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {selectedNodeIds.length > 1 && (
            <motion.div
              className="multi-select-bar"
              role="toolbar"
              aria-label="Selected blocks"
              initial={{ opacity: 0, y: 12, x: "-50%" }}
              animate={{ opacity: 1, y: 0, x: "-50%" }}
              exit={{ opacity: 0, y: 8, x: "-50%" }}
              transition={{ type: "spring", bounce: 0.1, duration: 0.3 }}
            >
              <span>{`${selectedNodeIds.length} blocks selected`}</span>
              <button
                type="button"
                onClick={() => duplicateCards(selectedNodeIds)}
              >
                <Icon name="duplicate" size={16} />
                <span>Duplicate</span>
              </button>
              <button
                type="button"
                className="danger"
                onClick={() => deleteCards(selectedNodeIds)}
              >
                <Icon name="trash" size={16} />
                <span>Delete</span>
              </button>
              <button
                type="button"
                aria-label="Clear selection"
                onClick={clearSelectedNode}
              >
                <Icon name="close" size={16} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <main
          className="canvas-stage"
          aria-label="Workflow canvas"
          onPointerMove={handleCanvasPointerMove}
        >
          <BlockStepSelectionContext.Provider value={blockStepSelectionValue}>
            <NodeRenameContext.Provider value={renameNodeInline}>
              <NodeToolbarContext.Provider value={openCardMenu}>
                <CodeEditorContext.Provider value={openCodeEditorForNode}>
                  <FlowCanvas
                    ref={canvasRef}
                    nodes={renderedNodes}
                    edges={edges}
                    nodeTypes={nodeTypes}
                    navigationMode={canvasNavigationMode}
                    onDetectNavigation={detectNavigation}
                    viewKey={viewKey}
                    isLoading={
                      Boolean(loadWorkflowId) &&
                      loadedWorkflow !== null &&
                      viewKey === ""
                    }
                    isReady={reactFlow !== null}
                    onReady={frameFirstView}
                    onInit={setReactFlow}
                    onNodesChange={onNodesChange}
                    onEdgesChange={onEdgesChange}
                    onCardDragStart={handleCardDragStart}
                    onCardDrop={handleCardDrop}
                    onPanStart={closeMenus}
                    onConnect={handleConnect}
                    onConnectStart={handleConnectStart}
                    onConnectEnd={handleConnectEnd}
                    onSelectionChange={onSelectionChange}
                    onNodeClick={handleNodeClick}
                    onNodeContextMenu={handleNodeContextMenu}
                    onEdgeClick={handleEdgeClick}
                    onInsertIntoWire={openWirePicker}
                    onPaneClick={handlePaneClick}
                    onPaneDoubleClick={(event) => {
                      const point = { x: event.clientX, y: event.clientY }

                      if (reactFlow) {
                        openPicker(
                          {
                            kind: "canvas",
                            position: reactFlow.screenToFlowPosition(point),
                          },
                          point
                        )
                      }
                    }}
                    onPaneContextMenu={handlePaneContextMenu}
                  >
                    {picker?.target.kind === "wire-end" ? (
                      <PendingWire
                        from={picker.target.from}
                        to={picker.target.to}
                      />
                    ) : null}
                    {firstStep && picker?.target.kind !== "wire-end" ? (
                      <EdgeLabelRenderer>
                        <button
                          type="button"
                          className="first-step nodrag nopan"
                          style={{
                            transform: `translate(${firstStep.to.x}px, ${firstStep.to.y - ENTRY_Y}px)`,
                          }}
                          onClick={() => {
                            if (reactFlow) {
                              openPicker(
                                firstStep,
                                reactFlow.flowToScreenPosition(firstStep.to)
                              )
                            }
                          }}
                        >
                          <Icon name="plus" size={18} />
                          <span>
                            <strong>Add your first step</strong>
                            <span>What should a customer see first?</span>
                          </span>
                        </button>
                      </EdgeLabelRenderer>
                    ) : null}
                  </FlowCanvas>
                </CodeEditorContext.Provider>
              </NodeToolbarContext.Provider>
            </NodeRenameContext.Provider>
          </BlockStepSelectionContext.Provider>
        </main>

        <RemoteCursors cursors={remoteCursors} />
        <LostPill onReturn={() => fitCanvas()} />

        <CanvasToolbar
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={undoGraph}
          onRedo={redoGraph}
          onFit={() => fitCanvas()}
          onTidy={tidyUp}
          navigationOpen={navigationPanelOpen}
          onToggleNavigation={() =>
            setNavigationPanelOpen((current) => !current)
          }
          navigationPanel={navigationPanel}
          isSaved={Boolean(workflowId)}
          trafficOn={heatmapOn}
          onToggleTraffic={() => setHeatmapOn((current) => !current)}
          replayOpen={drawerMode === "replay"}
          onToggleReplay={() => toggleDrawer("replay")}
          settingsOpen={drawerMode === "settings"}
          onToggleSettings={() => toggleDrawer("settings")}
          libraryOpen={drawerMode === "library"}
          onToggleLibrary={() => toggleDrawer("library")}
        />

        <AnimatePresence>
          {picker && (
            <StepPicker
              key="picker"
              position={picker.at}
              onPick={pickStep}
              onClose={closeMenus}
            />
          )}
          {wireMenu && menuWire && (
            <WireMenu
              key={`wire-${wireMenu.edgeId}`}
              at={wireMenu.at}
              wire={menuWire}
              onLabel={(label) =>
                patchWire(menuWire.id, { label: label.trim() || undefined })
              }
              onColor={(color) => patchWire(menuWire.id, { color })}
              onInsert={() => openWirePicker(menuWire.id, wireMenu.point)}
              onDelete={() => deleteWires([menuWire.id])}
              onClose={closeMenus}
            />
          )}
          {canvasMenu && (
            <CanvasMenu
              key="canvas"
              at={canvasMenu.at}
              canPaste={clipboard !== null}
              onAddStep={() =>
                openPicker(
                  { kind: "canvas", position: canvasMenu.flow },
                  canvasMenu.screen
                )
              }
              onQuickAdd={(type) => {
                closeMenus()
                addCard(makeStep(type), findFreePosition(canvasMenu.flow))
              }}
              onPaste={() =>
                clipboard && placeCopies(clipboard, canvasMenu.flow)
              }
              onSelectAll={selectEverything}
              onTidy={tidyUp}
              onFit={() => {
                closeMenus()
                fitCanvas()
              }}
              onReturnToStart={returnToStart}
            />
          )}
          {cardMenu && menuNode && (
            <CardMenu
              key={`card-${cardMenu.nodeId}`}
              at={cardMenu.at}
              node={menuNode}
              isCreatingComponent={isCreatingComponent}
              onColor={(color) => setBlockColor(menuNode.id, color)}
              onCustomColor={(customColor) =>
                patchNodeData(menuNode.id, { customColor })
              }
              onRename={() => {
                closeMenus()
                signals.set({ renameNodeId: menuNode.id })
              }}
              onCopy={() => copyToClipboard([menuNode.id])}
              onDuplicate={() => duplicateCards([menuNode.id])}
              onSplit={() => splitBlock(menuNode)}
              onCreateComponent={() => void createComponentFromNode(menuNode)}
              onDelete={() => deleteCards([menuNode.id])}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {selectedNode && inspectorType && inspectorOpen && (
            <motion.aside
              key="inspector"
              {...sheetMotion}
              className={`inspector-sheet visible ${
                inspectorType === "message" ||
                inspectorType === "image" ||
                inspectorType === "card"
                  ? "message-editor-sheet"
                  : ""
              } ${inspectorType === "image" ? "image-editor-sheet" : ""} ${
                inspectorType === "card" ? "card-editor-sheet" : ""
              }`}
            >
              {panelResizeHandle}
              {selectedBlockSteps.length > 1 && (
                <StepStack
                  steps={selectedBlockSteps}
                  activeId={selectedStep?.id}
                  onSelect={(stepId) =>
                    setBlockStepSelection({ nodeId: selectedNode.id, stepId })
                  }
                  onReorder={(order) =>
                    commitGraph(reorderSteps(graph, selectedNode.id, order))
                  }
                  onPullOut={(stepId) => pullOutStep(selectedNode, stepId)}
                  onRemove={(stepId) => deleteStep(selectedNode.id, stepId)}
                />
              )}
              {inspectorType === "message" ? (
                (() => {
                  const data = inspectorData as MessageNodeData

                  return (
                    <section className="message-editor-panel">
                      <div className="message-editor-header">
                        <StepTile type={inspectorType} />
                        <h2>Message</h2>
                        {renderInspectorActions(selectedNode)}
                      </div>
                      {data.mode === "prompt" ? (
                        <InspectorSection>
                          <div className="inspector-callout">
                            <p>
                              This message was set to be written by AI. Message
                              steps only send the words you write, so right now
                              it sends nothing. A Prompt step writes the reply
                              with AI from your instructions.
                            </p>
                            <button
                              type="button"
                              className="secondary-button"
                              onClick={() =>
                                replaceInspectorStep("prompt", {
                                  label: "Prompt",
                                  customName: data.customName,
                                  instructions: data.instructions?.trim() ?? "",
                                  useKnowledgeBase: false,
                                  outputVariable: "lastAiResponse",
                                } as NodeData)
                              }
                            >
                              Turn into a Prompt step
                            </button>
                          </div>
                        </InspectorSection>
                      ) : null}
                      <div className="message-compose-area">
                        <div
                          className="message-editor-toolbar"
                          aria-label="Message tools"
                        >
                          <button
                            type="button"
                            title="Test this flow"
                            aria-label="Test this flow"
                            onClick={handleRun}
                          >
                            <Icon name="play" size={18} />
                          </button>
                          <span aria-hidden />
                          <button
                            type="button"
                            title="Bold"
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={(event) =>
                              formatInspectorMessage(
                                "bold",
                                event.currentTarget
                                  .closest(".message-editor-panel")
                                  ?.querySelector<HTMLElement>(
                                    ".message-editor-input"
                                  ) ?? null
                              )
                            }
                          >
                            B
                          </button>
                          <button
                            type="button"
                            title="Italic"
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={(event) =>
                              formatInspectorMessage(
                                "italic",
                                event.currentTarget
                                  .closest(".message-editor-panel")
                                  ?.querySelector<HTMLElement>(
                                    ".message-editor-input"
                                  ) ?? null
                              )
                            }
                          >
                            <em>I</em>
                          </button>
                          <button
                            type="button"
                            title="Underline"
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={(event) =>
                              formatInspectorMessage(
                                "underline",
                                event.currentTarget
                                  .closest(".message-editor-panel")
                                  ?.querySelector<HTMLElement>(
                                    ".message-editor-input"
                                  ) ?? null
                              )
                            }
                          >
                            <u>U</u>
                          </button>
                          <button
                            type="button"
                            title="Strikethrough"
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={(event) =>
                              formatInspectorMessage(
                                "strike",
                                event.currentTarget
                                  .closest(".message-editor-panel")
                                  ?.querySelector<HTMLElement>(
                                    ".message-editor-input"
                                  ) ?? null
                              )
                            }
                          >
                            <s>S</s>
                          </button>
                          <span aria-hidden />
                          <button
                            type="button"
                            title="Insert link"
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={(event) =>
                              formatInspectorMessage(
                                "link",
                                event.currentTarget
                                  .closest(".message-editor-panel")
                                  ?.querySelector<HTMLElement>(
                                    ".message-editor-input"
                                  ) ?? null
                              )
                            }
                          >
                            <Icon name="link" size={16} />
                          </button>
                        </div>
                        <MessageEditorInput
                          nodeId={`${selectedNode.id}:${selectedStep?.id ?? ""}`}
                          value={data.text ?? ""}
                          placeholder="Enter message"
                          ariaLabel="Message"
                          variables={workflowVariables}
                          onSync={(_nodeId, html) =>
                            updateInspectorData({
                              ...(inspectorData as MessageNodeData),
                              text: html,
                            })
                          }
                        />
                      </div>

                      <InspectorListSection
                        title="Variants"
                        addLabel="Add a variant"
                        onAdd={() =>
                          updateInspectorData({
                            ...(inspectorData as MessageNodeData),
                            variants: [...(data.variants ?? []), ""],
                          })
                        }
                        empty={
                          (data.variants ?? []).length === 0
                            ? "One alternate is picked at random each time this step runs."
                            : undefined
                        }
                      >
                        {(data.variants ?? []).map((variant, index) => (
                          <InspectorListRow
                            key={`variant-${index}`}
                            removeLabel="Remove variant"
                            onRemove={() =>
                              updateInspectorData({
                                ...(inspectorData as MessageNodeData),
                                variants: (data.variants ?? []).filter(
                                  (_entry, position) => position !== index
                                ),
                              })
                            }
                          >
                            <MessageEditorInput
                              nodeId={`${selectedNode.id}:${selectedStep?.id ?? ""}:variant:${index}`}
                              value={variant}
                              placeholder="Enter message"
                              ariaLabel={`Variant ${index + 1}`}
                              variables={workflowVariables}
                              onSync={(_key, html) => {
                                const next = [...(data.variants ?? [])]
                                next[index] = html
                                updateInspectorData({
                                  ...(inspectorData as MessageNodeData),
                                  variants: next,
                                })
                              }}
                            />
                          </InspectorListRow>
                        ))}
                      </InspectorListSection>

                      <InspectorSection>
                        <InspectorToggleRow
                          label="Wait for user input"
                          checked={Boolean(data.waitForUserInput)}
                          onChange={(next) =>
                            updateInspectorData({
                              ...(inspectorData as MessageNodeData),
                              waitForUserInput: next,
                            })
                          }
                        />
                      </InspectorSection>

                      {data.waitForUserInput ? (
                        <InspectorSection>
                          {renderFallbackToggles(
                            selectedNode.id,
                            data,
                            (next) => updateInspectorData(next),
                            { noMatch: false }
                          )}
                        </InspectorSection>
                      ) : null}
                    </section>
                  )
                })()
              ) : inspectorType === "image" ? (
                (() => {
                  const data = inspectorData as ImageNodeData
                  const imageUrl = data.url ?? ""
                  const imageSource = data.source ?? "upload"
                  const uploadInputId = `image-upload-${selectedNode.id}`

                  return (
                    <section className="message-editor-panel image-editor-panel">
                      <div className="message-editor-header">
                        <StepTile type={inspectorType} />
                        <h2>Image</h2>
                        {renderInspectorActions(selectedNode)}
                      </div>
                      <div className="message-compose-area image-compose-area">
                        <InspectorSegmented
                          label="Image source"
                          value={imageSource}
                          options={[
                            { value: "upload", label: "Upload" },
                            { value: "link", label: "Link" },
                          ]}
                          onChange={(source) =>
                            updateInspectorData({ ...data, source })
                          }
                        />

                        {imageSource === "link" ? (
                          <div className="image-link-editor">
                            <input
                              type="url"
                              value={imageUrl}
                              placeholder="Enter file URL or {variable}"
                              onChange={(event) =>
                                updateInspectorData({
                                  ...data,
                                  source: "link",
                                  url: event.target.value,
                                })
                              }
                              aria-label="Image link"
                            />
                          </div>
                        ) : (
                          <div
                            className={`image-upload-dropzone ${imageUrl ? "has-image" : ""}`}
                            onDragOver={(event) => event.preventDefault()}
                            onDrop={(event) => {
                              event.preventDefault()
                              void uploadImageIntoInspector(
                                event.dataTransfer.files[0]
                              )
                            }}
                          >
                            {imageUrl ? (
                              <>
                                <img
                                  src={imageUrl}
                                  alt={data.alt || "Uploaded image"}
                                />
                                <span className="image-dropzone-actions">
                                  <label
                                    className="image-browse-button"
                                    htmlFor={uploadInputId}
                                  >
                                    Replace
                                  </label>
                                  <button
                                    type="button"
                                    className="image-browse-button"
                                    onClick={() =>
                                      updateInspectorData({
                                        ...data,
                                        url: "",
                                        fileName: undefined,
                                      })
                                    }
                                  >
                                    Remove
                                  </button>
                                </span>
                              </>
                            ) : (
                              <>
                                <p>
                                  {uploadingImageKey ===
                                  `${selectedNode.id}:${selectedStep?.id ?? ""}`
                                    ? "Uploading…"
                                    : "Drop a PNG, JPG or GIF here"}
                                </p>
                                <label
                                  className="image-browse-button"
                                  htmlFor={uploadInputId}
                                >
                                  Browse
                                </label>
                              </>
                            )}
                            <input
                              id={uploadInputId}
                              className="sr-only"
                              type="file"
                              accept="image/*,.gif"
                              onChange={(event) => {
                                void uploadImageIntoInspector(
                                  event.target.files?.[0]
                                )
                                // Choosing the same file again must still fire.
                                event.target.value = ""
                              }}
                            />
                          </div>
                        )}
                      </div>
                      <p className="inspector-section-empty image-help-copy">
                        Sent in the chat as a picture. Upload a PNG, JPG or GIF
                        up to 5 MB, or link to one that is already online.
                      </p>
                    </section>
                  )
                })()
              ) : inspectorType === "card" ? (
                (() => {
                  const data = inspectorData as CardNodeData
                  const imageUrl = data.url ?? ""
                  const imageSource = data.source ?? "upload"
                  const uploadInputId = `card-upload-${selectedNode.id}`
                  const buttons = data.buttons ?? []
                  const writeButtons = (next: ButtonOption[]) =>
                    updateInspectorData({ ...data, buttons: next })

                  return (
                    <section className="message-editor-panel card-editor-panel">
                      <div className="message-editor-header">
                        <StepTile type={inspectorType} />
                        <h2>Card</h2>
                        {renderInspectorActions(selectedNode)}
                      </div>

                      <div className="message-compose-area image-compose-area card-compose-area">
                        <InspectorSegmented
                          label="Card image source"
                          value={imageSource}
                          options={[
                            { value: "upload", label: "Upload" },
                            { value: "link", label: "Link" },
                          ]}
                          onChange={(source) =>
                            updateInspectorData({ ...data, source })
                          }
                        />

                        {imageSource === "link" ? (
                          <div className="image-link-editor">
                            <input
                              type="url"
                              value={imageUrl}
                              placeholder="Enter image URL or {variable}"
                              onChange={(event) =>
                                updateInspectorData({
                                  ...data,
                                  source: "link",
                                  url: event.target.value,
                                })
                              }
                              aria-label="Card image link"
                            />
                          </div>
                        ) : (
                          <div
                            className={`image-upload-dropzone card-upload-dropzone ${
                              imageUrl ? "has-image" : ""
                            }`}
                            onDragOver={(event) => event.preventDefault()}
                            onDrop={(event) => {
                              event.preventDefault()
                              void uploadImageIntoInspector(
                                event.dataTransfer.files[0]
                              )
                            }}
                          >
                            {imageUrl ? (
                              <>
                                <img
                                  src={imageUrl}
                                  alt={data.alt || "Uploaded card image"}
                                />
                                <span className="image-dropzone-actions">
                                  <label
                                    className="image-browse-button"
                                    htmlFor={uploadInputId}
                                  >
                                    Replace
                                  </label>
                                  <button
                                    type="button"
                                    className="image-browse-button"
                                    onClick={() =>
                                      updateInspectorData({
                                        ...data,
                                        url: "",
                                        fileName: undefined,
                                      })
                                    }
                                  >
                                    Remove
                                  </button>
                                </span>
                              </>
                            ) : (
                              <>
                                <p>
                                  {uploadingImageKey ===
                                  `${selectedNode.id}:${selectedStep?.id ?? ""}`
                                    ? "Uploading…"
                                    : "Drop a PNG, JPG or GIF here"}
                                </p>
                                <label
                                  className="image-browse-button"
                                  htmlFor={uploadInputId}
                                >
                                  Browse
                                </label>
                              </>
                            )}
                            <input
                              id={uploadInputId}
                              className="sr-only"
                              type="file"
                              accept="image/*,.gif"
                              onChange={(event) => {
                                void uploadImageIntoInspector(
                                  event.target.files?.[0]
                                )
                                // Choosing the same file again must still fire.
                                event.target.value = ""
                              }}
                            />
                          </div>
                        )}

                        <input
                          className="card-title-input"
                          value={data.title ?? ""}
                          placeholder="Untitled card"
                          aria-label="Card title"
                          onChange={(event) =>
                            updateInspectorData({
                              ...data,
                              title: event.target.value,
                            })
                          }
                        />

                        <div className="card-description-editor">
                          <MessageEditorInput
                            nodeId={`${selectedNode.id}:${selectedStep?.id ?? ""}:card`}
                            value={data.description ?? ""}
                            placeholder="Enter description"
                            ariaLabel="Card description"
                            variables={workflowVariables}
                            onSync={(_nodeId, html) =>
                              updateInspectorData({
                                ...data,
                                description: html,
                              })
                            }
                          />
                        </div>
                      </div>

                      <InspectorListSection
                        title="Buttons"
                        addLabel="Add a button"
                        onAdd={() =>
                          writeButtons([
                            ...buttons,
                            createButton(`Button ${buttons.length + 1}`),
                          ])
                        }
                        empty={
                          buttons.length === 0
                            ? "Optional. Each button gets its own path. Drag from its port on the canvas to where it leads."
                            : undefined
                        }
                      >
                        {buttons.map((button, index) => (
                          <InspectorListRow
                            key={button.id}
                            removeLabel={`Remove ${button.label || "button"}`}
                            onRemove={() =>
                              writeButtons(
                                buttons.filter(
                                  (entry) => entry.id !== button.id
                                )
                              )
                            }
                          >
                            <div className="inspector-row-fields">
                              <input
                                value={button.label ?? ""}
                                placeholder={`Button ${index + 1}`}
                                aria-label={`Button ${index + 1} label`}
                                onChange={(event) =>
                                  writeButtons(
                                    buttons.map((entry) =>
                                      entry.id === button.id
                                        ? {
                                            ...entry,
                                            label: event.target.value,
                                          }
                                        : entry
                                    )
                                  )
                                }
                              />
                            </div>
                          </InspectorListRow>
                        ))}
                      </InspectorListSection>

                      <InspectorSection>
                        {renderFallbackToggles(
                          selectedNode.id,
                          data,
                          (next) => updateInspectorData(next),
                          { triggers: false }
                        )}
                      </InspectorSection>
                    </section>
                  )
                })()
              ) : (
                <section className="message-editor-panel">
                  <div className="sheet-header">
                    <StepTile type={inspectorType} />
                    <div>
                      {/* The library name, so the panel title matches the step the
                      author picked ("Set", "Code", "Workflow") rather than the
                      older internal label stored on the node. */}
                      <h2>{stepLabel(inspectorType)}</h2>
                    </div>
                    {renderInspectorActions(selectedNode)}
                  </div>

                  <div className="inspector-body sections">
                    {inspectorType === "buttons" &&
                      (() => {
                        const data = inspectorData as ButtonsNodeData
                        const buttons = data.buttons ?? []
                        const writeButtons = (next: ButtonOption[]) =>
                          updateInspectorData({ ...data, buttons: next })

                        return (
                          <>
                            <InspectorListSection
                              title="Buttons"
                              addLabel="Add a button"
                              onAdd={() =>
                                writeButtons([
                                  ...buttons,
                                  createButton(`Option ${buttons.length + 1}`),
                                ])
                              }
                              empty={
                                buttons.length === 0
                                  ? "Add one button for each answer a visitor can tap. Each gets its own path."
                                  : undefined
                              }
                            >
                              {buttons.map((button, index) => (
                                <InspectorListRow
                                  key={button.id}
                                  removeLabel={`Remove ${button.label || "button"}`}
                                  onRemove={() =>
                                    writeButtons(
                                      buttons.filter(
                                        (entry) => entry.id !== button.id
                                      )
                                    )
                                  }
                                >
                                  <div className="inspector-row-fields">
                                    <input
                                      value={button.label ?? ""}
                                      placeholder={`Option ${index + 1}`}
                                      aria-label={`Button ${index + 1} label`}
                                      onChange={(event) =>
                                        writeButtons(
                                          buttons.map((entry) =>
                                            entry.id === button.id
                                              ? {
                                                  ...entry,
                                                  label: event.target.value,
                                                }
                                              : entry
                                          )
                                        )
                                      }
                                    />
                                  </div>
                                </InspectorListRow>
                              ))}
                            </InspectorListSection>
                            <InspectorSection>
                              {renderFallbackToggles(
                                selectedNode.id,
                                data,
                                (next) => updateInspectorData(next)
                              )}
                            </InspectorSection>
                          </>
                        )
                      })()}
                    {inspectorType === "choice" &&
                      (() => {
                        const data = inspectorData as ChoiceNodeData
                        const choices = data.choices ?? []
                        const writeChoices = (next: ButtonOption[]) =>
                          updateInspectorData({ ...data, choices: next })

                        return (
                          <>
                            <InspectorSection>
                              <InspectorField
                                label="Question (optional)"
                                compound
                              >
                                <RichTextField
                                  fieldId={`${selectedNode.id}:choice-prompt`}
                                  value={data.prompt ?? ""}
                                  placeholder="Ask the visitor to choose"
                                  ariaLabel="Choice question"
                                  variables={workflowVariables}
                                  onFormat={formatRichText}
                                  onChange={(html) =>
                                    updateInspectorData({
                                      ...data,
                                      prompt: html,
                                    })
                                  }
                                />
                              </InspectorField>
                            </InspectorSection>
                            <InspectorListSection
                              title="Choices"
                              addLabel="Add a choice"
                              onAdd={() =>
                                writeChoices([
                                  ...choices,
                                  createButton(`Choice ${choices.length + 1}`),
                                ])
                              }
                              empty={
                                choices.length === 0
                                  ? "The visitor's reply is matched against these. Each gets its own path."
                                  : undefined
                              }
                            >
                              {choices.map((choice, index) => (
                                <InspectorListRow
                                  key={choice.id}
                                  removeLabel={`Remove ${choice.label || "choice"}`}
                                  onRemove={() =>
                                    writeChoices(
                                      choices.filter(
                                        (entry) => entry.id !== choice.id
                                      )
                                    )
                                  }
                                >
                                  <div className="inspector-row-fields">
                                    <input
                                      value={choice.label ?? ""}
                                      placeholder={`Choice ${index + 1}`}
                                      aria-label={`Choice ${index + 1}`}
                                      onChange={(event) =>
                                        writeChoices(
                                          choices.map((entry) =>
                                            entry.id === choice.id
                                              ? {
                                                  ...entry,
                                                  label: event.target.value,
                                                }
                                              : entry
                                          )
                                        )
                                      }
                                    />
                                  </div>
                                </InspectorListRow>
                              ))}
                            </InspectorListSection>
                            <InspectorSection>
                              <InspectorField
                                label="Save the answer to"
                                hint={`Later steps can use it as {{${data.variableKey || "choice"}}}.`}
                              >
                                <input
                                  value={data.variableKey ?? ""}
                                  placeholder="choice"
                                  onChange={(event) =>
                                    updateInspectorData({
                                      ...data,
                                      variableKey: event.target.value,
                                    })
                                  }
                                />
                              </InspectorField>
                            </InspectorSection>
                          </>
                        )
                      })()}
                    {inspectorType === "capture" &&
                      (() => {
                        const data = inspectorData as CaptureNodeData

                        return (
                          <>
                            <InspectorSection>
                              <InspectorField
                                label="Question (optional)"
                                compound
                              >
                                <RichTextField
                                  fieldId={`${selectedNode.id}:capture-prompt`}
                                  value={data.prompt ?? ""}
                                  placeholder="Ask the visitor for something"
                                  ariaLabel="Capture question"
                                  variables={workflowVariables}
                                  onFormat={formatRichText}
                                  onChange={(html) =>
                                    updateInspectorData({
                                      ...data,
                                      prompt: html,
                                    })
                                  }
                                />
                              </InspectorField>
                            </InspectorSection>
                            <InspectorSection>
                              <InspectorField
                                label="Save the reply to"
                                hint={`Later steps can use it as {{${data.variableKey || "lastInput"}}}.`}
                              >
                                <input
                                  value={data.variableKey ?? ""}
                                  placeholder="lastInput"
                                  onChange={(event) =>
                                    updateInspectorData({
                                      ...data,
                                      variableKey: event.target.value,
                                    })
                                  }
                                />
                              </InspectorField>
                              <InspectorToggleRow
                                label="Ask again until it is a phone number"
                                checked={data.expects === "phone"}
                                onChange={(isPhone) =>
                                  updateInspectorData({
                                    ...data,
                                    expects: isPhone ? "phone" : undefined,
                                  })
                                }
                              />
                            </InspectorSection>
                          </>
                        )
                      })()}
                    {inspectorType === "prompt" &&
                      (() => {
                        const data = inspectorData as PromptNodeData

                        return (
                          <>
                            <InspectorSection>
                              <InspectorField
                                label="Instructions"
                                hint="The AI sees the visitor's latest message and this flow's variables."
                              >
                                <textarea
                                  value={data.instructions ?? ""}
                                  placeholder="Write a short, friendly reply that…"
                                  onChange={(event) =>
                                    updateInspectorData({
                                      ...data,
                                      instructions: event.target.value,
                                    })
                                  }
                                />
                              </InspectorField>
                            </InspectorSection>
                            <InspectorSection>
                              <InspectorToggleRow
                                label="Use knowledge base"
                                hint="Answer from the sources you added."
                                checked={Boolean(data.useKnowledgeBase)}
                                onChange={(next) =>
                                  updateInspectorData({
                                    ...data,
                                    useKnowledgeBase: next,
                                  })
                                }
                              />
                            </InspectorSection>
                            <InspectorSection>
                              <InspectorField label="Save the reply to">
                                <input
                                  value={data.outputVariable ?? ""}
                                  placeholder="lastAiResponse"
                                  onChange={(event) =>
                                    updateInspectorData({
                                      ...data,
                                      outputVariable: event.target.value,
                                    })
                                  }
                                />
                              </InspectorField>
                            </InspectorSection>
                          </>
                        )
                      })()}
                    {inspectorType === "kbSearch" &&
                      (() => {
                        const data = inspectorData as KbSearchNodeData

                        return (
                          <>
                            <InspectorSection>
                              <InspectorField label="Search for" compound>
                                <VariableInput
                                  value={data.query ?? ""}
                                  ariaLabel="Search for"
                                  placeholder="{{lastInput}}"
                                  variables={workflowVariables}
                                  onChange={(next) =>
                                    updateInspectorData({
                                      ...data,
                                      query: next,
                                    })
                                  }
                                />
                              </InspectorField>
                            </InspectorSection>
                            <InspectorSection>
                              <InspectorToggleRow
                                label="Send the answer in the chat"
                                checked={data.sendAsMessage !== false}
                                onChange={(next) =>
                                  updateInspectorData({
                                    ...data,
                                    sendAsMessage: next,
                                  })
                                }
                              />
                            </InspectorSection>
                            <InspectorSection>
                              <InspectorField label="Save the answer to">
                                <input
                                  value={data.outputVariable ?? "kbAnswer"}
                                  placeholder="kbAnswer"
                                  onChange={(event) =>
                                    updateInspectorData({
                                      ...data,
                                      outputVariable: event.target.value,
                                    })
                                  }
                                />
                              </InspectorField>
                            </InspectorSection>
                          </>
                        )
                      })()}
                    {inspectorType === "setVariable" &&
                      (() => {
                        const data = inspectorData as SetVariableNodeData
                        const variables = normalizeSetEntries(data)
                        const properties = data.properties ?? []

                        const writeList = (
                          field: "variables" | "properties",
                          entries: SetEntry[]
                        ) =>
                          updateInspectorData({
                            ...data,
                            [field]: entries,
                            /* Keep the legacy pair in step with the first row so a
                           workflow saved here still opens in an older client. */
                            ...(field === "variables"
                              ? {
                                  key: entries[0]?.key ?? "",
                                  value: entries[0]?.value ?? "",
                                }
                              : {}),
                          })

                        const renderEntries = (
                          field: "variables" | "properties",
                          entries: SetEntry[]
                        ) =>
                          entries.map((entry, index) => (
                            <InspectorListRow
                              key={entry.id}
                              removeLabel="Remove assignment"
                              onRemove={() =>
                                writeList(
                                  field,
                                  entries.filter(
                                    (candidate) => candidate.id !== entry.id
                                  )
                                )
                              }
                            >
                              <div className="inspector-row-fields pair">
                                <input
                                  value={entry.key ?? ""}
                                  placeholder="e.g. orderNumber"
                                  aria-label={`Name ${index + 1}`}
                                  onChange={(event) => {
                                    const next = [...entries]
                                    next[index] = {
                                      ...entry,
                                      key: event.target.value,
                                    }
                                    writeList(field, next)
                                  }}
                                />
                                <VariableInput
                                  value={entry.value ?? ""}
                                  ariaLabel={`Value ${index + 1}`}
                                  placeholder="value or {{other}}"
                                  variables={workflowVariables}
                                  onChange={(nextValue) => {
                                    const next = [...entries]
                                    next[index] = {
                                      ...entry,
                                      value: nextValue,
                                    }
                                    writeList(field, next)
                                  }}
                                />
                              </div>
                            </InspectorListRow>
                          ))

                        return (
                          <>
                            <InspectorListSection
                              title="Variables to set"
                              addLabel="Add a variable"
                              onAdd={() =>
                                writeList("variables", [
                                  ...variables,
                                  { id: createId("set"), key: "", value: "" },
                                ])
                              }
                              empty={
                                variables.length === 0
                                  ? "Nothing is written when this step runs."
                                  : undefined
                              }
                            >
                              {renderEntries("variables", variables)}
                            </InspectorListSection>

                            <InspectorListSection
                              title="Properties to set"
                              addLabel="Add a property"
                              onAdd={() =>
                                writeList("properties", [
                                  ...properties,
                                  {
                                    id: createId("prop"),
                                    key: "",
                                    value: "",
                                  },
                                ])
                              }
                              empty={
                                properties.length === 0
                                  ? "Properties persist on the contact, not just this run."
                                  : undefined
                              }
                            >
                              {renderEntries("properties", properties)}
                            </InspectorListSection>
                          </>
                        )
                      })()}
                    {inspectorType === "condition" &&
                      (() => {
                        const data = inspectorData as ConditionNodeData
                        const paths = normalizeConditionPaths(data)

                        const writePaths = (next: ConditionPath[]) =>
                          updateInspectorData({
                            ...data,
                            paths: next,
                            /* Mirror the first clause into the legacy triple so an
                           older reader still evaluates something sensible. */
                            key: next[0]?.clauses[0]?.key ?? "",
                            operator: next[0]?.clauses[0]?.operator ?? "equals",
                            value: next[0]?.clauses[0]?.value ?? "",
                          })

                        const writeClauses = (
                          pathId: string,
                          clauses: ConditionClause[]
                        ) =>
                          writePaths(
                            paths.map((path) =>
                              path.id === pathId ? { ...path, clauses } : path
                            )
                          )

                        return (
                          <>
                            <InspectorListSection
                              title="Paths"
                              addLabel="Add a path"
                              onAdd={() =>
                                writePaths([
                                  ...paths,
                                  {
                                    id: createId("path"),
                                    name: "",
                                    clauses: [],
                                  },
                                ])
                              }
                              empty={
                                paths.length === 0
                                  ? "Without a path this step has no way out."
                                  : undefined
                              }
                            >
                              {paths.map((path, pathIndex) => (
                                <div className="condition-path" key={path.id}>
                                  <InspectorListRow
                                    removeLabel="Remove path"
                                    onRemove={() => {
                                      writePaths(
                                        paths.filter(
                                          (candidate) =>
                                            candidate.id !== path.id
                                        )
                                      )
                                      setEdges((edges) =>
                                        edges.filter(
                                          (edge) =>
                                            edge.source !== selectedNode.id ||
                                            edge.sourceHandle !== path.id
                                        )
                                      )
                                    }}
                                  >
                                    <input
                                      className="condition-path-name"
                                      value={path.name}
                                      placeholder={`Path ${pathIndex + 1}`}
                                      aria-label={`Path ${pathIndex + 1} name`}
                                      onChange={(event) =>
                                        writePaths(
                                          paths.map((candidate) =>
                                            candidate.id === path.id
                                              ? {
                                                  ...candidate,
                                                  name: event.target.value,
                                                }
                                              : candidate
                                          )
                                        )
                                      }
                                    />
                                  </InspectorListRow>

                                  {path.clauses.map((clause, clauseIndex) => (
                                    <InspectorListRow
                                      key={clause.id}
                                      removeLabel="Remove condition"
                                      onRemove={() =>
                                        writeClauses(
                                          path.id,
                                          path.clauses.filter(
                                            (candidate) =>
                                              candidate.id !== clause.id
                                          )
                                        )
                                      }
                                    >
                                      <div className="inspector-row-fields clause">
                                        <input
                                          value={clause.key}
                                          placeholder="variable"
                                          aria-label={`Condition ${clauseIndex + 1} variable`}
                                          onChange={(event) => {
                                            const next = [...path.clauses]
                                            next[clauseIndex] = {
                                              ...clause,
                                              key: event.target.value,
                                            }
                                            writeClauses(path.id, next)
                                          }}
                                        />
                                        <select
                                          value={clause.operator}
                                          aria-label={`Condition ${clauseIndex + 1} operator`}
                                          onChange={(event) => {
                                            const next = [...path.clauses]
                                            next[clauseIndex] = {
                                              ...clause,
                                              operator: event.target
                                                .value as ConditionClause["operator"],
                                            }
                                            writeClauses(path.id, next)
                                          }}
                                        >
                                          <option value="equals">is</option>
                                          <option value="not_equals">
                                            is not
                                          </option>
                                          <option value="contains">
                                            contains
                                          </option>
                                          <option value="not_contains">
                                            does not contain
                                          </option>
                                          <option value="greater_than">
                                            greater than
                                          </option>
                                          <option value="less_than">
                                            less than
                                          </option>
                                          <option value="exists">exists</option>
                                          <option value="not_exists">
                                            does not exist
                                          </option>
                                        </select>
                                        {clause.operator !== "exists" &&
                                        clause.operator !== "not_exists" ? (
                                          <VariableInput
                                            value={clause.value}
                                            ariaLabel={`Condition ${clauseIndex + 1} value`}
                                            placeholder="value"
                                            variables={workflowVariables}
                                            onChange={(nextValue) => {
                                              const next = [...path.clauses]
                                              next[clauseIndex] = {
                                                ...clause,
                                                value: nextValue,
                                              }
                                              writeClauses(path.id, next)
                                            }}
                                          />
                                        ) : (
                                          <span />
                                        )}
                                      </div>
                                    </InspectorListRow>
                                  ))}

                                  <button
                                    type="button"
                                    className="inspector-add-row"
                                    onClick={() =>
                                      writeClauses(path.id, [
                                        ...path.clauses,
                                        {
                                          id: createId("clause"),
                                          key: "",
                                          operator: "equals",
                                          value: "",
                                        },
                                      ])
                                    }
                                  >
                                    <Icon name="plus" size={14} />
                                    Add a condition
                                  </button>
                                </div>
                              ))}
                            </InspectorListSection>

                            <InspectorSection>
                              <InspectorToggleRow
                                label="Else path"
                                hint="Taken when no path above matched."
                                checked={Boolean(data.elsePath)}
                                onChange={(next) => {
                                  updateInspectorData({
                                    ...data,
                                    elsePath: next,
                                  })
                                  if (!next) {
                                    setEdges((edges) =>
                                      edges.filter(
                                        (edge) =>
                                          edge.source !== selectedNode.id ||
                                          edge.sourceHandle !== ELSE_PORT
                                      )
                                    )
                                  }
                                }}
                              />
                            </InspectorSection>
                          </>
                        )
                      })()}
                    {inspectorType === "listen" &&
                      (() => {
                        const data = inspectorData as ListenNodeData

                        return (
                          <>
                            <InspectorSection>
                              <InspectorField
                                label="Save the whole reply to"
                                hint={`Later steps can use it as {{${data.variableKey || "last_utterance"}}}.`}
                              >
                                <input
                                  value={data.variableKey ?? ""}
                                  placeholder="last_utterance"
                                  onChange={(event) =>
                                    updateInspectorData({
                                      ...data,
                                      variableKey: event.target.value,
                                    })
                                  }
                                />
                              </InspectorField>
                            </InspectorSection>
                            <InspectorSection>
                              {renderFallbackToggles(
                                selectedNode.id,
                                data,
                                (next) => updateInspectorData(next),
                                { noMatch: false }
                              )}
                            </InspectorSection>
                          </>
                        )
                      })()}
                    {inspectorType === "integration" &&
                      (() => {
                        const data = inspectorData as IntegrationNodeData
                        const tools = assistantTools ?? []

                        return (
                          <>
                            <InspectorSection>
                              <InspectorField label="Provider">
                                <select
                                  value={data.provider ?? ""}
                                  onChange={(event) =>
                                    updateInspectorData({
                                      ...data,
                                      provider: (event.target.value ||
                                        undefined) as IntegrationNodeData["provider"],
                                    })
                                  }
                                >
                                  <option value="">Select a provider</option>
                                  {INTEGRATION_PROVIDERS.map((provider) => (
                                    <option
                                      key={provider.kind}
                                      value={provider.kind}
                                    >
                                      {provider.label}
                                    </option>
                                  ))}
                                </select>
                              </InspectorField>
                            </InspectorSection>
                            <InspectorSection>
                              <InspectorField label="Tool to run">
                                <select
                                  value={data.toolName ?? ""}
                                  onChange={(event) =>
                                    updateInspectorData({
                                      ...data,
                                      toolName: event.target.value,
                                    })
                                  }
                                >
                                  <option value="">Select a tool</option>
                                  {tools.map((tool) => (
                                    <option key={tool.name} value={tool.name}>
                                      {tool.name}
                                    </option>
                                  ))}
                                </select>
                              </InspectorField>
                              {tools.length === 0 ? (
                                <InspectorNote>
                                  No tools yet. Set one up once in Assistant
                                  tools and every workflow can run it.
                                </InspectorNote>
                              ) : null}
                            </InspectorSection>
                            <InspectorSection>
                              <InspectorField label="Save the result to">
                                <input
                                  value={data.outputVariable ?? ""}
                                  placeholder="integrationResult"
                                  onChange={(event) =>
                                    updateInspectorData({
                                      ...data,
                                      outputVariable: event.target.value,
                                    })
                                  }
                                />
                              </InspectorField>
                            </InspectorSection>
                          </>
                        )
                      })()}
                    {inspectorType === "mcp" &&
                      (() => {
                        const data = inspectorData as McpNodeData
                        const tools = assistantTools ?? []

                        return (
                          <>
                            <InspectorSection>
                              <InspectorField label="Tool to run">
                                <select
                                  value={data.toolName ?? ""}
                                  onChange={(event) =>
                                    updateInspectorData({
                                      ...data,
                                      toolName: event.target.value,
                                    })
                                  }
                                >
                                  <option value="">Select a tool</option>
                                  {tools.map((tool) => (
                                    <option key={tool.name} value={tool.name}>
                                      {tool.name}
                                    </option>
                                  ))}
                                </select>
                              </InspectorField>
                              {tools.length === 0 ? (
                                <InspectorNote>
                                  No MCP tools yet. Connect an MCP server in
                                  Assistant tools to run its tools from here.
                                </InspectorNote>
                              ) : null}
                            </InspectorSection>
                            <InspectorSection>
                              <InspectorField label="Save the result to">
                                <input
                                  value={data.outputVariable ?? ""}
                                  placeholder="mcpResult"
                                  onChange={(event) =>
                                    updateInspectorData({
                                      ...data,
                                      outputVariable: event.target.value,
                                    })
                                  }
                                />
                              </InspectorField>
                            </InspectorSection>
                          </>
                        )
                      })()}
                    {inspectorType === "end" &&
                      (() => {
                        const data = inspectorData as EndNodeData

                        return (
                          <InspectorSection>
                            <InspectorField
                              compound
                              label="Goodbye message (optional)"
                              hint="Sent just before the conversation closes."
                            >
                              <VariableInput
                                value={data.message ?? data.description ?? ""}
                                ariaLabel="Goodbye message"
                                placeholder="Thanks for chatting with us!"
                                variables={workflowVariables}
                                onChange={(next) =>
                                  updateInspectorData({
                                    ...data,
                                    message: next,
                                  })
                                }
                              />
                            </InspectorField>
                          </InspectorSection>
                        )
                      })()}
                    {inspectorType === "component" &&
                      (() => {
                        const data = inspectorData as ComponentNodeData
                        const inputs = data.inputs ?? []
                        // A workflow cannot run itself, and the one being edited has no
                        // published snapshot to descend into anyway.
                        const candidates = (componentCandidates ?? []).filter(
                          (candidate) => candidate.id !== workflowId
                        )
                        const selected = candidates.find(
                          (candidate) => candidate.id === data.workflowId
                        )
                        const writeInputs = (next: typeof inputs) =>
                          updateInspectorData({ ...data, inputs: next })

                        return (
                          <>
                            <InspectorSection>
                              <InspectorField label="Workflow to run">
                                <select
                                  value={data.workflowId ?? ""}
                                  onChange={(event) => {
                                    const nextId = event.target.value
                                    const next = candidates.find(
                                      (candidate) => candidate.id === nextId
                                    )
                                    updateInspectorData({
                                      ...data,
                                      workflowId: nextId,
                                      workflowName: next?.name,
                                    })
                                  }}
                                >
                                  <option value="">Select a workflow…</option>
                                  {candidates.map((candidate) => (
                                    <option
                                      key={candidate.id}
                                      value={candidate.id}
                                    >
                                      {candidate.name}
                                      {candidate.isPublished
                                        ? ""
                                        : " (not published)"}
                                    </option>
                                  ))}
                                </select>
                              </InspectorField>
                              {componentCandidates === undefined ? (
                                <InspectorNote>
                                  Loading workflows…
                                </InspectorNote>
                              ) : candidates.length === 0 ? (
                                <InspectorNote>
                                  Save another workflow first, then run it from
                                  here.
                                </InspectorNote>
                              ) : null}
                              {selected && !selected.isPublished ? (
                                <div className="inspector-callout">
                                  <p>
                                    {selected.name} has never been published, so
                                    there is no version of it to run yet.
                                    Publishing it here keeps your live workflow
                                    as it is.
                                  </p>
                                  <button
                                    type="button"
                                    className="secondary-button"
                                    disabled={isPublishingComponent}
                                    onClick={() =>
                                      void publishComponent(
                                        selected.id,
                                        selected.name
                                      )
                                    }
                                  >
                                    {isPublishingComponent
                                      ? "Publishing…"
                                      : "Publish it for reuse"}
                                  </button>
                                </div>
                              ) : null}
                            </InspectorSection>
                            <InspectorListSection
                              title="Inputs"
                              addLabel="Add an input"
                              onAdd={() =>
                                writeInputs([
                                  ...inputs,
                                  { id: createId("in"), name: "", value: "" },
                                ])
                              }
                              empty={
                                inputs.length === 0
                                  ? "Set variables before it runs, e.g. hand over an order number."
                                  : undefined
                              }
                            >
                              {inputs.map((input, index) => (
                                <InspectorListRow
                                  key={input.id}
                                  removeLabel="Remove input"
                                  onRemove={() =>
                                    writeInputs(
                                      inputs.filter(
                                        (entry) => entry.id !== input.id
                                      )
                                    )
                                  }
                                >
                                  <div className="inspector-row-fields pair">
                                    <input
                                      value={input.name}
                                      placeholder="variable"
                                      aria-label={`Input ${index + 1} name`}
                                      onChange={(event) =>
                                        writeInputs(
                                          inputs.map((entry) =>
                                            entry.id === input.id
                                              ? {
                                                  ...entry,
                                                  name: event.target.value,
                                                }
                                              : entry
                                          )
                                        )
                                      }
                                    />
                                    <VariableInput
                                      value={input.value}
                                      ariaLabel={`${input.name || "Input"} value`}
                                      placeholder="value or {{variable}}"
                                      variables={workflowVariables}
                                      onChange={(nextValue) =>
                                        writeInputs(
                                          inputs.map((entry) =>
                                            entry.id === input.id
                                              ? { ...entry, value: nextValue }
                                              : entry
                                          )
                                        )
                                      }
                                    />
                                  </div>
                                </InspectorListRow>
                              ))}
                            </InspectorListSection>
                            <InspectorSection>
                              <InspectorNote>
                                It shares this conversation&apos;s variables, so
                                anything it sets can be used after it returns.
                                Workflows nest up to 5 deep and can&apos;t run
                                themselves.
                              </InspectorNote>
                            </InspectorSection>
                          </>
                        )
                      })()}
                    {inspectorType === "tool" &&
                      (() => {
                        const data = inspectorData as ToolNodeData
                        const args = data.arguments ?? []
                        const tools = assistantTools ?? []
                        const selectedTool = tools.find(
                          (tool) => tool.name === data.toolName
                        )

                        return (
                          <>
                            <InspectorSection>
                              <InspectorField label="Tool to run">
                                <select
                                  value={data.toolName ?? ""}
                                  onChange={(event) => {
                                    const nextName = event.target.value
                                    const nextTool = tools.find(
                                      (tool) => tool.name === nextName
                                    )
                                    // Seed a row per declared parameter so the mapping starts
                                    // from the tool's own contract.
                                    updateInspectorData({
                                      ...data,
                                      toolName: nextName,
                                      arguments: (
                                        nextTool?.parameters ?? []
                                      ).map((parameter) => ({
                                        id: createId("arg"),
                                        name: parameter.name,
                                        value: "",
                                      })),
                                    })
                                  }}
                                >
                                  <option value="">Select a tool…</option>
                                  {tools.map((tool) => (
                                    <option key={tool._id} value={tool.name}>
                                      {tool.name}
                                      {tool.isEnabled ? "" : " (turned off)"}
                                    </option>
                                  ))}
                                </select>
                              </InspectorField>
                              {assistantTools === undefined ? (
                                <InspectorNote>Loading tools…</InspectorNote>
                              ) : tools.length === 0 ? (
                                <InspectorNote>
                                  No tools yet. Create one under Assistant
                                  tools, then pick it here.
                                </InspectorNote>
                              ) : selectedTool?.description ? (
                                <InspectorNote>
                                  {selectedTool.description}
                                </InspectorNote>
                              ) : null}
                            </InspectorSection>
                            {args.length > 0 && (
                              <InspectorListSection title="What to send it">
                                {args.map((argument, index) => {
                                  const parameter =
                                    selectedTool?.parameters?.find(
                                      (entry) => entry.name === argument.name
                                    )

                                  return (
                                    <InspectorField
                                      compound
                                      key={argument.id}
                                      label={`${argument.name}${parameter?.required ? " *" : ""}`}
                                    >
                                      <VariableInput
                                        value={argument.value}
                                        ariaLabel={`${argument.name} value`}
                                        placeholder={
                                          parameter?.description ||
                                          "{{variable}}"
                                        }
                                        variables={workflowVariables}
                                        onChange={(nextValue) => {
                                          const next = [...args]
                                          const current = next[index]
                                          if (!current) return
                                          next[index] = {
                                            ...current,
                                            value: nextValue,
                                          }
                                          updateInspectorData({
                                            ...data,
                                            arguments: next,
                                          })
                                        }}
                                      />
                                    </InspectorField>
                                  )
                                })}
                              </InspectorListSection>
                            )}
                            <InspectorSection>
                              <InspectorField label="Save the result to">
                                <input
                                  value={data.outputVariable ?? ""}
                                  placeholder="toolResult"
                                  onChange={(event) =>
                                    updateInspectorData({
                                      ...data,
                                      outputVariable: event.target.value,
                                    })
                                  }
                                />
                              </InspectorField>
                            </InspectorSection>
                          </>
                        )
                      })()}
                    {inspectorType === "function" &&
                      (() => {
                        const data = inspectorData as FunctionNodeData
                        const paths = data.paths ?? []

                        return (
                          <>
                            <InspectorSection>
                              <InspectorField
                                label="Code"
                                action={
                                  <button
                                    type="button"
                                    className="label-action"
                                    title="Open the editor full window"
                                    aria-label="Open the editor full window"
                                    onClick={(event) => {
                                      event.preventDefault()
                                      setCodeEditorTarget({
                                        nodeId: selectedNode.id,
                                        stepId: selectedStep?.id,
                                      })
                                    }}
                                  >
                                    <Icon name="fit" size={15} />
                                  </button>
                                }
                              >
                                <CodeField
                                  value={data.code ?? ""}
                                  ariaLabel="Function code"
                                  onChange={(code) =>
                                    updateInspectorData({ ...data, code })
                                  }
                                />
                              </InspectorField>
                              <InspectorNote>
                                Runs on our servers with a 2-second limit.
                                Return <code>{"{ next, outputs }"}</code> to
                                pick a path and set variables. An unknown path
                                falls back to the first one; an error takes a
                                path named &quot;error&quot; if there is one.
                              </InspectorNote>
                            </InspectorSection>
                            <InspectorListSection
                              title="Paths"
                              addLabel="Add a path"
                              onAdd={() =>
                                updateInspectorData({
                                  ...data,
                                  paths: [
                                    ...paths,
                                    {
                                      id: createId("path"),
                                      name: `path ${paths.length + 1}`,
                                    },
                                  ],
                                })
                              }
                              empty={
                                paths.length === 0
                                  ? "Name a path for each result the code can return."
                                  : undefined
                              }
                            >
                              {paths.map((path, index) => (
                                <InspectorListRow
                                  key={path.id}
                                  removeLabel="Remove path"
                                  onRemove={() =>
                                    updateInspectorData({
                                      ...data,
                                      paths: paths.filter(
                                        (entry) => entry.id !== path.id
                                      ),
                                    })
                                  }
                                >
                                  <input
                                    value={path.name}
                                    placeholder={`Path ${index + 1}`}
                                    aria-label={`Path ${index + 1} name`}
                                    onChange={(event) =>
                                      updateInspectorData({
                                        ...data,
                                        paths: paths.map((entry) =>
                                          entry.id === path.id
                                            ? {
                                                ...entry,
                                                name: event.target.value,
                                              }
                                            : entry
                                        ),
                                      })
                                    }
                                  />
                                </InspectorListRow>
                              ))}
                            </InspectorListSection>
                          </>
                        )
                      })()}
                    {inspectorType === "carousel" &&
                      (() => {
                        const data = inspectorData as CarouselNodeData
                        const cards = data.cards ?? []
                        const writeCards = (next: CarouselCard[]) =>
                          updateInspectorData({ ...data, cards: next })
                        const patchCard = (
                          cardId: string,
                          patch: Partial<CarouselCard>
                        ) =>
                          writeCards(
                            cards.map((card) =>
                              card.id === cardId ? { ...card, ...patch } : card
                            )
                          )

                        return (
                          <>
                            <InspectorListSection
                              title="Cards"
                              addLabel="Add a card"
                              onAdd={() =>
                                writeCards([
                                  ...cards,
                                  {
                                    id: createId("card"),
                                    title: `Option ${cards.length + 1}`,
                                    description: "",
                                    url: "",
                                    buttons: [createButton("Choose this")],
                                  },
                                ])
                              }
                              empty={
                                cards.length === 0
                                  ? "Add the cards a visitor can swipe through."
                                  : `${cards.length} card${cards.length === 1 ? "" : "s"}, shown side by side. Every button gets its own path.`
                              }
                            />
                            {cards.map((card, index) => (
                              <InspectorListSection
                                key={card.id}
                                title={card.title.trim() || `Card ${index + 1}`}
                                onRemove={() =>
                                  writeCards(
                                    cards.filter(
                                      (entry) => entry.id !== card.id
                                    )
                                  )
                                }
                                removeLabel={`Remove card ${index + 1}`}
                              >
                                <InspectorField label="Title">
                                  <input
                                    value={card.title}
                                    placeholder="Card title"
                                    onChange={(event) =>
                                      patchCard(card.id, {
                                        title: event.target.value,
                                      })
                                    }
                                  />
                                </InspectorField>
                                <InspectorField label="Description" compound>
                                  <RichTextField
                                    fieldId={`${selectedNode.id}:carousel-${card.id}`}
                                    value={card.description}
                                    placeholder="Enter description"
                                    ariaLabel={`Card ${index + 1} description`}
                                    variables={workflowVariables}
                                    onFormat={formatRichText}
                                    onChange={(html) =>
                                      patchCard(card.id, {
                                        description: html,
                                      })
                                    }
                                  />
                                </InspectorField>
                                <InspectorField label="Image link">
                                  <input
                                    type="url"
                                    value={card.url}
                                    placeholder="https://… or {{variable}}"
                                    onChange={(event) =>
                                      patchCard(card.id, {
                                        url: event.target.value,
                                      })
                                    }
                                  />
                                </InspectorField>
                                <div className="inspector-section-head inspector-subhead">
                                  <h4>Buttons</h4>
                                  <button
                                    type="button"
                                    className="inspector-add"
                                    aria-label={`Add a button to card ${index + 1}`}
                                    title="Add a button"
                                    onClick={() =>
                                      patchCard(card.id, {
                                        buttons: [
                                          ...card.buttons,
                                          createButton("New button"),
                                        ],
                                      })
                                    }
                                  >
                                    <Icon name="plus" size={16} />
                                  </button>
                                </div>
                                {card.buttons.map((button, buttonIndex) => (
                                  <InspectorListRow
                                    key={button.id}
                                    removeLabel={`Remove ${button.label || "button"}`}
                                    onRemove={() =>
                                      patchCard(card.id, {
                                        buttons: card.buttons.filter(
                                          (entry) => entry.id !== button.id
                                        ),
                                      })
                                    }
                                  >
                                    <div className="inspector-row-fields">
                                      <input
                                        value={button.label}
                                        placeholder={`Button ${buttonIndex + 1}`}
                                        aria-label={`Card ${index + 1} button ${buttonIndex + 1}`}
                                        onChange={(event) =>
                                          patchCard(card.id, {
                                            buttons: card.buttons.map(
                                              (entry) =>
                                                entry.id === button.id
                                                  ? {
                                                      ...entry,
                                                      label: event.target.value,
                                                    }
                                                  : entry
                                            ),
                                          })
                                        }
                                      />
                                    </div>
                                  </InspectorListRow>
                                ))}
                              </InspectorListSection>
                            ))}
                            <InspectorSection>
                              {renderFallbackToggles(
                                selectedNode.id,
                                data,
                                (next) => updateInspectorData(next),
                                { triggers: false }
                              )}
                            </InspectorSection>
                          </>
                        )
                      })()}
                    {inspectorType === "customAction" &&
                      (() => {
                        const data = inspectorData as CustomActionNodeData

                        return (
                          <>
                            <InspectorSection>
                              <InspectorField label="Action name">
                                <input
                                  value={data.actionName ?? ""}
                                  placeholder="custom_action"
                                  onChange={(event) =>
                                    updateInspectorData({
                                      ...data,
                                      actionName: event.target.value,
                                    })
                                  }
                                />
                              </InspectorField>
                            </InspectorSection>
                            <InspectorSection>
                              <InspectorField label="Details sent with it (JSON)">
                                <CodeField
                                  value={data.payload ?? ""}
                                  placeholder={'{ "orderId": "{{orderId}}" }'}
                                  ariaLabel="Details sent with the action"
                                  onChange={(payload) =>
                                    updateInspectorData({ ...data, payload })
                                  }
                                />
                              </InspectorField>
                              <InspectorNote>
                                Live conversations send this to your webhook as
                                a &quot;workflow.action&quot; event. Test runs
                                only record it, so nothing fires from the
                                builder.
                              </InspectorNote>
                            </InspectorSection>
                          </>
                        )
                      })()}
                    {inspectorType === "javascript" &&
                      (() => {
                        const data = inspectorData as JavascriptNodeData
                        const paths = data.paths ?? []

                        return (
                          <>
                            <InspectorSection>
                              <InspectorField
                                label="Code"
                                action={
                                  <button
                                    type="button"
                                    className="label-action"
                                    title="Open the editor full window"
                                    aria-label="Open the editor full window"
                                    onClick={(event) => {
                                      event.preventDefault()
                                      setCodeEditorTarget({
                                        nodeId: selectedNode.id,
                                        stepId: selectedStep?.id,
                                      })
                                    }}
                                  >
                                    <Icon name="fit" size={15} />
                                  </button>
                                }
                              >
                                <CodeField
                                  value={data.code ?? ""}
                                  ariaLabel="Code"
                                  onChange={(code) =>
                                    updateInspectorData({ ...data, code })
                                  }
                                />
                              </InspectorField>
                              <InspectorNote>
                                Runs on our servers with a 2-second limit and no
                                network or file access. Read and change this
                                flow&apos;s variables through{" "}
                                <code>variables</code>, or return an object of
                                values to set.
                              </InspectorNote>
                            </InspectorSection>
                            <InspectorSection>
                              <InspectorField
                                label="Variables it sets"
                                hint="Naming them lets later steps pick them from the variable list."
                              >
                                <input
                                  value={(data.outputVariables ?? []).join(
                                    ", "
                                  )}
                                  placeholder="e.g. parcelState, parcelTitle"
                                  onChange={(event) =>
                                    updateInspectorData({
                                      ...data,
                                      outputVariables: event.target.value
                                        .split(",")
                                        .map((name) => name.trim())
                                        .filter(Boolean),
                                    })
                                  }
                                />
                              </InspectorField>
                            </InspectorSection>
                            <InspectorListSection
                              title="Paths"
                              addLabel="Add a path"
                              onAdd={() =>
                                updateInspectorData({
                                  ...data,
                                  paths: [
                                    ...paths,
                                    { id: createId("path"), name: "" },
                                  ],
                                })
                              }
                              empty={
                                paths.length === 0
                                  ? "With no named paths the code leaves through ok or error."
                                  : undefined
                              }
                            >
                              {paths.map((path, index) => (
                                <InspectorListRow
                                  key={path.id}
                                  removeLabel="Remove path"
                                  onRemove={() =>
                                    updateInspectorData({
                                      ...data,
                                      paths: paths.filter(
                                        (entry) => entry.id !== path.id
                                      ),
                                    })
                                  }
                                >
                                  <input
                                    value={path.name}
                                    placeholder={`Path ${index + 1}`}
                                    aria-label={`Path ${index + 1} name`}
                                    onChange={(event) =>
                                      updateInspectorData({
                                        ...data,
                                        paths: paths.map((entry) =>
                                          entry.id === path.id
                                            ? {
                                                ...entry,
                                                name: event.target.value,
                                              }
                                            : entry
                                        ),
                                      })
                                    }
                                  />
                                </InspectorListRow>
                              ))}
                            </InspectorListSection>
                            {paths.length > 0 ? (
                              <InspectorSection>
                                <InspectorToggleRow
                                  label="Error path"
                                  hint="Taken when the code throws."
                                  checked={Boolean(data.failurePath)}
                                  onChange={(next) =>
                                    updateInspectorData({
                                      ...data,
                                      failurePath: next,
                                    })
                                  }
                                />
                              </InspectorSection>
                            ) : null}
                          </>
                        )
                      })()}
                    {inspectorType === "api" &&
                      (() => {
                        const data = inspectorData as ApiNodeData
                        const headers = data.headers ?? []
                        const sendsBody =
                          data.method !== "GET" && data.method !== "DELETE"
                        const writeHeaders = (next: typeof headers) =>
                          updateInspectorData({ ...data, headers: next })

                        return (
                          <>
                            <InspectorSection>
                              <InspectorField label="Request" compound>
                                <span className="inspector-row-fields request">
                                  <select
                                    value={data.method ?? "GET"}
                                    aria-label="Method"
                                    onChange={(event) =>
                                      updateInspectorData({
                                        ...data,
                                        method: event.target
                                          .value as ApiNodeData["method"],
                                      })
                                    }
                                  >
                                    {API_METHODS.map((method) => (
                                      <option key={method} value={method}>
                                        {method}
                                      </option>
                                    ))}
                                  </select>
                                  <VariableInput
                                    value={data.url ?? ""}
                                    ariaLabel="Request URL"
                                    placeholder="https://api.example.com/{{userId}}"
                                    variables={workflowVariables}
                                    onChange={(next) =>
                                      updateInspectorData({
                                        ...data,
                                        url: next,
                                      })
                                    }
                                  />
                                </span>
                              </InspectorField>
                            </InspectorSection>
                            <InspectorListSection
                              title="Headers"
                              addLabel="Add a header"
                              onAdd={() =>
                                writeHeaders([
                                  ...headers,
                                  { id: createId("hdr"), key: "", value: "" },
                                ])
                              }
                              empty={
                                headers.length === 0
                                  ? "Sent with the request, e.g. Authorization."
                                  : undefined
                              }
                            >
                              {headers.map((header, index) => (
                                <InspectorListRow
                                  key={header.id}
                                  removeLabel="Remove header"
                                  onRemove={() =>
                                    writeHeaders(
                                      headers.filter(
                                        (entry) => entry.id !== header.id
                                      )
                                    )
                                  }
                                >
                                  <div className="inspector-row-fields pair">
                                    <input
                                      value={header.key}
                                      placeholder="Authorization"
                                      aria-label={`Header ${index + 1} name`}
                                      onChange={(event) =>
                                        writeHeaders(
                                          headers.map((entry) =>
                                            entry.id === header.id
                                              ? {
                                                  ...entry,
                                                  key: event.target.value,
                                                }
                                              : entry
                                          )
                                        )
                                      }
                                    />
                                    <VariableInput
                                      value={header.value}
                                      ariaLabel={`Header ${index + 1} value`}
                                      placeholder="Bearer {{apiKey}}"
                                      variables={workflowVariables}
                                      onChange={(nextValue) =>
                                        writeHeaders(
                                          headers.map((entry) =>
                                            entry.id === header.id
                                              ? { ...entry, value: nextValue }
                                              : entry
                                          )
                                        )
                                      }
                                    />
                                  </div>
                                </InspectorListRow>
                              ))}
                            </InspectorListSection>
                            {sendsBody && (
                              <InspectorSection>
                                <InspectorField label="Body">
                                  <CodeField
                                    value={data.body ?? ""}
                                    placeholder={'{ "email": "{{email}}" }'}
                                    ariaLabel="Request body"
                                    onChange={(body) =>
                                      updateInspectorData({ ...data, body })
                                    }
                                  />
                                </InspectorField>
                              </InspectorSection>
                            )}
                            <InspectorSection>
                              <InspectorField label="Save the response to">
                                <input
                                  value={data.responseVariable ?? ""}
                                  placeholder="apiResponse"
                                  onChange={(event) =>
                                    updateInspectorData({
                                      ...data,
                                      responseVariable: event.target.value,
                                    })
                                  }
                                />
                              </InspectorField>
                              <InspectorField label="Save the status code to">
                                <input
                                  value={data.statusVariable ?? ""}
                                  placeholder="apiStatus"
                                  onChange={(event) =>
                                    updateInspectorData({
                                      ...data,
                                      statusVariable: event.target.value,
                                    })
                                  }
                                />
                              </InspectorField>
                              <InspectorNote>
                                JSON responses are flattened, so a later step
                                can read {"{{"}
                                {data.responseVariable || "apiResponse"}.field
                                {"}}"}.
                              </InspectorNote>
                            </InspectorSection>
                          </>
                        )
                      })()}
                    {inspectorType === "callForward" &&
                      (() => {
                        const data = inspectorData as GenericNodeData

                        return (
                          <InspectorSection>
                            <InspectorField
                              compound
                              label="Message before handing over"
                              hint="The conversation then moves to your team's inbox, where someone can reply."
                            >
                              <VariableInput
                                value={data.description ?? ""}
                                ariaLabel="Message before handing over"
                                placeholder="One moment, a teammate will reply here."
                                variables={workflowVariables}
                                onChange={(next) =>
                                  updateInspectorData({
                                    ...data,
                                    description: next,
                                  })
                                }
                              />
                            </InspectorField>
                          </InspectorSection>
                        )
                      })()}
                    {inspectorType && inspectorData ? (
                      <ShopStepEditor
                        key={selectedStep?.id ?? selectedNode.id}
                        step={{
                          id: selectedStep?.id ?? selectedNode.id,
                          type: inspectorType,
                          data: inspectorData,
                        }}
                        variables={workflowVariables}
                        onChange={updateInspectorData}
                      />
                    ) : null}
                    {inspectorType &&
                      !STEPS_WITH_OWN_EDITOR.has(inspectorType) && (
                        <InspectorSection>
                          <label>
                            Label
                            <input
                              value={inspectorGenericData?.label ?? ""}
                              onChange={(event) =>
                                updateInspectorData({
                                  ...(inspectorGenericData ?? {}),
                                  label: event.target.value,
                                })
                              }
                            />
                          </label>
                          <label>
                            Description
                            <textarea
                              value={inspectorGenericData?.description ?? ""}
                              onChange={(event) =>
                                updateInspectorData({
                                  ...(inspectorGenericData ?? {}),
                                  label: inspectorGenericData?.label ?? "Step",
                                  description: event.target.value,
                                  accent:
                                    inspectorGenericData?.accent ??
                                    getAccent(selectedNode.type as NodeType),
                                })
                              }
                            />
                          </label>
                        </InspectorSection>
                      )}
                    <button
                      type="button"
                      className="inspector-footnote"
                      title="Copy this step's reference. Support can use it to find the step"
                      onClick={() => {
                        void navigator.clipboard
                          ?.writeText(selectedNode.id)
                          .then(() => toast.success("Step reference copied."))
                          .catch(() =>
                            toast.error("Could not copy the reference.")
                          )
                      }}
                    >
                      Copy step reference
                    </button>
                  </div>
                </section>
              )}
            </motion.aside>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {agentEditorOpen && selectedNode && (
            <AgentEditor
              nodeId={selectedStep?.id ?? selectedNode.id}
              title={
                inspectorGenericData?.customName?.trim() ||
                inspectorGenericData?.label ||
                "Agent"
              }
              data={inspectorData as AgentNodeData}
              assistantTools={assistantTools}
              onChange={applyAgentDataChange}
              onRename={(name) =>
                updateInspectorData({
                  ...(inspectorData as AgentNodeData),
                  customName: name,
                })
              }
              onClose={closeInspector}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {drawerMode === "run" && (
            <RunPanel
              nodes={nodes}
              edges={edges}
              workflowName={workflowName}
              autoStartKey={runLaunchKey}
              onAutoStartComplete={completeRunLaunch}
              onClose={() => {
                setDrawerMode(null)
                setRunActiveNodeId(null)
                setRunWaitingNodeId(null)
              }}
              onActiveNodeChange={({ activeNodeId, waitingNodeId }) => {
                setRunActiveNodeId(activeNodeId)
                setRunWaitingNodeId(waitingNodeId)
              }}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {codeEditorSource && (
            <CodeEditorModal
              title={
                codeEditorSource.data.customName?.trim() ||
                stepLabel(codeEditorSource.type)
              }
              value={codeEditorSource.data.code ?? ""}
              onChange={(code) => {
                const next = { ...codeEditorSource.data, code } as NodeData

                if (codeEditorSource.step) {
                  updateBlockStepData(
                    codeEditorSource.node.id,
                    codeEditorSource.step.id,
                    next
                  )
                } else {
                  updateNodeData(codeEditorSource.node.id, next)
                }
              }}
              onClose={() => setCodeEditorTarget(null)}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {drawerMode === "replay" && workflowId && (
            <ReplayPanel
              workflowId={workflowId}
              nodes={nodes}
              onClose={() => {
                setDrawerMode(null)
                setRunActiveNodeId(null)
                setRunWaitingNodeId(null)
              }}
              onActiveNodeChange={({ activeNodeId, waitingNodeId }) => {
                setRunActiveNodeId(activeNodeId)
                setRunWaitingNodeId(waitingNodeId)
              }}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {drawerMode && drawerMode !== "run" && drawerMode !== "replay" && (
            <motion.aside key="drawer" className="side-drawer" {...sheetMotion}>
              {
                <div className="sheet-header">
                  <div>
                    <h2>
                      {drawerMode === "library"
                        ? "Your workflows"
                        : "About this workflow"}
                    </h2>
                    <p>
                      {drawerMode === "library"
                        ? "Open another workflow without leaving the builder."
                        : "Only your team sees this. Visitors never do."}
                    </p>
                  </div>
                  <button
                    onClick={() => setDrawerMode(null)}
                    title="Close"
                    aria-label="Close"
                  >
                    <Icon name="close" size={20} />
                  </button>
                </div>
              }

              {drawerMode === "library" ? (
                <div className="inspector-body library-list">
                  {workflowList === undefined ? (
                    <p className="inspector-section-empty">
                      Loading workflows…
                    </p>
                  ) : library.length === 0 ? (
                    <p className="inspector-section-empty">
                      Nothing saved yet. This workflow is saved as soon as you
                      add its first step.
                    </p>
                  ) : (
                    library.map((workflow) => {
                      const status = workflow.isActive
                        ? "live"
                        : workflow.publishedAt
                          ? "published"
                          : "draft"

                      return (
                        <button
                          key={workflow.id}
                          type="button"
                          className={`library-item ${
                            workflow.id === workflowId ? "current" : ""
                          }`}
                          aria-current={
                            workflow.id === workflowId ? "page" : undefined
                          }
                          onClick={() => handleLoad(workflow.id)}
                        >
                          <span className="library-item-head">
                            <strong>{workflow.name}</strong>
                            <span className={`library-status ${status}`}>
                              {status === "live"
                                ? "Live"
                                : status === "published"
                                  ? "Published"
                                  : "Draft"}
                            </span>
                          </span>
                          <em>{workflow.description || "No description"}</em>
                        </button>
                      )
                    })
                  )}
                </div>
              ) : (
                <div className="inspector-body sections">
                  <InspectorSection>
                    <InspectorField label="Name">
                      <input
                        value={workflowName}
                        onChange={(event) =>
                          setWorkflowName(event.target.value)
                        }
                        onBlur={() =>
                          setWorkflowName(
                            (current) => current.trim() || "Untitled workflow"
                          )
                        }
                        placeholder="Untitled workflow"
                      />
                    </InspectorField>
                  </InspectorSection>
                  <InspectorSection>
                    <InspectorField
                      label="Description"
                      hint="A note for your team about what this workflow handles."
                    >
                      <textarea
                        value={workflowDescription ?? ""}
                        onChange={(event) =>
                          setWorkflowDescription(event.target.value)
                        }
                        placeholder="e.g. Answers delivery questions and takes returns."
                      />
                    </InspectorField>
                  </InspectorSection>
                </div>
              )}
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
    </StepDragProvider>
  )

  return (
    <WorkflowShopContext.Provider value={shop}>
      {builder}
    </WorkflowShopContext.Provider>
  )
}
