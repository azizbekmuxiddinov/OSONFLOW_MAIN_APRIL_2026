import { useState } from 'react';
import StepTile from '../components/canvas/step-tile';
import { arrivalOf } from '../lib/canvas-signals';
import { useStepDrag } from '../lib/step-drag-context';
import { stepTone } from '../lib/step-tone';
import type {
  ApiNodeData,
  BlockStep,
  ButtonsNodeData,
  CaptureNodeData,
  CardNodeData,
  CarouselNodeData,
  ChoiceNodeData,
  ComponentNodeData,
  ConditionNodeData,
  CustomActionNodeData,
  EndNodeData,
  GenericNodeData,
  ImageNodeData,
  JavascriptNodeData,
  MessageNodeData,
  IntegrationNodeData,
  ListenNodeData,
  McpNodeData,
  NodeType,
  SetVariableNodeData,
  SplitNodeData,
  ToolNodeData,
} from '../lib/types';
import type { SplitPathCount } from '../lib/shop-context';
import { useWorkflowShop } from '../lib/shop-context';
import {
  CUSTOMER_EXIT_PORTS,
  ELSE_PORT,
  FAILURE_PORT,
  NO_MATCH_PORT,
  NO_REPLY_PORT,
  normalizeConditionPaths,
  normalizeSetEntries,
  QUIET_EXIT_PORTS,
  stepPorts,
} from '../lib/types';
import Icon from './StepIcon';
import NodeText from './NodeText';
import ShopStepPreview, { isShopPreview } from './ShopStepPreview';
import { stepLabel } from './nodeIcon';
import SourceHandle from './SourceHandle';

const plainText = (html: string) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

/** One-line gist of a step, so a stacked block stays readable. */
const stepSummary = (step: BlockStep): string => {
  const data = step.data;

  switch (step.type) {
    case 'message':
      return plainText((data as MessageNodeData).text || '') || 'Empty message';
    case 'prompt':
    case 'playbook':
    case 'agent':
    case 'crew':
    case 'operator':
      return (data as GenericNodeData).instructions?.trim() || 'No instructions';
    case 'image': {
      const image = data as ImageNodeData;
      return image.fileName || image.url || 'No image';
    }
    case 'card':
      return (data as CardNodeData).title?.trim() || 'Untitled card';
    case 'carousel': {
      const cards = (data as CarouselNodeData).cards ?? [];
      return `${cards.length} card${cards.length === 1 ? '' : 's'}`;
    }
    case 'buttons':
      return ((data as ButtonsNodeData).buttons ?? []).map((b) => b.label).join(' · ') || 'No buttons';
    case 'choice':
      return ((data as ChoiceNodeData).choices ?? []).map((c) => c.label).join(' · ') || 'No choices';
    case 'capture':
      return `→ ${(data as CaptureNodeData).variableKey || 'lastInput'}`;
    case 'listen':
      return `Listen and save reply to: ${(data as ListenNodeData).variableKey || 'last_utterance'}`;
    case 'integration': {
      const integration = data as IntegrationNodeData;
      return integration.toolName || 'No integration tool selected';
    }
    case 'mcp':
      return (data as McpNodeData).toolName || 'No MCP tool selected';
    case 'condition': {
      const condition = data as ConditionNodeData;
      const paths = normalizeConditionPaths(condition);
      const named = paths
        .map((path, index) => {
          if (path.name.trim()) return path.name.trim();
          const [clause] = path.clauses;
          return clause
            ? `${clause.key || 'variable'} ${clause.operator} ${clause.value}`.trim()
            : `Path ${index + 1}`;
        })
        .join(' · ');
      return named || 'No paths';
    }
    case 'setVariable': {
      const set = data as SetVariableNodeData;
      const entries = [...normalizeSetEntries(set), ...(set.properties ?? [])];
      return (
        entries
          .map((entry) => `${entry.key || 'variable'} = ${entry.value || 'value'}`)
          .join(' · ') || 'Nothing set'
      );
    }
    case 'api': {
      const api = data as ApiNodeData;
      return `${api.method ?? 'GET'} ${api.url || 'no URL'}`;
    }
    case 'javascript':
      return (data as JavascriptNodeData).code?.trim().split('\n')[0] || 'Empty snippet';
    case 'tool':
      return (data as ToolNodeData).toolName || 'No tool selected';
    case 'component':
      return (data as ComponentNodeData).workflowName || 'No workflow selected';
    case 'customAction':
      return (data as CustomActionNodeData).actionName || 'custom_action';
    case 'end': {
      const end = data as EndNodeData;
      const goodbye = typeof end.message === 'string' ? end.message : end.description;
      return plainText(goodbye || '') || 'Ends the conversation';
    }
    case 'callForward':
      return plainText((data as GenericNodeData).description || '') || 'Hands over to your team';
    default:
      return (data as GenericNodeData).description?.trim() || '';
  }
};

/** Steps whose exits already say everything their summary would. */
const EXITS_ARE_THE_SUMMARY = new Set<NodeType>(['buttons', 'choice', 'condition', 'split']);

