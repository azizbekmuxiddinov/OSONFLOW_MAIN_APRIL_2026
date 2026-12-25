"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type FormEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react"
import ReactFlow, {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  Background,
  BackgroundVariant,
  BaseEdge,
  EdgeLabelRenderer,
  getNodesBounds,
  getSmoothStepPath,
  getViewportForBounds,
  Position,
  useStore,
  type Connection,
  type ConnectionLineComponentProps,
  type Edge,
  type EdgeChange,
  type EdgeProps,
  type Node,
  type NodeChange,
  type NodeDragHandler,
  type NodeMouseHandler,
  type OnConnectEnd,
  type OnConnectStart,
  type ReactFlowInstance,
  type FitViewOptions,
  type Viewport,
} from "reactflow"
import "reactflow/dist/style.css"
import { useOrganization } from "@clerk/nextjs"
import { useMutation, useQuery } from "convex/react"
import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import { toast } from "sonner"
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
  type WorkflowEdgeData,
} from "../lib/types"
import {
  API_METHODS,
  ELSE_PORT,
  NO_MATCH_PORT,
  NO_REPLY_PORT,
  isAgentStepType,
  isTerminalStepType,
  normalizeConditionPaths,
  normalizeSetEntries,
  stepPorts,
} from "../lib/types"
import { INTEGRATION_PROVIDERS } from "../lib/agent-config"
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
import Icon, { type IconName } from "../nodes/StepIcon"
import { STEP_ICONS, STEP_LABELS, stepLabel } from "../nodes/nodeIcon"
import { useRouter } from "next/navigation"
import RunPanel from "./run-panel"
import ReplayPanel from "./replay-panel"
import CodeEditorModal from "./code-editor-modal"
import CodeField from "./code-field"
import ColorSlider from "./color-slider"
import { CodeEditorContext } from "../nodes/CodeEditorContext"
import AgentEditor, { type AgentEditorToolSummary } from "./agent-editor"
import { MessageEditorInput } from "./message-editor-input"
import { RichTextField } from "./rich-text-field"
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

