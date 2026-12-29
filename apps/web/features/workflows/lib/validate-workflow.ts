import type { Edge, Node } from 'reactflow';

import {
  isAgentStepType,
  isTerminalStepType,
  normalizeConditionPaths,
  normalizeSetEntries,
  stepPorts,
  type AgentNodeData,
  type ApiNodeData,
  type BlockNodeData,
  type BlockStep,
  type ButtonsNodeData,
  type CarouselNodeData,
  type ChoiceNodeData,
  type ComponentNodeData,
  type ConditionNodeData,
  type FunctionNodeData,
  type MessageNodeData,
  type NodeData,
  type NodeType,
  type IntegrationNodeData,
  type ListenNodeData,
  type McpNodeData,
  type OrderNodeData,
  type ProductsNodeData,
  type SetVariableNodeData,
  type SplitNodeData,
  type ToolNodeData,
  type WaitNodeData,
} from './types';
import { isAvailable } from '@workspace/backend/lib/shop';
import { isWaitUsable, WAIT_OVER_PORT } from '@workspace/backend/lib/workflowWait';
import { stepLabel } from '../nodes/nodeIcon';
import type { ShopProduct } from './shop-context';

export type ValidationLevel = 'error' | 'warning';

export type ValidationIssue = {
  id: string;
  level: ValidationLevel;
  nodeId?: string;
  title: string;
  detail: string;
};

/** Steps that legitimately end a path, so a missing exit is fine. */
const ENDS_A_PATH = new Set<NodeType>(['end', 'callForward']);

const asSteps = (node: Node<NodeData>): BlockStep[] =>
  node.type === 'block'
    ? ((node.data as BlockNodeData).steps ?? [])
    : [
        {
          id: node.id,
          type: node.type as NodeType,
          data: node.data,
        },
      ];

/** A few words of the step's own content, so two Messages are tellable apart. */
const stepHint = (step: BlockStep): string => {
  const data = step.data as Record<string, unknown>;
  const pick = (value: unknown) =>
    typeof value === 'string' ? value.replace(/<[^>]*>/g, ' ').trim() : '';

  // A picture is named by its title or file, never by its storage address,
  // which is a long machine URL that tells the author nothing.
  const url = pick(data.url);
  const readableUrl = url && !/^https?:\/\/[^/]*convex\.(cloud|site)\//.test(url) ? url : '';

  const hint =
    pick(data.text) ||
    pick(data.title) ||
    pick(data.prompt) ||
    pick(data.variableKey) ||
    pick(data.key) ||
    pick(data.fileName) ||
    readableUrl ||
    pick(data.toolName) ||
    pick(data.instructions) ||
    pick(data.query);

  if (!hint) return '';

  const short = hint.replace(/\s+/g, ' ');

  return short.length > 32 ? `${short.slice(0, 31)}…` : short;
};

const stepName = (step: BlockStep) => {
  const custom = (step.data.customName as string | undefined)?.trim();

  if (custom) return custom;

  const label = stepLabel(step.type);
  const hint = stepHint(step);

  return hint ? `${label}: ${hint}` : label;
};

/**
 * What to call a block in an issue.
 *
 * A block's own `type` is the literal string "block", so every issue used to
 * read `"block" has no next step` — three of them on a three-branch flow, all
 * identical and none of them pointing anywhere. Naming it after the steps it
 * holds is what makes the list actionable.
 */
const nodeName = (node: Node<NodeData>) => {
  const custom = (node.data.customName as string | undefined)?.trim();

  if (custom) return custom;

  if (node.type !== 'block') {
    return stepLabel(node.type);
  }

  const steps = (node.data as BlockNodeData).steps ?? [];

  if (steps.length === 0) return 'Empty block';

  const first = stepName(steps[0]!);

  return steps.length > 1 ? `${first} +${steps.length - 1}` : first;
};

/**
 * Checks a workflow against the rules the runtime actually enforces, so
 * problems surface in the builder instead of mid-conversation.
 */