/** Steps whose exits are the customer's own words. */
const CUSTOMER_EXITS = new Set<NodeType>(['buttons', 'choice', 'card', 'carousel']);

/** Nothing runs after these, so they offer no exit to draw a wire from. */
const ENDS_CONVERSATION = new Set<NodeType>(['end', 'callForward']);

const FALLBACK_PORTS = new Set([NO_MATCH_PORT, NO_REPLY_PORT, ELSE_PORT]);

/** What an exit means, which is what its row is tinted by. */
const portKind = (type: NodeType, portId: string) => {
  if (portId === FAILURE_PORT) return 'error';
  if (portId === 'success') return 'ok';
  if (FALLBACK_PORTS.has(portId) || QUIET_EXIT_PORTS.has(portId)) return 'fallback';
  if (CUSTOMER_EXIT_PORTS.has(portId)) return 'customer';
  return CUSTOMER_EXITS.has(type) ? 'customer' : 'path';
};

/** How many customers a path gets, then how many it got and what they did. */
const SplitShare = ({
  percent,
  count,
  goal,
}: {
  percent: number;
  count?: SplitPathCount;
  goal: 'ordered' | 'finished';
}) => (
  <em className="split-share">
    {!count
      ? `${percent}%`
      : goal === 'ordered'
        ? `${count.taken} came, ${count.ordered} ordered`
        : `${count.taken} came, ${count.finished} reached the end`}
  </em>
);

const StepRow = ({
  step,
  isLast,
  isSelected = false,
  isLifted = false,
  isStatic = false,
  dragFrom,
  onSelect,
}: {
  step: BlockStep;
  isLast: boolean;
  isSelected?: boolean;
  /** Its card is in somebody's hand; the row marks the place it left. */
  isLifted?: boolean;
  /** Drawn outside the canvas, as the card in your hand: no live ports. */
  isStatic?: boolean;
  /** The block this step can be pulled out of. Omitted when it cannot be. */
  dragFrom?: string;
  onSelect?: () => void;
}) => {
  const startDrag = useStepDrag();
  const { splits, splitGoal } = useWorkflowShop();
  const [arrival, setArrival] = useState(() => arrivalOf(step.id));
  // Only the last step can branch, so only it contributes ports.
  const ports = isLast ? stepPorts(step) : [];
  const title = step.data.customName?.trim() || stepLabel(step.type);
  const summary =
    ports.length > 0 && EXITS_ARE_THE_SUMMARY.has(step.type)
      ? ''
      : stepSummary(step);

  return (
    <div
      className={[
        'block-step',
        isSelected ? 'selected' : '',
        isLifted ? 'is-lifted' : '',
        arrival ? 'is-arriving' : '',
      ].join(' ')}
      data-tone={stepTone(step.type)}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setArrival(undefined);
      }}
    >
      <button type="button" className="block-step-main" onClick={onSelect}>
        <StepTile type={step.type} />
        <span className="block-step-copy">
          <span className="block-step-title">{title}</span>
          {isShopPreview(step) ? (
            <ShopStepPreview step={step} />
          ) : summary ? (
            <span className="block-step-summary">
              <NodeText text={summary} />
            </span>
          ) : null}
        </span>
      </button>
      {dragFrom && startDrag ? (
        <button
          type="button"
          className="block-step-grip nodrag nopan"
          aria-label="Drag to move this step"
          tabIndex={-1}
          onPointerDown={(event) => {
            event.stopPropagation();
            const row = event.currentTarget
              .closest('.block-step')
              ?.getBoundingClientRect();
            const scale = row ? row.width / 264 : 1;

            startDrag(event, () => ({ step, from: { nodeId: dragFrom } }), {
              grab: {
                x: row ? (event.clientX - row.left) / scale + 4 : 26,
                y: row ? (event.clientY - row.top) / scale + 4 : 28,
              },
              home: row,
            });
          }}
        >
          <Icon name="grip" size={14} />
        </button>
      ) : null}
      {ports.length > 0 ? (
        <div className="block-step-ports">
          {ports.map((port) => (
            <div
              key={port.id}
              className="block-step-port"
              data-kind={portKind(step.type, port.id)}
            >
              <span>
                <NodeText text={port.label} />
              </span>
              {step.type === 'split' ? (
                <SplitShare
                  percent={
                    (step.data as SplitNodeData).paths.find(
                      (path) => path.id === port.id
                    )?.percent ?? 0
                  }
                  count={splits
                    .get(step.id)
                    ?.paths.find((path) => path.pathId === port.id)}
                  goal={splitGoal}
                />
              ) : null}
              {isStatic ? null : (
                <SourceHandle
                  id={port.id}
                  className="node-handle node-button-handle"
                />
              )}
            </div>
          ))}
        </div>
      ) : null}
      {/* A block with no branches leaves from its last step, so its exit sits
          beside that step and not somewhere down the middle of the card. */}
      {isLast && ports.length === 0 && !isStatic ? (
        <SourceHandle
          className={`node-handle ${
            ENDS_CONVERSATION.has(step.type) ? 'node-dead-end' : ''
          }`}
        />
      ) : null}
    </div>
  );
};

export default StepRow;