type RemoteCursor = {
  userId: string
  name: string
  initials: string
  color: string
  x: number
  y: number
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

type WorkflowNode = Node<NodeData>
type WorkflowEdge = Edge<WorkflowEdgeData>
type DefinitionNode = WorkflowDefinition["nodes"][number]
type DefinitionEdge = WorkflowDefinition["edges"][number]
type JsonRecord = Record<string, unknown>
type CategoryId = "agent" | "talk" | "listen" | "logic" | "dev"
type ConnectCategoryId = CategoryId | "actions"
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
type CanvasNavigationMode = "trackpad" | "mouse"

type NodeActionMenuState = {
  nodeId: string
  x: number
  y: number
  colorOpen: boolean
  renaming: boolean
  renameValue: string
}

type CanvasActionMenuState = {
  x: number
  y: number
  flowPosition: { x: number; y: number }
}

const DEFAULT_CANVAS_VIEWPORT: Viewport = { x: 0, y: 0, zoom: 0.88 }
/*
 * 45% padding left the graph occupying barely half the canvas and fitting at
 * around a third of full zoom, which is too small to read a step. 18% still
 * keeps the flow clear of the rail and the docked panel.
 */
const WORKFLOW_FIT_VIEW_OPTIONS: FitViewOptions = {
  padding: 0.18,
  maxZoom: 0.88,
}
const CANVAS_DOT_GAP = 16
const CANVAS_DOT_SIZE = 1.14
/* Matches --canvas-dot: warm dots on the warm stone canvas, not the cool
   blue-grey that sat here before the palette moved to stone. */
const CANVAS_DOT_COLOR = "#cbc8c5"

/* Edges are drawn as right angles with a small fillet rather than as curves:
   at canvas density a bundle of orthogonal lines stays readable where a bundle
   of beziers turns into a knot. */
/** Matches --frame-w: the grey ring a node card sits inside. */
const NODE_FRAME_WIDTH = 4

const EDGE_CORNER_RADIUS = 10
const EDGE_STROKE_WIDTH = 1.5
const EDGE_STROKE_WIDTH_SELECTED = 2
/* Matches --edge-active (rgb 99 102 241). A marker cannot read a CSS token,
   so the hex is repeated here; the blue that used to sit here put a blue
   arrowhead on an indigo line whenever a connection was selected. */
const EDGE_ACTIVE_COLOR = "#6366f1"

/* An edge stops short of the card it points at by exactly the width of the
   node's frame, so the arrowhead's tip meets the frame's outer edge and its
   body sits on the canvas. Running the path to the card itself would draw the
   head on top of the frame, where a grey arrow simply disappears. */
const EDGE_TARGET_GAP = NODE_FRAME_WIDTH

/* An SVG marker cannot inherit the stroke of the path it terminates, so every
   colour an edge can take needs its own registered arrowhead. */
const arrowMarkerId = (hex: string) =>
  `wf-arrow-${hex.replace("#", "").toLowerCase()}`

const ARROW_HEAD_PATH =
  "M7.07138888,5.50174526 L2.43017246,7.82235347 C1.60067988,8.23709976 " +
  "0.592024983,7.90088146 0.177278692,7.07138888 C0.0606951226,6.83822174 " +
  "0,6.58111307 0,6.32042429 L0,1.67920787 C0,0.751806973 0.751806973,0 " +
  "1.67920787,0 C1.93989666,0 2.19700532,0.0606951226 2.43017246,0.177278692 " +
  "L7,3 C7.82949258,3.41474629 8.23709976,3.92128809 7.82235347,4.75078067 " +
  "C7.6598671,5.07575341 7.39636161,5.33925889 7.07138888,5.50174526 Z"

/** Registers one arrowhead per palette colour for the edges to point at. */
const EdgeArrowDefs = ({ usedColors }: { usedColors: string[] }) => {
  // The line-colour slider can produce any hue, and an edge whose colour has
  // no marker simply loses its arrowhead, so the colours in use are included.
  const colors = Array.from(
    new Set([
      DEFAULT_EDGE_COLOR,
      EDGE_ACTIVE_COLOR,
      ...edgeColorOptions.map((option) => option.hex),
      ...usedColors,
    ])
  )

  return (
    <svg className="edge-arrow-defs" aria-hidden focusable="false">
      <defs>
        {colors.map((hex) => (
          <marker
            key={hex}
            id={arrowMarkerId(hex)}
            viewBox="0 0 20 20"
            refX="8"
            refY="4"
            markerUnits="userSpaceOnUse"
            markerWidth="20"
            markerHeight="20"
            orient="auto"
          >
            <path d={ARROW_HEAD_PATH} fill={hex} />
          </marker>
        ))}
      </defs>
    </svg>
  )
}
/**
 * Steps the canvas menu adds in one click, with the single-key shortcut that
 * does the same at the pointer. The menu shows exactly these keys, so a hint
 * can never advertise a shortcut that does nothing.
 */
const CANVAS_QUICK_ADD: Array<{ type: NodeType; key: string }> = [
  { type: "message", key: "M" },
  { type: "buttons", key: "B" },
  { type: "image", key: "I" },
]

const CONNECT_MENU_WIDTH = 246
const CONNECT_SUBMENU_WIDTH = 228
const CONNECT_MENU_GAP = 10
const CONNECT_MENU_HEIGHT = 292
const CONNECT_MENU_PLUS_CENTER_OFFSET = { x: -3, y: 1 }

/* Presence pacing. Every cursor broadcast is a Convex write that fans out to
   each subscriber, so it is deliberately coarser than a render frame. */
const CURSOR_BROADCAST_MS = 120
const CURSOR_MOVE_EPSILON = 1.5
const PRESENCE_HEARTBEAT_MS = 15_000

type EdgeActionMenuState = {
  edgeId: string
  x: number
  y: number
  colorOpen: boolean
  labeling: boolean
  labelValue: string
}

type PendingConnection = {
  source: string
  sourceHandle: string | null
  sourceScreenPoint?: { x: number; y: number }
}

type ConnectActionMenuState = PendingConnection & {
  x: number
  y: number
  sourceFlowPoint: { x: number; y: number }
  activeCategory: ConnectCategoryId | null
}

type StepOption = {
  type: NodeType
  label: string
  description: string
  category: CategoryId
  icon: IconName
}

type Category = {
  id: CategoryId
  label: string
  icon: IconName
  steps: StepOption[]
}

type ConnectStepOption = Pick<
  StepOption,
  "type" | "label" | "description" | "icon"
>

type ConnectCategory = {
  id: ConnectCategoryId
  label: string
  icon?: IconName
  steps: ConnectStepOption[]
}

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

const getNodeBounds = (node?: Node | null) => {
  if (!node) {
    return null
  }

  const width = node.width ?? 156
  const height = node.height ?? 56
  const position = node.positionAbsolute ?? node.position

  return {
    x: position.x,
    y: position.y,
    width,
    height,
    centerX: position.x + width / 2,
    centerY: position.y + height / 2,
  }
}

const getEstimatedNodeSize = (type: NodeType | null | undefined) => {
  switch (type) {
    case "start":
      return { width: 148, height: 56 }
    case "block":
      return { width: 300, height: 132 }
    case "message":
      return { width: 320, height: 126 }
    case "image":
      return { width: 336, height: 126 }
    case "card":
      return { width: 336, height: 154 }
    default:
      return { width: 300, height: 126 }
  }
}

const getNodePositionForTargetPoint = (
  type: NodeType,
  targetPoint: { x: number; y: number },
  sourceIsLeftOfTarget: boolean
) => {
  const size = getEstimatedNodeSize(type)

  return {
    x: sourceIsLeftOfTarget ? targetPoint.x : targetPoint.x - size.width,
    y: targetPoint.y - size.height / 2,
  }
}

const buildEdgeStyle = (color = DEFAULT_EDGE_COLOR): CSSProperties => ({
  stroke: color,
  strokeWidth: EDGE_STROKE_WIDTH,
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

const createWorkflowEdge = (
  edge: {
    id?: string
    source: string
    target: string
    sourceHandle?: string | null
    targetHandle?: string | null
  },
  data?: Partial<WorkflowEdgeData>
): WorkflowEdge => {
  // Graphs saved before the palette change carry the old slate default; treat
  // it as "unset" so they pick up the current neutral instead of staying dark.
  const color = resolveEdgeColor(data?.color)

  return {
    ...edge,
    id: edge.id ?? createId("edge"),
    type: "workflow",
    // Dashes are the run overlay's signal; a resting graph draws solid.
    animated: false,
    data: {
      color,
      label: data?.label,
    },
    style: buildEdgeStyle(color),
  }
}

const SmartWorkflowEdge = ({
  id,
  source,
  target,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerStart,
  interactionWidth,
  data,
  style,
  selected,
}: EdgeProps<WorkflowEdgeData>) => {
  const sourceNode = useStore((store) => store.nodeInternals.get(source))
  const targetNode = useStore((store) => store.nodeInternals.get(target))
  /* Selecting a node lights up everything it is wired to, so the branch you
     are working on separates itself from the rest of the graph. */
  const touchesSelection = useStore(
    (store) =>
      (store.nodeInternals.get(source)?.selected ?? false) ||
      (store.nodeInternals.get(target)?.selected ?? false)
  )
  const sourceBounds = getNodeBounds(sourceNode)
  const targetBounds = getNodeBounds(targetNode)

  const sourceIsLeftOfTarget =
    sourceBounds && targetBounds
      ? sourceBounds.centerX <= targetBounds.centerX
      : true
  const nextSourcePosition = sourceBounds
    ? sourceIsLeftOfTarget
      ? Position.Right
      : Position.Left
    : sourcePosition
  const nextTargetPosition = targetBounds
    ? sourceIsLeftOfTarget
      ? Position.Left
      : Position.Right
    : targetPosition
  const nextSourceX = sourceBounds
    ? sourceIsLeftOfTarget
      ? sourceBounds.x + sourceBounds.width
      : sourceBounds.x
    : sourceX
  const nextTargetX = targetBounds
    ? sourceIsLeftOfTarget
      ? targetBounds.x - EDGE_TARGET_GAP
      : targetBounds.x + targetBounds.width + EDGE_TARGET_GAP
    : targetX

  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX: nextSourceX,
    sourceY,
    sourcePosition: nextSourcePosition,
    targetX: nextTargetX,
    targetY,
    targetPosition: nextTargetPosition,
    borderRadius: EDGE_CORNER_RADIUS,
  })
  const color = resolveEdgeColor(data?.color)
  // The arrowhead is a marker, and a marker cannot inherit the path's stroke,
  // so each colour the palette offers gets its own pre-registered marker.
  const highlighted = selected || touchesSelection
  const strokeColor = highlighted ? EDGE_ACTIVE_COLOR : color

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerStart={markerStart}
        markerEnd={`url(#${arrowMarkerId(strokeColor)})`}
        interactionWidth={interactionWidth}
        style={{
          ...style,
          stroke: strokeColor,
          strokeWidth: highlighted
            ? EDGE_STROKE_WIDTH_SELECTED
            : EDGE_STROKE_WIDTH,
        }}
      />
      {data?.label && (
        <EdgeLabelRenderer>
          <div
            className="edge-label"
            style={
              {
                "--edge-color": color,
                transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              } as CSSProperties
            }
          >
            {data.label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  )
}

const edgeTypes = {
  workflow: SmartWorkflowEdge,
}

const DynamicConnectionLine = ({
  fromX,
  fromY,
  fromPosition,
  toX,
  toY,
  connectionLineStyle,
  fromNode,
}: ConnectionLineComponentProps) => {
  const sourceBounds = getNodeBounds(fromNode)
  const shouldShowFromLeft = sourceBounds
    ? toX < sourceBounds.centerX
    : fromPosition === Position.Left
  const sourcePosition = shouldShowFromLeft ? Position.Left : Position.Right
  const sourceX = sourceBounds
    ? shouldShowFromLeft
      ? sourceBounds.x
      : sourceBounds.x + sourceBounds.width
    : fromX
  const targetPosition =
    sourcePosition === Position.Left ? Position.Right : Position.Left
  const [path] = getSmoothStepPath({
    sourceX,
    sourceY: fromY,
    sourcePosition,
    targetX: toX,
    targetY: toY,
    targetPosition,
    borderRadius: EDGE_CORNER_RADIUS,
  })

  return (
    <path
      className="react-flow__connection-path"
      d={path}
      fill="none"
      style={connectionLineStyle}
    />
  )
}

const colorOptions: Array<{ value: BlockColor; label: string; hex: string }> = [
  { value: "default", label: "Default", hex: "#515a63" },
  { value: "blue", label: "Blue", hex: "#5b9fd7" },
  { value: "green", label: "Green", hex: "#56b365" },
  { value: "orange", label: "Orange", hex: "#dc8879" },
  { value: "purple", label: "Purple", hex: "#9a63bc" },
  { value: "rose", label: "Rose", hex: "#cb627b" },
]

/** Node colours are muted and mid-value, matching the --theme-* presets. */
const NODE_SLIDER_S = 52
const NODE_SLIDER_L = 58
/** Lines sit on the canvas rather than on a card, so they carry more weight. */
const EDGE_SLIDER_S = 72
const EDGE_SLIDER_L = 52

const DEFAULT_EDGE_COLOR = "#8b9495"
/* Defaults retired by an earlier palette change. A saved edge carrying one of
   these was never a deliberate choice, so it is treated as unset and picks up
   whatever the current neutral is. */
const LEGACY_EDGE_COLORS = ["#395064", "#b0b6c0"]

/** A saved colour, unless it is a retired default, in which case the current one. */
const resolveEdgeColor = (color?: string) =>
  color && !LEGACY_EDGE_COLORS.includes(color) ? color : DEFAULT_EDGE_COLOR

const edgeColorOptions: Array<{ value: string; label: string; hex: string }> = [
  { value: DEFAULT_EDGE_COLOR, label: "Default", hex: DEFAULT_EDGE_COLOR },
  { value: "#397dff", label: "Blue", hex: "#397dff" },
  { value: "#039855", label: "Green", hex: "#039855" },
  { value: "#dc6803", label: "Orange", hex: "#dc6803" },
  { value: "#7a5af8", label: "Purple", hex: "#7a5af8" },
  { value: "#d92d20", label: "Rose", hex: "#d92d20" },
]

const stepsByCategoryRaw: Category[] = [
  {
    id: "agent",
    label: "Agent",
    icon: "agent",
    steps: [
      {
        type: "playbook",
        label: "Playbook",
        description: "Hand off to an agentic playbook with exit paths.",
        category: "agent",
        icon: "workflow",
      },
      {
        type: "agent",
        label: "Agent",
        description: "Return control to the top-level agent.",
        category: "agent",
        icon: "agent",
      },
      {
        type: "crew",
        label: "Crew",
        description: "Coordinate multiple AI workers mid-flow.",
        category: "agent",
        icon: "crew",
      },
      {
        type: "operator",
        label: "Operator",
        description: "Run an AI operator inside deterministic logic.",
        category: "agent",
        icon: "operator",
      },
    ],
  },
  {
    id: "talk",
    label: "Talk",
    icon: "talk",
    steps: [
      {
        type: "message",
        label: "Message",
        description: "Send a scripted message.",
        category: "talk",
        icon: "message",
      },
      {
        type: "prompt",
        label: "Prompt",
        description: "Generate one response with AI.",
        category: "talk",
        icon: "prompt",
      },
      {
        type: "image",
        label: "Image",
        description: "Send an image in chat.",
        category: "talk",
        icon: "image",
      },
      {
        type: "card",
        label: "Card",
        description: "Show an image, text, and buttons.",
        category: "talk",
        icon: "card",
      },
      {
        type: "carousel",
        label: "Carousel",
        description: "Show multiple scrollable cards.",
        category: "talk",
        icon: "carousel",
      },
    ],
  },
  {
    id: "listen",
    label: "Listen",
    icon: "listen",
    steps: [
      {
        type: "buttons",
        label: "Buttons",
        description: "Branch with clickable choices.",
        category: "listen",
        icon: "buttons",
      },
      {
        type: "choice",
        label: "Choice",
        description: "Route by matched user choice.",
        category: "listen",
        icon: "choice",
      },
      {
        type: "capture",
        label: "Capture",
        description: "Save the user reply to a variable.",
        category: "listen",
        icon: "capture",
      },
      {
        type: "listen",
        label: "Listen",
        description: "Wait for a reply and save all of it.",
        category: "listen",
        icon: "listen",
      },
    ],
  },
  {
    id: "logic",
    label: "Logic",
    icon: "logic",
    steps: [
      {
        type: "condition",
        label: "Condition",
        description: "Route by variable conditions.",
        category: "logic",
        icon: "condition",
      },
      {
        type: "setVariable",
        label: "Set",
        description: "Set or update variables.",
        category: "logic",
        icon: "set",
      },
      {
        type: "component",
        label: "Component",
        description: "Reuse a component inside the flow.",
        category: "logic",
        icon: "component",
      },
      {
        type: "end",
        label: "End",
        description: "End the conversation.",
        category: "logic",
        icon: "end",
      },
    ],
  },
  {
    id: "dev",
    label: "Dev",
    icon: "dev",
    steps: [
      {
        type: "tool",
        label: "Tool",
        description: "Run an integration or MCP tool.",
        category: "dev",
        icon: "tool",
      },
      {
        type: "function",
        label: "Function",
        description: "Execute a reusable function tool.",
        category: "dev",
        icon: "function",
      },
      {
        type: "api",
        label: "API",
        description: "Make an HTTP request.",
        category: "dev",
        icon: "api",
      },
      {
        type: "integration",
        label: "Integration",
        description: "Run a connected provider tool.",
        category: "dev",
        icon: "integration",
      },
      {
        type: "mcp",
        label: "MCP",
        description: "Call a tool on an MCP server.",
        category: "dev",
        icon: "mcp",
      },
      {
        type: "javascript",
        label: "JavaScript",
        description: "Run a JavaScript snippet.",
        category: "dev",
        icon: "javascript",
      },
      {
        type: "kbSearch",
        label: "KB search",
        description: "Query the knowledge base.",
        category: "dev",
        icon: "kb",
      },
      {
        type: "callForward",
        label: "Call forward",
        description: "Transfer a phone call.",
        category: "dev",
        icon: "call",
      },
      {
        type: "customAction",
        label: "Custom action",
        description: "Emit a custom action trace.",
        category: "dev",
        icon: "custom",
      },
    ],
  },
]

/**
 * Names and icons come from the shared step catalogue, so the connect menu
 * calls a step what the library, the canvas and the inspector call it — it
 * still said "Call forward", "JavaScript" and "Component" after the rest of the
 * builder had moved to "Handoff", "Code" and "Workflow".
 */
const withCatalogueNames = <
  T extends { type: NodeType; label: string; icon?: IconName },
>(
  step: T
): T => ({
  ...step,
  label: STEP_LABELS[step.type],
  icon: STEP_ICONS[step.type] ?? step.icon,
})

const stepsByCategory: Category[] = stepsByCategoryRaw.map((category) => ({
  ...category,
  steps: category.steps.map(withCatalogueNames),
}))

const connectCategories: ConnectCategory[] = (
  [
    ...stepsByCategory,
    {
      id: "actions",
      label: "Actions",
      steps: [
        {
          type: "customAction",
          label: "Custom action",
          description: "Emit a custom action trace.",
          icon: "custom",
        },
        {
          type: "component",
          label: "Component",
          description: "Reuse a component inside the flow.",
          icon: "component",
        },
        {
          type: "end",
          label: "End",
          description: "End the conversation.",
          icon: "end",
        },
      ],
    },
  ] as ConnectCategory[]
).map((category) => ({
  ...category,
  steps: category.steps.map(withCatalogueNames),
}))

/* --- step library -----------------------------------------------------
   The library is one flat panel, not a rail of popovers. Its first group
   swaps with the mode picker in the header: Scripted lists the steps that
   send fixed content, Agentic lists the ones that hand a turn to a model.
   Tools and Logic are shared by both modes and never change. */

type PaletteMode = "scripted" | "agentic"

type PaletteGroup = {
  id: string
  label: string
  /** Only the leading group is swapped by the mode picker. */
  modal?: boolean
  steps: StepOption[]
}

/* Name and icon come from the shared step catalogue, so the library can never
   call a step something the canvas, the inspector or the run log does not. */
const paletteStep = (
  type: NodeType,
  description: string,
  category: CategoryId
): StepOption => ({
  type,
  label: STEP_LABELS[type],
  icon: STEP_ICONS[type] ?? "component",
  description,
  category,
})

const SCRIPTED_GROUP: PaletteGroup = {
  id: "scripted",
  label: "Scripted",
  modal: true,
  steps: [
    paletteStep("message", "Send a scripted message.", "talk"),
    paletteStep("card", "Show an image, text, and buttons.", "talk"),
    paletteStep("carousel", "Show multiple scrollable cards.", "talk"),
    paletteStep("buttons", "Branch with clickable choices.", "listen"),
    paletteStep("listen", "Wait for a reply and save all of it.", "listen"),
  ],
}

const AGENTIC_GROUP: PaletteGroup = {
  id: "agentic",
  label: "Agentic",
  modal: true,
  steps: [
    paletteStep("prompt", "Write one reply with AI.", "talk"),
    paletteStep(
      "playbook",
      "Hand off to an agentic playbook with exit paths.",
      "agent"
    ),
    paletteStep("crew", "Coordinate multiple AI workers mid-flow.", "agent"),
  ],
}

const TOOLS_GROUP: PaletteGroup = {
  id: "tools",
  label: "Tools",
  steps: [
    paletteStep("api", "Make an HTTP request.", "dev"),
    paletteStep("function", "Execute a reusable function tool.", "dev"),
    paletteStep("integration", "Run a connected provider tool.", "dev"),
    paletteStep("mcp", "Call a tool on an MCP server.", "dev"),
  ],
}

const LOGIC_GROUP: PaletteGroup = {
  id: "logic",
  label: "Logic",
  steps: [
    paletteStep("setVariable", "Set or update variables.", "logic"),
    paletteStep("condition", "Route by variable conditions.", "logic"),
    paletteStep(
      "operator",
      "Run an AI operator inside deterministic logic.",
      "agent"
    ),
    paletteStep("javascript", "Run a JavaScript snippet.", "dev"),
    paletteStep("component", "Run another workflow and come back.", "logic"),
    paletteStep("end", "End the conversation.", "logic"),
  ],
}

const paletteGroups = (mode: PaletteMode): PaletteGroup[] => [
  mode === "agentic" ? AGENTIC_GROUP : SCRIPTED_GROUP,
  TOOLS_GROUP,
  LOGIC_GROUP,
]

const PALETTE_MODE_LABEL: Record<PaletteMode, string> = {
  scripted: "Scripted",
  agentic: "Agentic",
}

const PALETTE_MODE_STORAGE_KEY = "osonflow:workflow-palette-mode"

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
])

const createId = (prefix: string) =>
  `${prefix}_${Math.random().toString(36).slice(2, 10)}`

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

/**
 * The library entry for a step type. The palette groups are searched first so
 * a step is named the way the library names it — Code, Workflow, Set — rather
 * than by the older internal label the connect menu still carries.
 */
const getStepOption = (type: NodeType) =>
  [SCRIPTED_GROUP, AGENTIC_GROUP, TOOLS_GROUP, LOGIC_GROUP]
    .flatMap((group) => group.steps)
    .find((step) => step.type === type) ??
  stepsByCategory
    .flatMap((category) => category.steps)
    .find((step) => step.type === type)

const getAccent = (type: NodeType): GenericNodeData["accent"] => {
  if (type === "start") {
    return "system"
  }

  return getStepOption(type)?.category ?? "system"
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
        label: STEP_LABELS[type],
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
      const step = getStepOption(type)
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

const isEditableTarget = (target: EventTarget | null) => {
  const element = target as HTMLElement | null

  return Boolean(
    element &&
    (element.isContentEditable ||
      element.closest('input, textarea, select, [contenteditable="true"]'))
  )
}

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
  merged.data = data as WorkflowEdgeData | null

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

const nodesFromDefinition = (definition: WorkflowDefinition): WorkflowNode[] =>
  definition.nodes.map((node) => ({
    ...node,
    type: node.type,
    data: node.data,
    // The block menu already refuses to delete Start; keep the keyboard in
    // step with it instead of letting Backspace orphan the whole graph.
    deletable: node.type !== "start",
  }))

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

const getPointerClientPoint = (
  event: MouseEvent | PointerEvent | TouchEvent
) => {
  if ("changedTouches" in event && event.changedTouches.length > 0) {
    const touch = event.changedTouches[0]

    if (!touch) {
      return { x: 0, y: 0 }
    }

    return {
      x: touch.clientX,
      y: touch.clientY,
    }
  }

  return {
    x: (event as MouseEvent | PointerEvent).clientX,
    y: (event as MouseEvent | PointerEvent).clientY,
  }
}

const connectReleaseBlockerSelector = [
  ".top-actions",
  ".bottom-tools",
  ".step-library",
  ".canvas-navigation-panel",
  ".node-action-menu",
  ".collaboration-strip",
].join(", ")

const isConnectReleaseBlocked = (target: Element | null) =>
  Boolean(target?.closest(connectReleaseBlockerSelector))

const clampValue = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), Math.max(min, max))

