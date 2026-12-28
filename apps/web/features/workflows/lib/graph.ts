import type { CSSProperties } from "react"
import type { Edge, Node } from "reactflow"

import type {
  BlockColor,
  BlockNodeData,
  BlockStep,
  NodeData,
  NodeType,
  WorkflowEdgeData,
} from "./types"

export type WorkflowNode = Node<NodeData>
export type WorkflowEdge = Edge<WorkflowEdgeData>

export const createId = (prefix: string) =>
  `${prefix}_${Math.random().toString(36).slice(2, 10)}`

/* --- wire colours ----------------------------------------------------- */

export const DEFAULT_EDGE_COLOR = "#a19bb6"
/* Matches --edge-active. A marker cannot read a CSS token, so it repeats. */
export const EDGE_ACTIVE_COLOR = "#3a04ff"
/* Defaults retired by earlier palette changes. A saved edge carrying one of
   these was never a deliberate choice, so it is treated as unset and picks up
   whatever the current neutral is. */
const LEGACY_EDGE_COLORS = ["#395064", "#b0b6c0", "#8b9495"]

/** A saved colour, unless it is a retired default, in which case the current one. */
export const resolveEdgeColor = (color?: string) =>
  color && !LEGACY_EDGE_COLORS.includes(color) ? color : DEFAULT_EDGE_COLOR

export const edgeColorOptions: Array<{
  value: string
  label: string
  hex: string
}> = [
  { value: DEFAULT_EDGE_COLOR, label: "Default", hex: DEFAULT_EDGE_COLOR },
  { value: "#397dff", label: "Blue", hex: "#397dff" },
  { value: "#039855", label: "Green", hex: "#039855" },
  { value: "#dc6803", label: "Orange", hex: "#dc6803" },
  { value: "#7a5af8", label: "Purple", hex: "#7a5af8" },
  { value: "#d92d20", label: "Rose", hex: "#d92d20" },
]

export const EDGE_STROKE_WIDTH = 1.75

export const buildEdgeStyle = (color = DEFAULT_EDGE_COLOR): CSSProperties => ({
  stroke: color,
  strokeWidth: EDGE_STROKE_WIDTH,
})

export const createWorkflowEdge = (
  edge: {
    id?: string
    source: string
    target: string
    sourceHandle?: string | null
    targetHandle?: string | null
  },
  data?: Partial<WorkflowEdgeData>
): WorkflowEdge => {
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

/* --- blocks ------------------------------------------------------------ */

/**
 * Wrap a step in a Block. Blocks are the canvas's default presentation, so a
 * single dropped step reads the same as a stack of them and can be added to
 * later without the node changing shape under the cursor.
 */
export const wrapStepInBlock = (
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

/** The steps a card holds, whether or not it is a block yet. */
export const stepsOf = (node: WorkflowNode): BlockStep[] =>
  node.type === "block"
    ? ((node.data as BlockNodeData).steps ?? [])
    : [
        {
          id: `${node.id}_step`,
          type: node.type as NodeType,
          data: node.data,
        },
      ]

export const withSteps = (
  node: WorkflowNode,
  steps: BlockStep[]
): WorkflowNode =>
  ({
    ...node,
    type: "block",
    data: {
      ...(node.type === "block" ? node.data : {}),
      label: "Block",
      customName: node.data.customName,
      blockColor: node.data.blockColor,
      steps,
    } as NodeData,
  }) as WorkflowNode