export const validateWorkflow = (
  nodes: Node<NodeData>[],
  edges: Edge[],
  componentStatus: Map<string, { name: string; isPublished: boolean }> = new Map(),
  /** Undefined while it is not known, and then nothing is said about it. */
  shop?: { products?: ShopProduct[]; takesOrders?: boolean }
): ValidationIssue[] => {
  const issues: ValidationIssue[] = [];
  // The id is a React key, so it has to stay unique even when one node raises
  // the same complaint twice (two unnamed exits, say).
  const push = (issue: Omit<ValidationIssue, 'id'>) =>
    issues.push({
      ...issue,
      id: `${issue.nodeId ?? 'flow'}:${issues.length}:${issue.title}`,
    });

  const startNodes = nodes.filter((node) => node.type === 'start');

  if (startNodes.length === 0) {
    push({
      level: 'error',
      title: 'No Start block',
      detail: 'A published workflow needs a Start block to begin from.',
    });
  }

  const outgoing = new Map<string, Edge[]>();
  for (const edge of edges) {
    outgoing.set(edge.source, [...(outgoing.get(edge.source) ?? []), edge]);
  }

  // --- reachability from Start ---
  const reachable = new Set<string>();
  const queue = startNodes.map((node) => node.id);
  while (queue.length > 0) {
    const id = queue.shift()!;
    if (reachable.has(id)) continue;
    reachable.add(id);
    for (const edge of outgoing.get(id) ?? []) {
      if (edge.target) queue.push(edge.target);
    }
  }

  for (const node of nodes) {
    const label = nodeName(node);

    if (startNodes.length > 0 && !reachable.has(node.id)) {
      push({
        level: 'warning',
        nodeId: node.id,
        title: `"${label}" is unreachable`,
        detail: 'Nothing connects to this block, so it will never run.',
      });
    }

    const steps = asSteps(node);
    const lastStep = steps[steps.length - 1];

    steps.forEach((step, index) => {
      const stepTitle = stepName(step);
      const isLast = index === steps.length - 1;

      // An agent with exits branches, so anything after it in a block is
      // unreachable in exactly the same way a Condition would make it.
      if (
        !isLast &&
        isAgentStepType(step.type) &&
        ((step.data as AgentNodeData).exitConditions ?? []).length > 0
      ) {
        push({
          level: 'error',
          nodeId: node.id,
          title: `"${stepTitle}" branches mid-block`,
          detail:
            'An agent with exit conditions has to be the last step in its block.',
        });
      }

      // A branching step in the middle of a block makes later steps dead code.
      if (!isLast && isTerminalStepType(step.type)) {
        push({
          level: 'error',
          nodeId: node.id,
          title: `"${stepTitle}" branches mid-block`,
          detail: 'A branching step has to be the last step in its block.',
        });
      }

      // --- per-step configuration ---
      switch (step.type) {
        case 'message': {
          if (!(step.data as MessageNodeData).text?.trim()) {
            push({
              level: 'warning',
              nodeId: node.id,
              title: `"${stepTitle}" has no text`,
              detail: 'This step will send an empty message.',
            });
          }
          break;
        }
        case 'api': {
          if (!(step.data as ApiNodeData).url?.trim()) {
            push({
              level: 'error',
              nodeId: node.id,
              title: `"${stepTitle}" has no URL`,
              detail: 'An API step without a URL fails at runtime.',
            });
          }
          break;
        }
        case 'tool': {
          if (!(step.data as ToolNodeData).toolName?.trim()) {
            push({
              level: 'error',
              nodeId: node.id,
              title: `"${stepTitle}" has no tool selected`,
              detail: 'Pick an assistant tool for this step.',
            });
          }
          break;
        }
        case 'function': {
          if (((step.data as FunctionNodeData).paths ?? []).length === 0) {
            push({
              level: 'error',
              nodeId: node.id,
              title: `"${stepTitle}" has no paths`,
              detail: 'A Function needs at least one named exit path.',
            });
          }
          break;
        }
        case 'component': {
          const data = step.data as ComponentNodeData;

          if (!data.workflowId) {
            push({
              level: 'error',
              nodeId: node.id,
              title: `"${stepTitle}" has no workflow selected`,
              detail: 'Pick the workflow this component should run.',
            });
            break;
          }

          const target = componentStatus.get(data.workflowId);

          if (target && !target.isPublished) {
            push({
              level: 'error',
              nodeId: node.id,
              title: `"${target.name}" is not published`,
              detail:
                'A component runs its published snapshot. Publish it as a component first.',
            });
          }
          break;
        }
        case 'playbook':
        case 'agent':
        case 'crew':
        case 'operator': {
          const data = step.data as AgentNodeData;

          if (!data.instructions?.trim()) {
            push({
              level: 'warning',
              nodeId: node.id,
              title: `"${stepTitle}" has no instructions`,
              detail: 'The agent will improvise with no brief of its own.',
            });
          }

          for (const exit of data.exitConditions ?? []) {
            const exitName = exit.name.trim() || 'Untitled exit';

            if (!exit.name.trim()) {
              push({
                level: 'warning',
                nodeId: node.id,
                title: `"${stepTitle}" has an unnamed exit`,
                detail: 'Name every exit so its path is readable on the canvas.',
              });
            }

            if (!exit.description.trim()) {
              push({
                level: 'warning',
                nodeId: node.id,
                title: `"${exitName}" describes no condition`,
                detail:
                  'Without an "exit when" description the agent has nothing to match, so this path is never taken.',
              });
            }

            for (const variable of exit.requiredVariables) {
              if (!variable.name.trim()) {
                push({
                  level: 'warning',
                  nodeId: node.id,
                  title: `"${exitName}" has an unnamed required variable`,
                  detail: 'Give it a name or remove the row.',
                });
              }
            }
          }
          break;
        }
        case 'condition': {
          const data = step.data as ConditionNodeData;
          const paths = normalizeConditionPaths(data);
          /* A path with no clauses never matches, so a Condition made only of
             empty paths routes nowhere unless an else path catches it. */
          const usable = paths.filter((path) =>
            path.clauses.some((clause) => clause.key.trim())
          );

          if (usable.length === 0) {
            push({
              level: 'warning',
              nodeId: node.id,
              title: `"${stepTitle}" checks no variable`,
              detail: data.elsePath
                ? 'Every run will fall through to the else path.'
                : 'With no filled-in path this step has no way out.',
            });
          }
          break;
        }
        case 'setVariable': {
          const data = step.data as SetVariableNodeData;
          const entries = [
            ...normalizeSetEntries(data),
            ...(data.properties ?? []),
          ];

          if (!entries.some((entry) => entry.key.trim())) {
            push({
              level: 'warning',
              nodeId: node.id,
              title: `"${stepTitle}" sets no variable name`,
              detail: 'Give this step a variable to write into.',
            });
          }
          break;
        }
        case 'listen': {
          if (!(step.data as ListenNodeData).variableKey?.trim()) {
            push({
              level: 'warning',
              nodeId: node.id,
              title: `"${stepTitle}" saves the reply nowhere`,
              detail: 'Name a variable so later steps can read the answer.',
            });
          }
          break;
        }
        case 'integration':
        case 'mcp': {
          const data = step.data as IntegrationNodeData | McpNodeData;
          if (!data.toolName?.trim()) {
            push({
              level: 'warning',
              nodeId: node.id,
              title: `"${stepTitle}" runs no tool`,
              detail: 'Pick the tool this step should call.',
            });
          }
          break;
        }
        case 'buttons':
        case 'choice':
        case 'carousel': {
          const count =
            step.type === 'buttons'
              ? ((step.data as ButtonsNodeData).buttons ?? []).length
              : step.type === 'choice'
                ? ((step.data as ChoiceNodeData).choices ?? []).length
                : ((step.data as CarouselNodeData).cards ?? []).length;

          if (count === 0) {
            push({
              level: 'warning',
              nodeId: node.id,
              title: `"${stepTitle}" has no options`,
              detail: 'With nothing to choose, this step just passes through.',
            });
          }
          break;
        }
        case 'products': {
          const data = step.data as ProductsNodeData;
          const sellable = shop?.products?.filter(
            (product) => product.isActive && isAvailable(product)
          );

          if (sellable?.length === 0) {
            push({
              level: 'warning',
              nodeId: node.id,
              title: `"${stepTitle}" has nothing to show`,
              detail: 'Add a product that is in stock on the Products page.',
            });
            break;
          }

          if (data.source === 'chosen') {
            const chosen = data.productIds ?? [];

            if (chosen.length === 0) {
              push({
                level: 'error',
                nodeId: node.id,
                title: `"${stepTitle}" has no products chosen`,
                detail: 'Choose at least one product to show.',
              });
            } else if (
              sellable &&
              !sellable.some((product) => chosen.includes(product._id))
            ) {
              push({
                level: 'warning',
                nodeId: node.id,
                title: `"${stepTitle}" shows only sold out products`,
                detail: 'Customers will go down the “Nothing found” path.',
              });
            }
          }
          break;
        }
        case 'order': {
          const data = step.data as OrderNodeData;

          if (shop?.takesOrders === false) {
            push({
              level: 'warning',
              nodeId: node.id,
              title: 'Orders in chat are switched off',
              detail:
                'Switch them on in the settings of the Products page, or nobody can order here.',
            });
          }

          if (
            data.productId &&
            shop?.products &&
            !shop.products.some(
              (product) => product._id === data.productId && product.isActive
            )
          ) {
            push({
              level: 'warning',
              nodeId: node.id,
              title: `"${stepTitle}" sells a product that is gone`,
              detail: 'Choose another product for this step.',
            });
          }
          break;
        }
        case 'wait': {
          if (!isWaitUsable(step.data as WaitNodeData)) {
            push({
              level: 'error',
              nodeId: node.id,
              title: `"${stepTitle}" has no usable time`,
              detail: 'Choose from 1 minute up to 7 days.',
            });
          }
          break;
        }
        case 'split': {
          const paths = (step.data as SplitNodeData).paths ?? [];
          const total = paths.reduce((sum, path) => sum + path.percent, 0);

          if (paths.length < 2 || total !== 100) {
            push({
              level: 'error',
              nodeId: node.id,
              title: `"${stepTitle}" does not add up to 100%`,
              detail: 'Give it at least two paths that make 100% together.',
            });
          }
          break;
        }
        default:
          break;
      }
    });

    // --- exits ---
    const nodeEdges = outgoing.get(node.id) ?? [];
    const ports = lastStep ? stepPorts(lastStep) : [];

    if (ports.length > 0) {
      for (const port of ports) {
        if (!nodeEdges.some((edge) => edge.sourceHandle === port.id)) {
          // Customers sent here would be left without a word.
          const isLost = lastStep!.type === 'split' || port.id === WAIT_OVER_PORT;

          push({
            level: isLost ? 'error' : 'warning',
            nodeId: node.id,
            title: `"${label}" → ${port.label} goes nowhere`,
            detail: 'That path ends the conversation without an End block.',
          });
        }
      }
    } else if (
      lastStep &&
      !ENDS_A_PATH.has(lastStep.type) &&
      node.type !== 'start' &&
      nodeEdges.length === 0
    ) {
      push({
        level: 'warning',
        nodeId: node.id,
        title: `"${label}" has no next step`,
        detail: 'The conversation stops here without an End block.',
      });
    }
  }

  for (const start of startNodes) {
    if ((outgoing.get(start.id) ?? []).length === 0) {
      push({
        level: 'error',
        nodeId: start.id,
        title: 'Start connects to nothing',
        detail: 'Wire Start to the first step of your flow.',
      });
    }
  }

  // Errors first, then warnings, in canvas order.
  return issues.sort((a, b) =>
    a.level === b.level ? 0 : a.level === 'error' ? -1 : 1
  );
};