/* Canvas menus are absolutely positioned inside .builder-shell, so a viewport
   point taken off an event has to be rebased onto the shell before it can be
   used as left/top — otherwise the menu opens offset by however wide the
   dashboard sidebar happens to be. Clamping is against the shell for the same
   reason: the window is not the box the menu lives in. */
const shellMenuPoint = (
  shell: HTMLElement | null,
  clientX: number,
  clientY: number,
  menuWidth: number,
  menuHeight: number
) => {
  const rect = shell?.getBoundingClientRect()
  const width = rect?.width ?? window.innerWidth
  const height = rect?.height ?? window.innerHeight

  return {
    x: clampValue(clientX - (rect?.left ?? 0) + 8, 8, width - menuWidth - 8),
    y: clampValue(clientY - (rect?.top ?? 0) + 8, 8, height - menuHeight - 8),
  }
}

const isPointInsideElement = (
  point: { x: number; y: number },
  element: HTMLElement
) => {
  const rect = element.getBoundingClientRect()

  return (
    point.x >= rect.left &&
    point.x <= rect.right &&
    point.y >= rect.top &&
    point.y <= rect.bottom
  )
}

const getSourceHandleScreenPoint = (
  root: HTMLElement | null,
  sourceId: string,
  sourceHandle: string | null
) => {
  if (!root) {
    return null
  }

  const sourceElement =
    Array.from(root.querySelectorAll<HTMLElement>(".react-flow__node")).find(
      (element) => element.getAttribute("data-id") === sourceId
    ) ?? null

  if (!sourceElement) {
    return null
  }

  const sourceHandles = Array.from(
    sourceElement.querySelectorAll<HTMLElement>(".react-flow__handle")
  ).filter(
    (handle) =>
      handle.classList.contains("source") ||
      handle.classList.contains("react-flow__handle-right") ||
      handle.getAttribute("data-handlepos") === "right"
  )
  const matchedHandle = sourceHandle
    ? sourceHandles.find(
        (handle) => handle.getAttribute("data-handleid") === sourceHandle
      )
    : null
  const defaultHandle =
    sourceHandles.find((handle) => !handle.getAttribute("data-handleid")) ??
    sourceHandles.find((handle) =>
      handle.classList.contains("react-flow__handle-right")
    ) ??
    sourceHandles[0]
  const handle = matchedHandle ?? defaultHandle

  if (!handle) {
    return null
  }

  const rect = handle.getBoundingClientRect()

  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  }
}

