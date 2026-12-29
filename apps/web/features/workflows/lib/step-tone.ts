import type { NodeType } from "./types"

/**
 * Who a step belongs to, which is what its colour says.
 *
 * The dashboard gives three colours one meaning each: ultramarine is Osonflow
 * speaking, pink is the customer, yellow is a person on the team. The canvas
 * keeps to it, so a flow can be read as a conversation from a distance. Steps
 * nobody says out loud stay neutral: ink for decisions, white for outside
 * tools.
 */
export type StepTone = "osonflow" | "customer" | "team" | "logic" | "tool"

const STEP_TONES: Partial<Record<NodeType, StepTone>> = {
  message: "osonflow",
  prompt: "osonflow",
  image: "osonflow",
  card: "osonflow",
  carousel: "osonflow",
  products: "osonflow",
  playbook: "osonflow",
  agent: "osonflow",
  crew: "osonflow",
  operator: "osonflow",
  kbSearch: "osonflow",
  buttons: "customer",
  choice: "customer",
  capture: "customer",
  listen: "customer",
  order: "customer",
  callForward: "team",
  condition: "logic",
  setVariable: "logic",
  component: "logic",
  end: "logic",
  wait: "logic",
  split: "logic",
  block: "logic",
  javascript: "logic",
  api: "tool",
  function: "tool",
  integration: "tool",
  mcp: "tool",
  tool: "tool",
  customAction: "tool",
}

export const stepTone = (type: string | null | undefined): StepTone =>
  STEP_TONES[type as NodeType] ?? "logic"