export const WorkflowBuilderView = ({
  initialWorkflowId,
}: {
  initialWorkflowId?: string
}) => {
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
  const pendingConnectionRef = useRef<PendingConnection | null>(null)
  const suppressNextPaneClickRef = useRef(false)
  const suppressSelectionRef = useRef(false)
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
    // /workflows is the list; an unsaved draft lives at /workflows/new.
    const nextPath = id ? `/workflows/${id}` : "/workflows/new"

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
  const [nodeMenu, setNodeMenu] = useState<NodeActionMenuState | null>(null)
  const [inspectorMenuOpen, setInspectorMenuOpen] = useState(false)
  const [navigationPanelOpen, setNavigationPanelOpen] = useState(false)
  const [collaboratorsPanelOpen, setCollaboratorsPanelOpen] = useState(false)
  const [canvasNavigationMode, setCanvasNavigationMode] =
    useState<CanvasNavigationMode>("mouse")
  const [canvasMenu, setCanvasMenu] = useState<CanvasActionMenuState | null>(
    null
  )
  const [edgeMenu, setEdgeMenu] = useState<EdgeActionMenuState | null>(null)
  const [connectMenu, setConnectMenu] = useState<ConnectActionMenuState | null>(
    null
  )
  const [copiedNode, setCopiedNode] = useState<WorkflowNode | null>(null)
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
  const [viewportVersion, setViewportVersion] = useState(0)
  const [canvasViewport, setCanvasViewport] = useState<Viewport>(
    DEFAULT_CANVAS_VIEWPORT
  )
  const [remoteCursors, setRemoteCursors] = useState<RemoteCursor[]>([])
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
  const isTrackpadNavigation = canvasNavigationMode === "trackpad"

  const renderedNodeTypes = useMemo(() => nodeTypes, [])
  const renderedEdgeTypes = useMemo(() => edgeTypes, [])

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

  const nodeStats = useQuery(
    api.private.workflowAnalytics.getNodeStats,
    heatmapOn && workflowId ? { workflowId } : "skip"
  )

  const heatByNodeId = useMemo(() => {
    const byId = new Map<string, NodeHeat>()

    if (!heatmapOn || !nodeStats) {
      return byId
    }

    for (const entry of nodeStats.nodes) {
      byId.set(entry.nodeId, entry)
    }

    return byId
  }, [heatmapOn, nodeStats])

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
                "--drop-label": `"${formatHeatCount(heat.stoppedHere)} left"`,
              } as CSSProperties)
            : null),
        } as CSSProperties,
      }
    })
  }, [
    heatByNodeId,
    nodes,
    remoteSelectionByNodeId,
    runActiveNodeId,
    runWaitingNodeId,
  ])

  const menuNode = useMemo(
    () => nodes.find((node) => node.id === nodeMenu?.nodeId) ?? null,
    [nodes, nodeMenu?.nodeId]
  )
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
  const edgeColorsInUse = useMemo(
    () =>
      Array.from(
        new Set(edges.map((edge) => resolveEdgeColor(edge.data?.color)))
      ),
    [edges]
  )
  const menuEdge = useMemo(
    () => edges.find((edge) => edge.id === edgeMenu?.edgeId) ?? null,
    [edges, edgeMenu?.edgeId]
  )
  const activeConnectCategory = useMemo(
    () =>
      connectCategories.find(
        (category) => category.id === connectMenu?.activeCategory
      ) ?? null,
    [connectMenu?.activeCategory]
  )

  /* The library panel is always open, so the mode picker is the only thing
     worth remembering between visits. */
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(PALETTE_MODE_STORAGE_KEY)
      if (stored === "scripted" || stored === "agentic") {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- client-only preference, necessarily read after hydration
        setPaletteMode(stored)
      }
    } catch {
      // Blocked storage (private windows, strict site settings) keeps the default.
    }
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem(PALETTE_MODE_STORAGE_KEY, paletteMode)
    } catch {
      // Nothing to do: the choice simply is not remembered.
    }
  }, [paletteMode])

  useEffect(() => {
    const shellRect = builderShellRef.current?.getBoundingClientRect()

    if (!reactFlow || !shellRect) {
      setRemoteCursors([])
      return
    }

    setRemoteCursors(
      (presenceMembers ?? [])
        .filter((member) => !member.isSelf && member.cursor)
        .map((member) => {
          const cursor = member.cursor ?? { x: 0, y: 0 }
          const screenPosition = reactFlow.flowToScreenPosition(cursor)

          return {
            userId: member.userId,
            name: member.name,
            initials: member.initials,
            color: member.color,
            x: screenPosition.x - shellRect.left,
            y: screenPosition.y - shellRect.top,
          }
        })
    )
  }, [presenceMembers, reactFlow, viewportVersion])

  const connectPreviewPath = useMemo(() => {
    if (!connectMenu) {
      return null
    }

    const sourcePoint = {
      x: connectMenu.sourceFlowPoint.x * canvasViewport.zoom + canvasViewport.x,
      y: connectMenu.sourceFlowPoint.y * canvasViewport.zoom + canvasViewport.y,
    }
    const targetPoint = {
      x: connectMenu.x + CONNECT_MENU_PLUS_CENTER_OFFSET.x,
      y: connectMenu.y + CONNECT_MENU_PLUS_CENTER_OFFSET.y,
    }
    const sourcePosition =
      targetPoint.x < sourcePoint.x ? Position.Left : Position.Right
    const targetPosition =
      sourcePosition === Position.Left ? Position.Right : Position.Left
    const [path] = getSmoothStepPath({
      sourceX: sourcePoint.x,
      sourceY: sourcePoint.y,
      sourcePosition,
      targetX: targetPoint.x,
      targetY: targetPoint.y,
      targetPosition,
      borderRadius: 16,
    })

    return path
  }, [canvasViewport, connectMenu])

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
    setNodeMenu(null)
    setCanvasMenu(null)
    setEdgeMenu(null)
    setConnectMenu(null)

    if (runLaunchTimerRef.current !== null) {
      window.clearTimeout(runLaunchTimerRef.current)
    }

    runLaunchTimerRef.current = window.setTimeout(() => {
      setIsRunLaunching(false)
      runLaunchTimerRef.current = null
    }, 780)
  }, [clearSelectedNode])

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
    const library = shell?.querySelector<HTMLElement>(".step-library")
    const libraryRight =
      library && bounds
        ? library.getBoundingClientRect().right - bounds.left
        : 0
    const left =
      drawerMode === "run" || drawerMode === "replay"
        ? 28
        : Math.max(28, libraryRight + 24)
    // The inspector and the run chat both dock right at the same width; when
    // both are open they sit side by side. The shell already carries a class
    // for the open inspector, so read that rather than depend on state that is
    // derived further down the component.
    const dockedPanels =
      (shell?.classList.contains("inspector-open") ? 1 : 0) +
      (drawerMode === "run" || drawerMode === "replay" ? 1 : 0)
    const right = Math.max(
      left + 240,
      shellWidth - dockedPanels * (panel + inset) - inset
    )
    // Room for the toolbar, which lifts away once a run is on screen.
    const top = drawerMode === "run" || drawerMode === "replay" ? 28 : 84
    const bottom = Math.max(
      top + 180,
      shellHeight -
        (drawerMode === "run" || drawerMode === "replay"
          ? readShellLength("--dock-h", 264) + inset
          : 0) -
        70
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

      const width = node.width ?? (node.type === "start" ? 148 : 300)
      const height = node.height ?? (node.type === "start" ? 56 : 126)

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
      const width = (node.width ?? (node.type === "start" ? 148 : 300)) * zoom
      const height = (node.height ?? (node.type === "start" ? 56 : 126)) * zoom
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
      const width = node.width ?? (node.type === "start" ? 148 : 300)
      const height = node.height ?? (node.type === "start" ? 56 : 126)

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
   * the open inspector.
   */
  const fitCanvas = useCallback(
    (duration = 320) => {
      if (!reactFlow) {
        return
      }

      // ReactFlow's own store, not the local ref: it is populated (and its
      // nodes measured) before the ref effect has run, which is exactly when
      // the workflow-loaded fit fires.
      const graphNodes = reactFlow.getNodes()

      if (graphNodes.length === 0) {
        return
      }

      const area = visibleCanvasRect()
      const bounds = getNodesBounds(graphNodes)
      const { x, y, zoom } = getViewportForBounds(
        bounds,
        area.width,
        area.height,
        0.2,
        WORKFLOW_FIT_VIEW_OPTIONS.maxZoom ?? 0.88,
        WORKFLOW_FIT_VIEW_OPTIONS.padding ?? 0.45
      )

      reactFlow.setViewport(
        { x: x + area.left, y: y + area.top, zoom },
        { duration }
      )
    },
    [reactFlow, visibleCanvasRect]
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

  const handleNodeDragStart = useCallback<NodeDragHandler>(() => {
    // Keep the block selected through the drag; only transient popovers close.
    suppressSelectionRef.current = true
    setNodeMenu(null)
    setCanvasMenu(null)
    setEdgeMenu(null)
    setConnectMenu(null)
  }, [])

  /** Vertical gap under a node that counts as "drop it onto this block". */
  const DOCK_GAP = 46

  /**
   * Wrap a step in a Block. Blocks are the canvas's default presentation, so
   * a single dropped step reads the same as a stack of them and can be added
   * to later without the node changing shape under the cursor.
   */
  const wrapStepInBlock = (
    step: BlockStep,
    node: {
      id: string
      position: { x: number; y: number }
      customName?: string
      blockColor?: BlockColor
    }
  ): WorkflowNode =>
    ({
      id: node.id,
      type: "block",
      position: node.position,
      data: {
        label: "Block",
        customName: node.customName,
        blockColor: node.blockColor,
        steps: [step],
      } as NodeData,
      deletable: true,
    }) as WorkflowNode

  const toBlockSteps = (node: WorkflowNode): BlockStep[] =>
    node.type === "block"
      ? ((node.data as BlockNodeData).steps ?? [])
      : [
          {
            id: createId("step"),
            type: node.type as NodeType,
            data: node.data,
          },
        ]

  /**
   * Merge the dragged node into the node it was dropped under, producing a
   * Block whose steps run top-to-bottom with no wires between them.
   */
  const mergeIntoBlock = (targetId: string, draggedId: string) => {
    const target = nodes.find((entry) => entry.id === targetId)
    const dragged = nodes.find((entry) => entry.id === draggedId)

    if (!target || !dragged) {
      return false
    }

    const targetSteps = toBlockSteps(target)
    const draggedSteps = toBlockSteps(dragged)
    const targetLast = targetSteps[targetSteps.length - 1]

    // Branching steps end a block: nothing can follow them inside it.
    if (targetLast && isTerminalStepType(targetLast.type)) {
      return false
    }

    if (
      draggedSteps.slice(0, -1).some((step) => isTerminalStepType(step.type))
    ) {
      return false
    }

    const steps = [...targetSteps, ...draggedSteps]
    const newLast = steps[steps.length - 1]!
    const lastHasPorts = stepPorts(newLast).length > 0

    setNodes((next) =>
      next
        .filter((entry) => entry.id !== draggedId)
        .map((entry) =>
          entry.id === targetId
            ? {
                ...entry,
                type: "block",
                data: {
                  label: "Block",
                  customName: target.data.customName,
                  blockColor: target.data.blockColor,
                  steps,
                } as NodeData,
              }
            : entry
        )
    )

    setEdges((next) =>
      next
        // The wire between the two merged nodes becomes implicit.
        .filter(
          (edge) =>
            !(edge.source === targetId && edge.target === draggedId) &&
            !(edge.source === draggedId && edge.target === targetId)
        )
        .map((edge) => {
          if (edge.source === draggedId) {
            // The dragged node is now the block's last step, so its ports are
            // the block's ports.
            return { ...edge, source: targetId }
          }

          if (edge.target === draggedId) {
            return { ...edge, target: targetId, targetHandle: null }
          }

          return edge
        })
        .filter((edge) => edge.source !== edge.target)
        // If the new last step branches, the block exits by its ports only.
        .filter(
          (edge) =>
            !(lastHasPorts && edge.source === targetId && !edge.sourceHandle)
        )
    )

    setSelectedNodeId(targetId)
    return true
  }

  const writeBlockSteps = (nodeId: string, steps: BlockStep[]) => {
    if (steps.length === 0) {
      setNodes((next) => next.filter((entry) => entry.id !== nodeId))
      setEdges((next) =>
        next.filter((edge) => edge.source !== nodeId && edge.target !== nodeId)
      )
      setBlockStepSelection(null)
      return
    }

    setNodes((next) =>
      next.map((entry) =>
        entry.id === nodeId
          ? ({
              ...entry,
              type: "block",
              data: { ...(entry.data as BlockNodeData), steps } as NodeData,
            } as WorkflowNode)
          : entry
      )
    )
  }

  /** Append a step to a node, turning it into a block if it is not one yet. */
  const appendStepToNode = (nodeId: string, type: NodeType) => {
    const target = nodes.find((entry) => entry.id === nodeId)

    if (!target || target.type === "start") {
      return false
    }

    const steps = toBlockSteps(target)
    const last = steps[steps.length - 1]

    if (last && isTerminalStepType(last.type)) {
      toast(
        `${last.data.customName?.trim() || stepLabel(last.type)} branches, so nothing can stack under it.`
      )
      return false
    }

    const step: BlockStep = {
      id: createId("step"),
      type,
      data: createNodeData(type),
    }
    const nextSteps = [...steps, step]

    setNodes((next) =>
      next.map((entry) =>
        entry.id === nodeId
          ? {
              ...entry,
              type: "block",
              data: {
                label: "Block",
                customName: target.data.customName,
                blockColor: target.data.blockColor,
                steps: nextSteps,
              } as NodeData,
            }
          : entry
      )
    )

    // A branching step takes over the block's exit.
    if (stepPorts(step).length > 0) {
      setEdges((next) =>
        next.filter((edge) => !(edge.source === nodeId && !edge.sourceHandle))
      )
    }

    setSelectedNodeId(nodeId)
    setBlockStepSelection({ nodeId, stepId: step.id })
    return true
  }

  /** Pull a step back out of its block into a standalone node. */
  const extractStepFromBlock = (nodeId: string, stepId: string) => {
    const block = nodes.find((entry) => entry.id === nodeId)

    if (!block || block.type !== "block") {
      return
    }

    const steps = (block.data as BlockNodeData).steps ?? []
    const index = steps.findIndex((step) => step.id === stepId)
    const step = steps[index]

    if (!step) {
      return
    }

    const wasLast = index === steps.length - 1
    const newId = createId(step.type)

    setNodes((next) => [
      ...next,
      wrapStepInBlock(step, {
        id: newId,
        position: {
          x: block.position.x + 360,
          y: block.position.y + index * 40,
        },
      }),
    ])

    if (wasLast) {
      // The block's exits belonged to this step, so they travel with it.
      setEdges((next) => [
        ...next.map((edge) =>
          edge.source === nodeId ? { ...edge, source: newId } : edge
        ),
        createWorkflowEdge({ source: nodeId, target: newId }),
      ])
    }

    writeBlockSteps(
      nodeId,
      steps.filter((entry) => entry.id !== stepId)
    )
    setBlockStepSelection(null)
    setSelectedNodeId(newId)
  }

  /** Reorder within a block; the branching last step stays pinned. */
  const moveStepInBlock = (
    nodeId: string,
    stepId: string,
    direction: -1 | 1
  ) => {
    const block = nodes.find((entry) => entry.id === nodeId)

    if (!block || block.type !== "block") {
      return
    }

    const steps = [...((block.data as BlockNodeData).steps ?? [])]
    const index = steps.findIndex((step) => step.id === stepId)
    const target = index + direction
    const moving = steps[index]
    const displaced = steps[target]

    if (!moving || !displaced) {
      return
    }

    if (isTerminalStepType(moving.type) || isTerminalStepType(displaced.type)) {
      toast("A branching step has to stay last in its block.")
      return
    }

    steps[index] = displaced
    steps[target] = moving
    writeBlockSteps(nodeId, steps)
  }

  /** Break a block back into separate wired nodes. */
  const splitBlock = (node: WorkflowNode) => {
    if (node.type !== "block") {
      setNodeMenu(null)
      return
    }

    const steps = (node.data as BlockNodeData).steps ?? []

    if (steps.length < 2) {
      setNodeMenu(null)
      return
    }

    const ids = steps.map((step, index) =>
      index === 0 ? node.id : createId(step.type)
    )

    setNodes((next) => [
      ...next.map((entry) =>
        entry.id === node.id
          ? ({
              ...entry,
              type: "block",
              data: {
                label: "Block",
                blockColor: (entry.data as BlockNodeData).blockColor,
                steps: [steps[0]!],
              } as NodeData,
            } as WorkflowNode)
          : entry
      ),
      ...steps.slice(1).map((step, offset) =>
        wrapStepInBlock(step, {
          id: ids[offset + 1]!,
          position: {
            x: node.position.x + (offset + 1) * 340,
            y: node.position.y,
          },
        })
      ),
    ])

    setEdges((next) => [
      // The block's exits belonged to its last step.
      ...next.map((edge) =>
        edge.source === node.id
          ? { ...edge, source: ids[ids.length - 1]! }
          : edge
      ),
      ...ids
        .slice(0, -1)
        .map((id, index) =>
          createWorkflowEdge({ source: id, target: ids[index + 1]! })
        ),
    ])

    setBlockStepSelection(null)
    setNodeMenu(null)
  }

  const findDockTarget = (dragged: WorkflowNode) => {
    const draggedBounds = getNodeBounds(dragged)

    if (!draggedBounds) {
      return null
    }

    return (
      nodes.find((candidate) => {
        if (candidate.id === dragged.id || candidate.type === "start") {
          return false
        }

        const bounds = getNodeBounds(candidate)

        if (!bounds) {
          return false
        }

        const aligned =
          Math.abs(bounds.x - draggedBounds.x) < bounds.width * 0.6
        const gap = draggedBounds.y - (bounds.y + bounds.height)

        return aligned && gap > -bounds.height * 0.55 && gap < DOCK_GAP
      }) ?? null
    )
  }

  // Not memoised on purpose: docking reads the live node list.
  const handleNodeDragStop: NodeDragHandler = (_event, node) => {
    const releaseSelection = () => {
      window.setTimeout(() => {
        suppressSelectionRef.current = false
      }, 160)
    }

    // Dropped just under another node? Stack them into one block.
    const dockTarget = findDockTarget(node as WorkflowNode)

    if (dockTarget && mergeIntoBlock(dockTarget.id, node.id)) {
      releaseSelection()
      return
    }

    // Selection is frozen during the drag so the inspector cannot re-frame the
    // canvas underneath the pointer; adopt the dragged block once it lands.
    setSelectedNodeId(node.id)
    releaseSelection()
  }

  const onEdgesChange = useCallback((changes: EdgeChange[]) => {
    setEdges((next) => applyEdgeChanges(changes, next))
  }, [])

  const onConnect = useCallback((connection: Connection) => {
    const { source, target } = connection

    if (!source || !target) {
      pendingConnectionRef.current = null
      setConnectMenu(null)
      return
    }

    pendingConnectionRef.current = null
    setConnectMenu(null)
    setEdgeMenu(null)
    setEdges((next) =>
      addEdge(
        createWorkflowEdge({
          source,
          target,
          sourceHandle: connection.sourceHandle,
          targetHandle: connection.targetHandle,
        }),
        next
      )
    )
  }, [])

  const onSelectionChange = useCallback(
    ({ nodes: selected }: { nodes: Node[] }) => {
      if (suppressSelectionRef.current) {
        return
      }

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

  const createCanvasNode = (
    type: NodeType,
    position: { x: number; y: number }
  ) => {
    if (type === "start" && nodes.some((node) => node.type === "start")) {
      toast("Only one Start node is allowed.")
      return null
    }

    const id = createId(type)

    // Start is the one node that is never a block: it has no configuration of
    // its own and nothing can stack under it.
    if (type === "start" || type === "block") {
      const node = {
        id,
        type,
        position,
        data: createNodeData(type),
        deletable: type !== "start",
      }

      setNodes((next) => [...next, node])
      setSelectedNodeId(id)

      return node
    }

    const step: BlockStep = {
      id: createId("step"),
      type,
      data: createNodeData(type),
    }
    const node = wrapStepInBlock(step, { id, position })

    setNodes((next) => [...next, node])
    setSelectedNodeId(id)
    setBlockStepSelection({ nodeId: id, stepId: step.id })

    return node
  }

  /**
   * Nudges a new node down until it stops sitting on an existing one.
   *
   * A step dropped at the pointer used to land straight on top of whatever was
   * already there, which reads as the step having failed to appear at all.
   */
  const findFreePosition = (
    type: NodeType,
    position: { x: number; y: number }
  ) => {
    const size = getEstimatedNodeSize(type)
    const gap = 24
    let candidate = { ...position }

    for (let attempt = 0; attempt < 40; attempt += 1) {
      const overlaps = nodesRef.current.some((existing) => {
        const bounds = getNodeBounds(existing)

        if (!bounds) return false

        return (
          candidate.x < bounds.x + bounds.width + gap &&
          candidate.x + size.width + gap > bounds.x &&
          candidate.y < bounds.y + bounds.height + gap &&
          candidate.y + size.height + gap > bounds.y
        )
      })

      if (!overlaps) {
        return candidate
      }

      candidate = { x: candidate.x, y: candidate.y + size.height + gap * 2 }
    }

    return candidate
  }

  /**
   * Clicking a step in the library adds it, the same as dragging it out does.
   *
   * The library was drag-only, which is invisible: there is nothing on a list
   * of steps that says "you have to drag me", so a click that does nothing
   * reads as the builder being broken. A click drops the step beside whatever
   * is selected and wires it up, because that is what the user was going to do
   * with it anyway.
   */
  const addStepFromLibrary = (type: NodeType) => {
    if (!reactFlow) {
      return
    }

    const anchor =
      nodesRef.current.find((node) => node.id === selectedNodeId) ??
      nodesRef.current[nodesRef.current.length - 1] ??
      null

    let position: { x: number; y: number }

    if (anchor) {
      const bounds = getNodeBounds(anchor)
      position = findFreePosition(type, {
        x: (bounds?.x ?? 0) + (bounds?.width ?? 200) + 120,
        y: bounds?.y ?? 0,
      })
    } else {
      const area = visibleCanvasRect()
      position = findFreePosition(
        type,
        reactFlow.screenToFlowPosition({
          x: area.offsetX + (area.left + area.right) / 2,
          y: area.offsetY + (area.top + area.bottom) / 2,
        })
      )
    }

    const created = createCanvasNode(type, position)

    if (!created) {
      return
    }

    // Only wire it up when the anchor's plain "next" port is still free —
    // guessing at a branch port would silently reroute an existing path.
    const anchorHasDefaultExit =
      anchor &&
      anchor.id !== created.id &&
      (() => {
        const steps = toBlockSteps(anchor)
        const last = steps[steps.length - 1]
        return !last || stepPorts(last).length === 0
      })() &&
      !edges.some((edge) => edge.source === anchor.id && !edge.sourceHandle)

    if (anchor && anchorHasDefaultExit) {
      setEdges((next) =>
        addEdge(
          createWorkflowEdge({
            id: createId("edge"),
            source: anchor.id,
            target: created.id,
          }),
          next
        )
      )
    }
  }

  const connectToNewNode = (type: NodeType) => {
    if (!connectMenu || !reactFlow) {
      return
    }

    const viewport = reactFlow.getViewport()
    const targetPoint = {
      x: connectMenu.x + CONNECT_MENU_PLUS_CENTER_OFFSET.x,
      y: connectMenu.y + CONNECT_MENU_PLUS_CENTER_OFFSET.y,
    }
    const targetFlowPoint = {
      x: (targetPoint.x - viewport.x) / viewport.zoom,
      y: (targetPoint.y - viewport.y) / viewport.zoom,
    }
    const sourceIsLeftOfTarget =
      connectMenu.sourceFlowPoint.x <= targetFlowPoint.x
    const position = getNodePositionForTargetPoint(
      type,
      targetFlowPoint,
      sourceIsLeftOfTarget
    )
    const created = createCanvasNode(type, position)
    if (!created) {
      setConnectMenu(null)
      return
    }

    setEdges((next) =>
      addEdge(
        createWorkflowEdge({
          id: createId("edge"),
          source: connectMenu.source,
          sourceHandle: connectMenu.sourceHandle,
          target: created.id,
        }),
        next
      )
    )
    setConnectMenu(null)
  }

  const onStepDragStart = (
    event: DragEvent<HTMLButtonElement>,
    step: StepOption
  ) => {
    event.dataTransfer.setData("application/workflow-node", step.type)
    event.dataTransfer.setData("text/plain", step.label)
    event.dataTransfer.effectAllowed = "move"
  }

  const onCanvasDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = "move"
  }

  const onCanvasDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()

    const type = event.dataTransfer.getData(
      "application/workflow-node"
    ) as NodeType
    if (!type || !reactFlow) {
      return
    }

    const position = reactFlow.screenToFlowPosition({
      x: event.clientX,
      y: event.clientY,
    })

    // Dropped on top of a node? Stack into it instead of making a new node.
    const dropTarget = nodes.find((candidate) => {
      if (candidate.type === "start") {
        return false
      }

      const bounds = getNodeBounds(candidate)

      if (!bounds) {
        return false
      }

      return (
        position.x >= bounds.x &&
        position.x <= bounds.x + bounds.width &&
        position.y >= bounds.y &&
        position.y <= bounds.y + bounds.height
      )
    })

    if (dropTarget && type !== "start") {
      appendStepToNode(dropTarget.id, type)
      return
    }

    createCanvasNode(type, position)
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

  const openConnectActionMenu = useCallback(
    (pending: PendingConnection, point: { x: number; y: number }) => {
      if (!reactFlow) {
        return
      }

      const menuWidth =
        CONNECT_MENU_WIDTH + CONNECT_MENU_GAP + CONNECT_SUBMENU_WIDTH
      const menuHeight = CONNECT_MENU_HEIGHT
      const shell = builderShellRef.current
      const shellRect = shell?.getBoundingClientRect()
      const releaseBlockers = shell
        ? Array.from(
            shell.querySelectorAll<HTMLElement>(connectReleaseBlockerSelector)
          )
        : []

      if (
        releaseBlockers.some((element) => isPointInsideElement(point, element))
      ) {
        return
      }

      const localPoint = shellRect
        ? {
            x: point.x - shellRect.left,
            y: point.y - shellRect.top,
          }
        : point
      const shellWidth = shellRect?.width ?? window.innerWidth
      const shellHeight = shellRect?.height ?? window.innerHeight
      const safeLocalPoint = {
        x: clampValue(localPoint.x, 8, shellWidth - 8),
        y: clampValue(localPoint.y, 8, shellHeight - 8),
      }
      const sourceNode = nodes.find((node) => node.id === pending.source)
      const sourceHandleScreenPoint =
        getSourceHandleScreenPoint(
          shell,
          pending.source,
          pending.sourceHandle
        ) ?? pending.sourceScreenPoint
      const nodeWidth =
        sourceNode?.width ?? (sourceNode?.type === "start" ? 148 : 300)
      const nodeHeight =
        sourceNode?.height ?? (sourceNode?.type === "start" ? 56 : 126)
      const sourceCenterScreen = sourceNode
        ? reactFlow.flowToScreenPosition({
            x: sourceNode.position.x + nodeWidth / 2,
            y: sourceNode.position.y + nodeHeight / 2,
          })
        : point
      const shouldConnectFromLeft =
        safeLocalPoint.x < sourceCenterScreen.x - (shellRect?.left ?? 0)
      const sourceEdgeScreen = sourceNode
        ? reactFlow.flowToScreenPosition({
            x: sourceNode.position.x + (shouldConnectFromLeft ? 0 : nodeWidth),
            y: sourceNode.position.y + nodeHeight / 2,
          })
        : point
      const sourceScreen = sourceNode
        ? {
            x: sourceEdgeScreen.x,
            y: sourceHandleScreenPoint?.y ?? sourceEdgeScreen.y,
          }
        : (sourceHandleScreenPoint ?? point)

      clearSelectedNode()
      setDrawerMode(null)
      setNodeMenu(null)
      setCanvasMenu(null)
      setEdgeMenu(null)
      suppressNextPaneClickRef.current = true
      const menuPoint = {
        x: clampValue(safeLocalPoint.x + 8, 8, shellWidth - menuWidth),
        y: clampValue(safeLocalPoint.y + 8, 8, shellHeight - menuHeight),
      }

      setConnectMenu({
        ...pending,
        x: menuPoint.x,
        y: menuPoint.y,
        sourceFlowPoint: reactFlow.screenToFlowPosition(sourceScreen),
        activeCategory: null,
      })
    },
    [clearSelectedNode, nodes, reactFlow]
  )

  const onConnectStart = useCallback<OnConnectStart>(
    (event, params) => {
      clearSelectedNode()
      setDrawerMode(null)
      setNodeMenu(null)
      setCanvasMenu(null)
      setEdgeMenu(null)
      setConnectMenu(null)

      const sourceHandleElement = (event.target as Element | null)?.closest(
        ".react-flow__handle"
      )
      const sourceHandleRect =
        sourceHandleElement instanceof HTMLElement
          ? sourceHandleElement.getBoundingClientRect()
          : null

      pendingConnectionRef.current = params.nodeId
        ? {
            source: params.nodeId,
            sourceHandle: params.handleId,
            sourceScreenPoint: sourceHandleRect
              ? {
                  x: sourceHandleRect.left + sourceHandleRect.width / 2,
                  y: sourceHandleRect.top + sourceHandleRect.height / 2,
                }
              : undefined,
          }
        : null
    },
    [clearSelectedNode]
  )

  const onConnectEnd = useCallback<OnConnectEnd>(
    (event) => {
      const pending = pendingConnectionRef.current
      pendingConnectionRef.current = null

      if (!pending) {
        return
      }

      const target = event.target as Element | null
      if (target?.closest(".react-flow__handle")) {
        return
      }

      if (isConnectReleaseBlocked(target)) {
        return
      }

      const point = getPointerClientPoint(event)
      lastCanvasPointerRef.current = point
      openConnectActionMenu(pending, point)
    },
    [openConnectActionMenu]
  )

  useEffect(() => {
    const handleGlobalConnectionRelease = (
      event: MouseEvent | PointerEvent | TouchEvent
    ) => {
      const pending = pendingConnectionRef.current

      if (!pending) {
        return
      }

      const target = event.target as Element | null
      if (target?.closest(".react-flow__handle")) {
        window.setTimeout(() => {
          pendingConnectionRef.current = null
        }, 0)
        return
      }

      if (isConnectReleaseBlocked(target)) {
        pendingConnectionRef.current = null
        return
      }

      pendingConnectionRef.current = null
      const point = getPointerClientPoint(event)
      lastCanvasPointerRef.current = point
      openConnectActionMenu(pending, point)
    }

    window.addEventListener("pointerup", handleGlobalConnectionRelease, true)
    window.addEventListener("mouseup", handleGlobalConnectionRelease, true)
    window.addEventListener("touchend", handleGlobalConnectionRelease, true)

    return () => {
      window.removeEventListener(
        "pointerup",
        handleGlobalConnectionRelease,
        true
      )
      window.removeEventListener("mouseup", handleGlobalConnectionRelease, true)
      window.removeEventListener(
        "touchend",
        handleGlobalConnectionRelease,
        true
      )
    }
  }, [openConnectActionMenu])

  useEffect(() => {
    if (!connectMenu) {
      return
    }

    const handleOutsideConnectMenuPointerDown = (event: PointerEvent) => {
      const target = event.target as Element | null

      if (target?.closest(".connect-action-menu")) {
        return
      }

      setConnectMenu(null)
      suppressNextPaneClickRef.current = false
    }

    window.addEventListener(
      "pointerdown",
      handleOutsideConnectMenuPointerDown,
      true
    )

    return () => {
      window.removeEventListener(
        "pointerdown",
        handleOutsideConnectMenuPointerDown,
        true
      )
    }
  }, [connectMenu])

  const openNodeActionMenu = useCallback(
    (event: ReactMouseEvent, node: WorkflowNode) => {
      event.preventDefault()
      lastCanvasPointerRef.current = {
        x: event.clientX,
        y: event.clientY,
      }
      const menuWidth = 252
      const menuHeight = 322
      const point = shellMenuPoint(
        builderShellRef.current,
        event.clientX,
        event.clientY,
        menuWidth,
        menuHeight
      )

      setSelectedNodeId(node.id)
      setDrawerMode(null)
      setCanvasMenu(null)
      setConnectMenu(null)
      setEdgeMenu(null)
      setNodeMenu({
        nodeId: node.id,
        x: point.x,
        y: point.y,
        colorOpen: false,
        renaming: false,
        renameValue: getNodeDisplayName(node),
      })
    },
    []
  )

  const handleNodeClick = useCallback<NodeMouseHandler>(
    (_event, node) => {
      openSelectedNode(node as WorkflowNode)
      setDrawerMode(null)
      setNodeMenu(null)
      setInspectorMenuOpen(false)
      setCanvasMenu(null)
      setConnectMenu(null)
      setEdgeMenu(null)
    },
    [openSelectedNode]
  )

  const closeInspector = useCallback(() => {
    clearSelectedNode()
    setNodeMenu(null)
    setInspectorMenuOpen(false)
    setCanvasMenu(null)
    setConnectMenu(null)
    setEdgeMenu(null)
  }, [clearSelectedNode])

  const handleNodeContextMenu = useCallback(
    (event: ReactMouseEvent, node: WorkflowNode) => {
      openNodeActionMenu(event, node)
    },
    [openNodeActionMenu]
  )

  const handleEdgeClick = useCallback(
    (event: ReactMouseEvent, edge: WorkflowEdge) => {
      event.preventDefault()
      event.stopPropagation()
      const menuWidth = 174
      const menuHeight = 168

      clearSelectedNode()
      setDrawerMode(null)
      setNodeMenu(null)
      setCanvasMenu(null)
      setConnectMenu(null)
      const point = shellMenuPoint(
        builderShellRef.current,
        event.clientX,
        event.clientY,
        menuWidth,
        menuHeight
      )
      setEdgeMenu({
        edgeId: edge.id,
        x: point.x,
        y: point.y,
        colorOpen: false,
        labeling: false,
        labelValue: edge.data?.label ?? "",
      })
    },
    [clearSelectedNode]
  )

  const handlePaneClick = useCallback(() => {
    if (suppressNextPaneClickRef.current) {
      suppressNextPaneClickRef.current = false
      return
    }

    closeInspector()
    setNavigationPanelOpen(false)
    setCollaboratorsPanelOpen(false)
    setPublishMenuOpen(false)
  }, [closeInspector])

  const handlePaneContextMenu = useCallback(
    (event: ReactMouseEvent) => {
      event.preventDefault()
      lastCanvasPointerRef.current = {
        x: event.clientX,
        y: event.clientY,
      }

      if (!reactFlow) {
        return
      }

      const menuWidth = 252
      const menuHeight = 386

      clearSelectedNode()
      setDrawerMode(null)
      setNodeMenu(null)
      setConnectMenu(null)
      setEdgeMenu(null)
      const point = shellMenuPoint(
        builderShellRef.current,
        event.clientX,
        event.clientY,
        menuWidth,
        menuHeight
      )
      setCanvasMenu({
        x: point.x,
        y: point.y,
        flowPosition: reactFlow.screenToFlowPosition({
          x: event.clientX,
          y: event.clientY,
        }),
      })
    },
    [clearSelectedNode, reactFlow]
  )

  const setBlockColor = (nodeId: string, color: BlockColor) => {
    // A preset supersedes a hand-picked hue; leaving both set would mean two
    // colours competing for the same card.
    patchNodeData(nodeId, { blockColor: color, customColor: undefined })
    setNodeMenu(null)
  }

  /** Dragging must not close the menu the slider lives in. */
  const setBlockCustomColor = (nodeId: string, customColor: string) => {
    patchNodeData(nodeId, { customColor })
  }

  const setEdgeColor = (
    edgeId: string,
    color: string,
    { close = true }: { close?: boolean } = {}
  ) => {
    setEdges((next) =>
      next.map((edge) =>
        edge.id === edgeId
          ? {
              ...edge,
              data: { ...edge.data, color },
              style: { ...edge.style, ...buildEdgeStyle(color) },
            }
          : edge
      )
    )

    if (close) {
      setEdgeMenu(null)
    }
  }

  const submitEdgeLabel = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!edgeMenu) {
      return
    }

    const label = edgeMenu.labelValue.trim()
    setEdges((next) =>
      next.map((edge) =>
        edge.id === edgeMenu.edgeId
          ? {
              ...edge,
              data: {
                ...edge.data,
                label: label || undefined,
              },
            }
          : edge
      )
    )
    setEdgeMenu(null)
  }

  const deleteEdge = (edgeId: string) => {
    setEdges((next) => next.filter((edge) => edge.id !== edgeId))
    setEdgeMenu(null)
  }

  const createNodeFromCanvasMenu = (type: NodeType) => {
    if (!canvasMenu) {
      return
    }

    createCanvasNode(type, findFreePosition(type, canvasMenu.flowPosition))
    setCanvasMenu(null)
  }

  const pasteCopiedNode = useCallback(
    (position: { x: number; y: number }) => {
      if (!copiedNode) {
        setCanvasMenu(null)
        return
      }

      if (
        copiedNode.type === "start" &&
        nodes.some((node) => node.type === "start")
      ) {
        toast("Start cannot be pasted because one already exists.")
        setCanvasMenu(null)
        return
      }

      const id = createId(copiedNode.type ?? "node")
      const pasted: WorkflowNode = {
        ...copiedNode,
        id,
        selected: false,
        position,
        data: {
          ...cloneNodeData(copiedNode.data),
          customName: `${getNodeDisplayName(copiedNode)} copy`,
        },
      }

      setNodes((next) => [...next, pasted])
      setSelectedNodeId(id)
      setNodeMenu(null)
      setCanvasMenu(null)
    },
    [copiedNode, nodes]
  )

  const pasteNodeAtCanvasMenu = () => {
    if (!canvasMenu) {
      setCanvasMenu(null)
      return
    }

    pasteCopiedNode(canvasMenu.flowPosition)
  }

  const returnToStart = () => {
    const startNode = nodes.find((node) => node.type === "start")

    if (!startNode || !reactFlow) {
      setCanvasMenu(null)
      return
    }

    reactFlow.setCenter(startNode.position.x + 70, startNode.position.y + 24, {
      zoom: DEFAULT_CANVAS_VIEWPORT.zoom,
      duration: 360,
    })
    setSelectedNodeId(startNode.id)
    setCanvasMenu(null)
  }

  const zoomCanvas = (direction: "in" | "out") => {
    if (!reactFlow) {
      return
    }

    const current = reactFlow.getZoom()
    const nextZoom =
      direction === "in"
        ? Math.min(current + 0.18, 1.4)
        : Math.max(current - 0.18, 0.2)

    reactFlow.zoomTo(nextZoom, { duration: 180 })
    setCanvasMenu(null)
  }

  /**
   * Extracts a block into its own reusable workflow and leaves a Component
   * block referencing it. This used to overwrite the block's data with a stub,
   * destroying whatever was configured on it.
   */
  const createComponentFromNode = async (node: WorkflowNode) => {
    if (node.type === "start") {
      toast("Start cannot be converted into a component.")
      setNodeMenu(null)
      return
    }

    // A component returns to a single point, so a block whose exits fan out
    // cannot survive extraction. Refuse rather than silently drop branches.
    const outgoing = edges.filter((edge) => edge.source === node.id)

    if (outgoing.length > 1) {
      toast.error("That block has multiple exits")
      setNodeMenu(null)
      return
    }

    if (isCreatingComponent) {
      return
    }

    setIsCreatingComponent(true)
    setNodeMenu(null)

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

  const submitRename = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!nodeMenu) {
      return
    }

    const nextName = nodeMenu.renameValue.trim()
    if (!nextName) {
      return
    }

    patchNodeData(nodeMenu.nodeId, { customName: nextName })
    setNodeMenu(null)
  }

  const copyNode = useCallback((node: WorkflowNode) => {
    setCopiedNode({
      ...node,
      data: cloneNodeData(node.data),
      position: { ...node.position },
    })
    setNodeMenu(null)
    setCanvasMenu(null)
  }, [])

  const duplicateNode = (node: WorkflowNode) => {
    if (node.type === "start") {
      toast("Start cannot be duplicated.")
      setNodeMenu(null)
      return
    }

    const id = createId(node.type ?? "node")
    const duplicate: WorkflowNode = {
      ...node,
      id,
      selected: false,
      position: {
        x: node.position.x + 34,
        y: node.position.y + 34,
      },
      data: {
        ...cloneNodeData(node.data),
        customName: `${getNodeDisplayName(node)} copy`,
      },
    }

    setNodes((next) => [...next, duplicate])
    setSelectedNodeId(id)
    setNodeMenu(null)
    setInspectorMenuOpen(false)
  }

  const deleteSelectedNodes = () => {
    const removable = nodes.filter(
      (node) => selectedNodeIds.includes(node.id) && node.type !== "start"
    )

    if (removable.length === 0) {
      return
    }

    const ids = new Set(removable.map((node) => node.id))

    setNodes((next) => next.filter((node) => !ids.has(node.id)))
    setEdges((next) =>
      next.filter((edge) => !ids.has(edge.source) && !ids.has(edge.target))
    )
    clearSelectedNode()
    setBlockStepSelection(null)
  }

  const deleteNode = (node: WorkflowNode) => {
    if (node.type === "start") {
      toast("Start cannot be deleted.")
      setNodeMenu(null)
      return
    }

    setNodes((next) => next.filter((candidate) => candidate.id !== node.id))
    setEdges((next) =>
      next.filter((edge) => edge.source !== node.id && edge.target !== node.id)
    )
    clearSelectedNode()
    setNodeMenu(null)
    setInspectorMenuOpen(false)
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

  const restoreGraph = useCallback(
    (snapshot: GraphSnapshot) => {
      isRestoringHistoryRef.current = true
      setNodes(
        nodesFromDefinition({
          schemaVersion: WORKFLOW_SCHEMA_VERSION,
          name: "",
          nodes: snapshot.nodes,
          edges: snapshot.edges,
        })
      )
      setEdges(
        edgesFromDefinition({
          schemaVersion: WORKFLOW_SCHEMA_VERSION,
          name: "",
          nodes: snapshot.nodes,
          edges: snapshot.edges,
        })
      )
      clearSelectedNode()
      setBlockStepSelection(null)
    },
    [clearSelectedNode]
  )

  // Snapshot once the graph stops changing, so a drag or a burst of typing is
  // a single undo step rather than dozens.
  useEffect(() => {
    if (isRestoringHistoryRef.current) {
      isRestoringHistoryRef.current = false
      lastSettledGraphRef.current = captureGraph()
      return
    }

    const timer = window.setTimeout(() => {
      const current = captureGraph()
      const previous = lastSettledGraphRef.current

      if (!previous) {
        lastSettledGraphRef.current = current
        return
      }

      if (stableSerialize(previous) === stableSerialize(current)) {
        return
      }

      historyRef.current.past.push(previous)

      if (historyRef.current.past.length > 60) {
        historyRef.current.past.shift()
      }

      historyRef.current.future = []
      lastSettledGraphRef.current = current
      setHistoryVersion((version) => version + 1)
    }, 420)

    return () => window.clearTimeout(timer)
  }, [captureGraph])

  const undoGraph = useCallback(() => {
    const previous = historyRef.current.past.pop()

    if (!previous) {
      return
    }

    historyRef.current.future.push(captureGraph())
    restoreGraph(previous)
    setHistoryVersion((version) => version + 1)
  }, [captureGraph, restoreGraph])

  const redoGraph = useCallback(() => {
    const next = historyRef.current.future.pop()

    if (!next) {
      return
    }

    historyRef.current.past.push(captureGraph())
    restoreGraph(next)
    setHistoryVersion((version) => version + 1)
  }, [captureGraph, restoreGraph])

  const canUndo = historyRef.current.past.length > 0
  const canRedo = historyRef.current.future.length > 0
  void historyVersion

  /**
   * Where a keyboard-created step lands: under the pointer when it is over the
   * canvas, otherwise in the middle of the strip the panels leave visible.
   */
  const keyboardDropPosition = (type: NodeType) => {
    if (!reactFlow) {
      return { x: 0, y: 0 }
    }

    const area = visibleCanvasRect()
    const pointer = lastCanvasPointerRef.current ?? {
      x: area.offsetX + (area.left + area.right) / 2,
      y: area.offsetY + (area.top + area.bottom) / 2,
    }

    return findFreePosition(type, reactFlow.screenToFlowPosition(pointer))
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

      if (event.key === "Escape") {
        if (
          !connectMenu &&
          !edgeMenu &&
          !canvasMenu &&
          !nodeMenu &&
          !publishMenuOpen &&
          !validationIssues &&
          !selectedNodeId &&
          selectedNodeIds.length === 0
        ) {
          return
        }

        setConnectMenu(null)
        setEdgeMenu(null)
        setCanvasMenu(null)
        setPublishMenuOpen(false)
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

        if (key === "c" && !event.shiftKey) {
          if (!selectedNode) return
          event.preventDefault()
          copyNode(selectedNode)
          return
        }

        if (key === "v" && !event.shiftKey) {
          if (!copiedNode) return
          event.preventDefault()
          pasteCopiedNode(keyboardDropPosition(copiedNode.type as NodeType))
          return
        }

        if (key === "d" && !event.shiftKey) {
          if (!selectedNode || selectedNode.type === "start") return
          event.preventDefault()
          duplicateNode(selectedNode)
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

      if (quickAdd) {
        event.preventDefault()
        createCanvasNode(quickAdd.type, keyboardDropPosition(quickAdd.type))
        return
      }

      if (event.key.toLowerCase() === "s") {
        event.preventDefault()
        returnToStart()
        return
      }

      if (event.key === "+" || event.key === "=") {
        event.preventDefault()
        zoomCanvas("in")
        return
      }

      if (event.key === "-" || event.key === "_") {
        event.preventDefault()
        zoomCanvas("out")
      }
    }
  })

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) =>
      handleBuilderKeyDownRef.current(event)

    window.addEventListener("keydown", handleKeyDown)

    return () => window.removeEventListener("keydown", handleKeyDown)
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
      setNodes(nodesFromDefinition(nextDefinition))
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
      .catch(() => undefined)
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
      setNodeMenu(null)
      setCanvasMenu(null)
      setEdgeMenu(null)
      setConnectMenu(null)
    } else if (!selectedNodeStillExists) {
      clearSelectedNode()
      setNodeMenu(null)
      setEdgeMenu(null)
      setConnectMenu(null)
    }

    if (isInitialLoad) {
      // Two frames: the first lets ReactFlow mount the nodes, the second lets
      // it measure them, and an unmeasured node has no size to fit around.
      requestAnimationFrame(() => requestAnimationFrame(() => fitCanvas(0)))
    }
  }, [
    applyDefinitionToState,
    clearSelectedNode,
    fitCanvas,
    loadedWorkflow,
    reactFlow,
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

    return validateWorkflow(nodes, edges, componentStatus)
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
    selectedNode && inspectorType && isAgentStepType(inspectorType) && !nodeMenu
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
  const isStartMenu = menuNode?.type === "start"
  const inspectorOpen = Boolean(
    selectedNode &&
    selectedNode.type !== "start" &&
    !nodeMenu &&
    !agentEditorOpen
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

  /** Opens the node menu under the hover toolbar's options button. */
  const openNodeMenuFromToolbar = useCallback(
    (nodeId: string, position: { x: number; y: number }) => {
      setNodeMenu({
        nodeId,
        x: position.x,
        y: position.y,
        colorOpen: true,
        renaming: false,
        renameValue: "",
      })
    },
    []
  )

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
        <Icon name="more" size={22} />
      </button>
      {inspectorMenuOpen && (
        <div className="inspector-actions-menu" aria-label="Block options menu">
          <button type="button" onClick={() => duplicateNode(node)}>
            Duplicate
          </button>
          <button type="button" onClick={() => deleteNode(node)}>
            Delete
          </button>
        </div>
      )}
    </div>
  )

  const shell = (
    <div
      className={shellClasses}
      ref={builderShellRef}
      style={{ "--panel-w": `${panelWidth}px` } as CSSProperties}
    >
      <aside className="step-library" aria-label="Step library">
        {paletteGroups(paletteMode).map((group) => (
          <div className="step-group" key={group.id}>
            {group.modal ? (
              <button
                type="button"
                className="step-group-heading step-group-mode"
                onClick={() =>
                  setPaletteMode((current) =>
                    current === "scripted" ? "agentic" : "scripted"
                  )
                }
                aria-label={`Step mode: ${PALETTE_MODE_LABEL[paletteMode]}. Switch mode.`}
              >
                <span>{PALETTE_MODE_LABEL[paletteMode]}</span>
                <Icon name="chevronDown" size={14} />
              </button>
            ) : (
              <p className="step-group-heading">
                <span>{group.label}</span>
              </p>
            )}
            {group.steps.map((step) => (
              <button
                key={`${group.id}-${step.type}`}
                className="step-option"
                draggable
                onDragStart={(event) => onStepDragStart(event, step)}
                onClick={() => addStepFromLibrary(step.type)}
                title={`${step.description} Click to add, or drag onto the canvas.`}
              >
                <Icon name={step.icon} size={20} />
                <span>{step.label}</span>
              </button>
            ))}
          </div>
        ))}
      </aside>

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
          {collaboratorsPanelOpen && (
            <div
              className="collaborators-panel"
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
            </div>
          )}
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
            {publishMenuOpen && (
              <div className="publish-menu" role="menu">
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
              </div>
            )}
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

      {validationIssues !== null && (
        <section className="validation-panel" aria-label="Publish checks">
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
                {validationIssues.filter((i) => i.level === "warning").length}{" "}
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
                  const node = nodes.find((entry) => entry.id === issue.nodeId)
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
        </section>
      )}

      {selectedNodeIds.length > 1 && (
        <div className="multi-select-bar" role="status">
          <span>{selectedNodeIds.length} blocks selected</span>
          <button type="button" onClick={deleteSelectedNodes}>
            Delete
          </button>
          <button type="button" onClick={clearSelectedNode}>
            Clear
          </button>
        </div>
      )}

      <div className="remote-cursor-layer" aria-hidden>
        {remoteCursors.map((cursor) => (
          <div
            key={cursor.userId}
            className="remote-cursor"
            style={
              {
                "--cursor-color": cursor.color,
                transform: `translate3d(${cursor.x}px, ${cursor.y}px, 0)`,
              } as CSSProperties
            }
          >
            <span className="remote-cursor-pointer" />
            <span className="remote-cursor-label">{cursor.initials}</span>
          </div>
        ))}
      </div>

      <main
        className="canvas-stage"
        aria-label="Workflow canvas"
        onPointerMove={handleCanvasPointerMove}
      >
        <BlockStepSelectionContext.Provider value={blockStepSelectionValue}>
          <NodeRenameContext.Provider value={renameNodeInline}>
            <NodeToolbarContext.Provider value={openNodeMenuFromToolbar}>
              <CodeEditorContext.Provider value={openCodeEditorForNode}>
                <ReactFlow
                  nodes={renderedNodes}
                  edges={edges}
                  nodeTypes={renderedNodeTypes}
                  edgeTypes={renderedEdgeTypes}
                  onDrop={onCanvasDrop}
                  onDragOver={onCanvasDragOver}
                  onNodesChange={onNodesChange}
                  onEdgesChange={onEdgesChange}
                  onConnect={onConnect}
                  onConnectStart={onConnectStart}
                  onConnectEnd={onConnectEnd}
                  onSelectionChange={onSelectionChange}
                  onNodeClick={handleNodeClick}
                  onNodeDragStart={handleNodeDragStart}
                  onNodeDragStop={handleNodeDragStop}
                  onNodeContextMenu={handleNodeContextMenu}
                  onEdgeClick={handleEdgeClick}
                  onPaneClick={handlePaneClick}
                  onPaneContextMenu={handlePaneContextMenu}
                  onInit={setReactFlow}
                  onMove={(_, viewport) => {
                    setCanvasViewport(viewport)
                    setViewportVersion((version) => version + 1)
                  }}
                  connectionLineComponent={DynamicConnectionLine}
                  deleteKeyCode={["Backspace", "Delete"]}
                  selectionKeyCode="Shift"
                  multiSelectionKeyCode={["Meta", "Shift"]}
                  defaultViewport={DEFAULT_CANVAS_VIEWPORT}
                  panOnDrag={!isTrackpadNavigation}
                  panOnScroll={isTrackpadNavigation}
                  zoomOnScroll={!isTrackpadNavigation}
                  zoomOnPinch
                  minZoom={0.2}
                  maxZoom={1.4}
                  fitView
                  fitViewOptions={WORKFLOW_FIT_VIEW_OPTIONS}
                >
                  <EdgeArrowDefs usedColors={edgeColorsInUse} />
                  <Background
                    variant={BackgroundVariant.Dots}
                    gap={CANVAS_DOT_GAP}
                    size={CANVAS_DOT_SIZE}
                    color={CANVAS_DOT_COLOR}
                  />
                </ReactFlow>
              </CodeEditorContext.Provider>
            </NodeToolbarContext.Provider>
          </NodeRenameContext.Provider>
        </BlockStepSelectionContext.Provider>
      </main>

      <nav className="bottom-tools" aria-label="Canvas tools">
        <button
          title="Undo (⌘Z)"
          aria-label="Undo"
          disabled={!canUndo}
          onClick={undoGraph}
        >
          <Icon name="undo" size={19} />
        </button>
        <button
          title="Redo (⇧⌘Z)"
          aria-label="Redo"
          disabled={!canRedo}
          onClick={redoGraph}
        >
          <Icon name="redo" size={19} />
        </button>
        <span className="bottom-tools-divider" aria-hidden />
        <button
          title="Zoom out"
          aria-label="Zoom out"
          onClick={() => reactFlow?.zoomOut({ duration: 160 })}
        >
          <Icon name="zoomOut" size={19} />
        </button>
        <button
          className="zoom-readout"
          title="Reset zoom to 100%"
          aria-label="Reset zoom"
          onClick={() => reactFlow?.zoomTo(1, { duration: 160 })}
        >
          {Math.round(canvasViewport.zoom * 100)}%
        </button>
        <button
          title="Zoom in"
          aria-label="Zoom in"
          onClick={() => reactFlow?.zoomIn({ duration: 160 })}
        >
          <Icon name="zoomIn" size={19} />
        </button>
        <button
          title="Fit canvas"
          aria-label="Fit canvas"
          onClick={() => fitCanvas()}
        >
          <Icon name="fit" size={19} />
        </button>
        <span className="bottom-tools-divider" aria-hidden />
        <button
          className={navigationPanelOpen ? "active" : ""}
          title="Canvas navigation"
          aria-label="Canvas navigation"
          aria-expanded={navigationPanelOpen}
          onClick={() => setNavigationPanelOpen((current) => !current)}
        >
          <Icon name="navigation" size={19} />
        </button>
        <button
          className={heatmapOn ? "active" : ""}
          title={
            workflowId
              ? "Show how many conversations reached each step"
              : "Save this workflow to see its traffic."
          }
          aria-label="Show traffic"
          aria-pressed={heatmapOn}
          disabled={!workflowId}
          onClick={() => setHeatmapOn((current) => !current)}
        >
          <Icon name="heat" size={19} />
        </button>
        <button
          className={drawerMode === "replay" ? "active" : ""}
          title={
            workflowId
              ? "Replay real conversations on this canvas"
              : "Save this workflow to replay conversations."
          }
          aria-label="Real conversations"
          disabled={!workflowId}
          onClick={() =>
            setDrawerMode((current) => (current === "replay" ? null : "replay"))
          }
        >
          <Icon name="replay" size={19} />
        </button>
        <span className="bottom-tools-divider" aria-hidden />
        <button
          className={drawerMode === "settings" ? "active" : ""}
          title="Name and description"
          aria-label="Name and description"
          aria-pressed={drawerMode === "settings"}
          onClick={() =>
            setDrawerMode((current) =>
              current === "settings" ? null : "settings"
            )
          }
        >
          <Icon name="settings" size={19} />
        </button>
        <button
          className={drawerMode === "library" ? "active" : ""}
          title="Switch workflow"
          aria-label="Switch workflow"
          aria-pressed={drawerMode === "library"}
          onClick={() =>
            setDrawerMode((current) =>
              current === "library" ? null : "library"
            )
          }
        >
          <Icon name="library" size={19} />
        </button>
      </nav>

      {navigationPanelOpen && (
        <section
          className="canvas-navigation-panel"
          aria-label="Canvas navigation mode"
        >
          <button
            type="button"
            className={`canvas-navigation-option ${
              canvasNavigationMode === "trackpad" ? "active" : ""
            }`}
            onClick={() => setCanvasNavigationMode("trackpad")}
          >
            <span className="canvas-navigation-radio" aria-hidden />
            <span>
              <strong>Trackpad</strong>
              <em>
                Pan the canvas by sliding two fingers on the trackpad. Zoom by
                pinching.
              </em>
            </span>
          </button>
          <button
            type="button"
            className={`canvas-navigation-option ${
              canvasNavigationMode === "mouse" ? "active" : ""
            }`}
            onClick={() => setCanvasNavigationMode("mouse")}
          >
            <span className="canvas-navigation-radio" aria-hidden />
            <span>
              <strong>Mouse</strong>
              <em>
                Click and drag to pan the canvas. Zoom by scrolling the mouse
                wheel.
              </em>
            </span>
          </button>
        </section>
      )}

      {connectPreviewPath && (
        <svg className="connect-preview-line" aria-hidden>
          <path d={connectPreviewPath} />
        </svg>
      )}

      {connectMenu && (
        <section
          className="node-action-menu connect-action-menu"
          style={{ left: connectMenu.x, top: connectMenu.y }}
          aria-label="Add connected block"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="connect-menu-plus" aria-hidden>
            <Icon name="plus" size={18} />
          </div>
          {connectCategories.map((category) => (
            <button
              key={category.id}
              className={`connect-category-row ${
                connectMenu.activeCategory === category.id ? "active" : ""
              } ${category.id === "actions" ? "actions" : ""}`}
              onMouseEnter={() =>
                setConnectMenu((current) =>
                  current
                    ? { ...current, activeCategory: category.id }
                    : current
                )
              }
              onFocus={() =>
                setConnectMenu((current) =>
                  current
                    ? { ...current, activeCategory: category.id }
                    : current
                )
              }
              onClick={() =>
                setConnectMenu((current) =>
                  current
                    ? { ...current, activeCategory: category.id }
                    : current
                )
              }
            >
              {category.icon ? (
                <Icon name={category.icon} size={23} />
              ) : (
                <span />
              )}
              <span>{category.label}</span>
              <span className="connect-menu-chevron">
                <Icon name="chevronRight" size={17} />
              </span>
            </button>
          ))}

          {activeConnectCategory && (
            <section
              className="connect-submenu"
              aria-label={`${activeConnectCategory.label} blocks`}
            >
              {activeConnectCategory.steps.map((step) => (
                <button
                  key={step.type}
                  className="connect-step-row"
                  onClick={() => connectToNewNode(step.type)}
                >
                  <Icon name={step.icon} size={20} />
                  <span>{step.label}</span>
                </button>
              ))}
            </section>
          )}
        </section>
      )}

      {edgeMenu && menuEdge && (
        <section
          className="node-action-menu edge-action-menu"
          style={{ left: edgeMenu.x, top: edgeMenu.y }}
          aria-label="Connection actions"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="edge-menu-actions">
            <button
              type="button"
              className={`edge-icon-button ${edgeMenu.labeling ? "active" : ""}`}
              title="Label line"
              aria-label="Label line"
              onClick={() =>
                setEdgeMenu((current) =>
                  current
                    ? {
                        ...current,
                        labeling: !current.labeling,
                        colorOpen: false,
                        labelValue: menuEdge.data?.label ?? current.labelValue,
                      }
                    : current
                )
              }
            >
              <Icon name="lineText" size={18} />
            </button>
            <button
              type="button"
              className={`edge-icon-button ${edgeMenu.colorOpen ? "active" : ""}`}
              title="Line color"
              aria-label="Line color"
              onClick={() =>
                setEdgeMenu((current) =>
                  current
                    ? {
                        ...current,
                        colorOpen: !current.colorOpen,
                        labeling: false,
                      }
                    : current
                )
              }
            >
              <Icon name="palette" size={18} />
            </button>
            <button
              type="button"
              className="edge-icon-button danger"
              title="Delete connection"
              aria-label="Delete connection"
              onClick={() => deleteEdge(menuEdge.id)}
            >
              <Icon name="trash" size={18} />
            </button>
          </div>

          {edgeMenu.labeling && (
            <form className="edge-label-form" onSubmit={submitEdgeLabel}>
              <input
                autoFocus
                value={edgeMenu.labelValue}
                onChange={(event) =>
                  setEdgeMenu((current) =>
                    current
                      ? { ...current, labelValue: event.target.value }
                      : current
                  )
                }
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    setEdgeMenu(null)
                  }
                }}
                placeholder="Line label"
                aria-label="Line label"
              />
              <button
                type="submit"
                title="Apply label"
                aria-label="Apply label"
              >
                <Icon name="check" size={16} />
              </button>
            </form>
          )}

          {edgeMenu.colorOpen && (
            <div className="edge-menu-colors" aria-label="Line color options">
              <ColorSlider
                label="Line color"
                value={resolveEdgeColor(menuEdge.data?.color)}
                saturation={EDGE_SLIDER_S}
                lightness={EDGE_SLIDER_L}
                onChange={(hex) =>
                  setEdgeColor(menuEdge.id, hex, { close: false })
                }
              />
              {edgeColorOptions.map((color) => (
                <button
                  key={color.value}
                  className={`color-swatch ${
                    (menuEdge.data?.color ?? DEFAULT_EDGE_COLOR) === color.value
                      ? "selected"
                      : ""
                  }`}
                  style={{ "--swatch": color.hex } as CSSProperties}
                  onClick={() => setEdgeColor(menuEdge.id, color.value)}
                  title={color.label}
                  aria-label={color.label}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {canvasMenu && (
        <section
          className="node-action-menu canvas-action-menu"
          style={{ left: canvasMenu.x, top: canvasMenu.y }}
          aria-label="Canvas actions"
          onClick={(event) => event.stopPropagation()}
        >
          <button
            className="node-menu-row"
            disabled={!copiedNode}
            onClick={pasteNodeAtCanvasMenu}
            title={copiedNode ? "Paste copied block" : "Copy a block first"}
          >
            <span>Paste</span>
            <span className="node-menu-shortcut">⌘V</span>
          </button>

          <div className="node-menu-separator" />

          {CANVAS_QUICK_ADD.map((entry) => (
            <button
              key={entry.type}
              className="node-menu-row"
              onClick={() => createNodeFromCanvasMenu(entry.type)}
            >
              <span>Add {STEP_LABELS[entry.type]}</span>
              <span className="node-menu-shortcut">{entry.key}</span>
            </button>
          ))}

          <div className="node-menu-separator" />

          <button className="node-menu-row" onClick={returnToStart}>
            <span>Return to Start</span>
            <span className="node-menu-shortcut">S</span>
          </button>

          <button className="node-menu-row" onClick={() => zoomCanvas("in")}>
            <span>Zoom In</span>
            <span className="node-menu-shortcut">+</span>
          </button>

          <button className="node-menu-row" onClick={() => zoomCanvas("out")}>
            <span>Zoom Out</span>
            <span className="node-menu-shortcut">−</span>
          </button>
        </section>
      )}

      {nodeMenu && menuNode && (
        <section
          className="node-action-menu"
          style={{ left: nodeMenu.x, top: nodeMenu.y }}
          aria-label={`${getNodeDisplayName(menuNode)} actions`}
          onClick={(event) => event.stopPropagation()}
        >
          <button
            className={`node-menu-row ${nodeMenu.colorOpen ? "active" : ""}`}
            onClick={() =>
              setNodeMenu((current) =>
                current
                  ? { ...current, colorOpen: !current.colorOpen }
                  : current
              )
            }
          >
            <span>Block color</span>
            <span className="node-menu-chevron">
              <Icon name="chevronRight" size={17} />
            </span>
          </button>

          {nodeMenu.colorOpen && (
            <div className="node-menu-colors" aria-label="Block color options">
              <ColorSlider
                label="Block color"
                value={
                  (menuNode.data as NodeVisual).customColor ??
                  colorOptions.find(
                    (option) => option.value === menuNode.data.blockColor
                  )?.hex ??
                  colorOptions[0]!.hex
                }
                saturation={NODE_SLIDER_S}
                lightness={NODE_SLIDER_L}
                onChange={(hex) => setBlockCustomColor(menuNode.id, hex)}
              />
              {colorOptions.map((color) => (
                <button
                  key={color.value}
                  className={`color-swatch ${
                    // A slider colour is in force instead of any preset, so
                    // none of them may keep the ring — otherwise the menu
                    // claims "default" is still chosen while the card is not.
                    !(menuNode.data as NodeVisual).customColor &&
                    (menuNode.data.blockColor === color.value ||
                      (!menuNode.data.blockColor && color.value === "default"))
                      ? "selected"
                      : ""
                  }`}
                  style={{ "--swatch": color.hex } as CSSProperties}
                  onClick={() => setBlockColor(menuNode.id, color.value)}
                  title={color.label}
                  aria-label={color.label}
                />
              ))}
            </div>
          )}

          {!isStartMenu && (
            <>
              <button
                className="node-menu-row"
                disabled={isCreatingComponent}
                onClick={() => void createComponentFromNode(menuNode)}
              >
                <span>Create component</span>
              </button>
              {menuNode.type === "block" && (
                <button
                  className="node-menu-row"
                  onClick={() => splitBlock(menuNode)}
                >
                  <span>Split block</span>
                </button>
              )}

              <div className="node-menu-separator" />
            </>
          )}

          {nodeMenu.renaming ? (
            <form className="node-rename-form" onSubmit={submitRename}>
              <input
                autoFocus
                value={nodeMenu.renameValue}
                onChange={(event) =>
                  setNodeMenu((current) =>
                    current
                      ? { ...current, renameValue: event.target.value }
                      : current
                  )
                }
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    setNodeMenu(null)
                  }
                }}
                aria-label="New block name"
              />
              <button type="submit">Rename</button>
            </form>
          ) : (
            <button
              className="node-menu-row"
              onClick={() =>
                setNodeMenu((current) =>
                  current
                    ? {
                        ...current,
                        renaming: true,
                        renameValue: getNodeDisplayName(menuNode),
                      }
                    : current
                )
              }
            >
              <span>Rename</span>
            </button>
          )}

          {!isStartMenu && (
            <>
              <button
                className="node-menu-row"
                onClick={() => copyNode(menuNode)}
              >
                <span>Copy</span>
                <span className="node-menu-shortcut">⌘C</span>
              </button>

              <button
                className="node-menu-row"
                onClick={() => duplicateNode(menuNode)}
              >
                <span>Duplicate</span>
                <span className="node-menu-shortcut">⌘D</span>
              </button>

              <div className="node-menu-separator" />

              <button
                className="node-menu-row danger"
                onClick={() => deleteNode(menuNode)}
              >
                <span>Delete</span>
                <span className="node-menu-shortcut">Del</span>
              </button>
            </>
          )}
        </section>
      )}

      {selectedNode &&
        selectedNode.type !== "start" &&
        !nodeMenu &&
        !agentEditorOpen && (
          <aside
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
              <section className="block-step-list" aria-label="Block steps">
                <div className="block-step-list-header">
                  <strong>Steps</strong>
                  <span>{selectedBlockSteps.length} in this block</span>
                </div>
                {selectedBlockSteps.map((step, index) => (
                  <div
                    key={step.id}
                    className={`block-step-list-row ${
                      step.id === selectedStep?.id ? "active" : ""
                    }`}
                  >
                    <button
                      type="button"
                      className="block-step-list-name"
                      onClick={() =>
                        setBlockStepSelection({
                          nodeId: selectedNode.id,
                          stepId: step.id,
                        })
                      }
                    >
                      {step.data.customName?.trim() || stepLabel(step.type)}
                    </button>
                    <button
                      type="button"
                      className="block-step-list-action"
                      title="Move up"
                      aria-label="Move step up"
                      disabled={index === 0}
                      onClick={() =>
                        moveStepInBlock(selectedNode.id, step.id, -1)
                      }
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="block-step-list-action"
                      title="Move down"
                      aria-label="Move step down"
                      disabled={index === selectedBlockSteps.length - 1}
                      onClick={() =>
                        moveStepInBlock(selectedNode.id, step.id, 1)
                      }
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="block-step-list-action"
                      title="Move out of block"
                      aria-label="Move step out of block"
                      onClick={() =>
                        extractStepFromBlock(selectedNode.id, step.id)
                      }
                    >
                      ⇥
                    </button>
                  </div>
                ))}
              </section>
            )}
            {inspectorType === "message" ? (
              (() => {
                const data = inspectorData as MessageNodeData

                return (
                  <section className="message-editor-panel">
                    <div className="message-editor-header">
                      <h2>Message</h2>
                      {renderInspectorActions(selectedNode)}
                    </div>
                    {data.mode === "prompt" ? (
                      <InspectorSection>
                        <div className="inspector-callout">
                          <p>
                            This message was set to be written by AI. Message
                            steps only send the words you write, so right now it
                            sends nothing. A Prompt step writes the reply with
                            AI from your instructions.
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
                      Sent in the chat as a picture. Upload a PNG, JPG or GIF up
                      to 5 MB, or link to one that is already online.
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
                              buttons.filter((entry) => entry.id !== button.id)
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
                                      ? { ...entry, label: event.target.value }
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
                                  updateInspectorData({ ...data, prompt: html })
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
                                  updateInspectorData({ ...data, prompt: html })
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
                                  updateInspectorData({ ...data, query: next })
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
                                  next[index] = { ...entry, value: nextValue }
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
                                { id: createId("prop"), key: "", value: "" },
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
                                        (candidate) => candidate.id !== path.id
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
                                updateInspectorData({ ...data, elsePath: next })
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
                                No tools yet. Set one up once in Assistant tools
                                and every workflow can run it.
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
                                updateInspectorData({ ...data, message: next })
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
                              <InspectorNote>Loading workflows…</InspectorNote>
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
                                  Publishing it here keeps your live workflow as
                                  it is.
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
                                    arguments: (nextTool?.parameters ?? []).map(
                                      (parameter) => ({
                                        id: createId("arg"),
                                        name: parameter.name,
                                        value: "",
                                      })
                                    ),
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
                                No tools yet. Create one under Assistant tools,
                                then pick it here.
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
                                        parameter?.description || "{{variable}}"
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
                              Runs on our servers with a 2-second limit. Return{" "}
                              <code>{"{ next, outputs }"}</code>{" "}
to pick a path
                              and set variables. An unknown path falls back to
                              the first one; an error takes a path named
                              &quot;error&quot; if there is one.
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
                                  cards.filter((entry) => entry.id !== card.id)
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
                                    patchCard(card.id, { description: html })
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
                                          buttons: card.buttons.map((entry) =>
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
                              Live conversations send this to your webhook as a
                              &quot;workflow.action&quot; event. Test runs only
                              record it, so nothing fires from the builder.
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
                                value={(data.outputVariables ?? []).join(", ")}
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
                                    updateInspectorData({ ...data, url: next })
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
                              JSON responses are flattened, so a later step can
                              read {"{{"}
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
          </aside>
        )}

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

      {drawerMode && drawerMode !== "run" && drawerMode !== "replay" && (
        <aside className="side-drawer">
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
                <p className="inspector-section-empty">Loading workflows…</p>
              ) : library.length === 0 ? (
                <p className="inspector-section-empty">
                  Nothing saved yet. This workflow is saved as soon as you add
                  its first step.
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
                    onChange={(event) => setWorkflowName(event.target.value)}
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
        </aside>
      )}
    </div>
  )

  return shell
}
