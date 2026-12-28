import { createContext, Fragment, useContext, useEffect, useState } from 'react';
import { Handle, Position, useUpdateNodeInternals } from 'reactflow';
import type { NodeProps } from 'reactflow';
import { arrivalOf, useCanvasSignal } from '../lib/canvas-signals';
import type { BlockNodeData } from '../lib/types';
import { stepPorts } from '../lib/types';
import EditableNodeTitle from './EditableNodeTitle';
import StepRow from './StepRow';

/** Lets the canvas tell the inspector which step inside a block is selected. */
export const BlockStepSelectionContext = createContext<{
  selected: { nodeId: string; stepId: string } | null;
  select: (nodeId: string, stepId: string) => void;
}>({ selected: null, select: () => {} });

const BlockNode = ({ id, data }: NodeProps<BlockNodeData>) => {
  const steps = data.steps ?? [];
  const { selected, select } = useContext(BlockStepSelectionContext);
  const slot = useCanvasSignal((hints) =>
    hints.slot?.nodeId === id ? hints.slot : null
  );
  const liftedStepId = useCanvasSignal((hints) => hints.liftedStepId);
  const isConnectTarget = useCanvasSignal((hints) => hints.connectNodeId === id);
  const hasMenuOpen = useCanvasSignal((hints) => hints.menuNodeId === id);
  const [arrival, setArrival] = useState(() => arrivalOf(id));

  /*
   * React Flow measures ports when a card changes size. Swapping two steps
   * can move an exit without changing the size at all, so the order of the
   * steps has to ask for a measurement itself or the wires stay behind.
   */
  const updateNodeInternals = useUpdateNodeInternals();
  const layout = steps
    .map((step) => [step.id, ...stepPorts(step).map((port) => port.id)].join())
    .join('|');
  useEffect(() => {
    updateNodeInternals(id);
  }, [id, layout, updateNodeInternals]);

  const gapAt = (index: number) => (
    <div
      className={`block-slot ${slot?.index === index ? 'is-open' : ''}`}
      style={{ height: slot?.index === index ? slot.height : 0 }}
      aria-hidden
    />
  );

  return (
    <div
      className={[
        'node node-block',
        steps.length === 1 ? 'has-one-step' : '',
        `node-color-${data.blockColor ?? 'default'}`,
        slot ? 'is-receiving' : '',
        isConnectTarget ? 'is-connect-target' : '',
        hasMenuOpen ? 'has-menu-open' : '',
        arrival ? `is-arriving-${arrival}` : '',
      ].join(' ')}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setArrival(undefined);
      }}
    >
      <EditableNodeTitle nodeId={id} value={data.customName} fallback="Block" />
      <div className="node-body block-body">
        {gapAt(0)}
        {steps.length === 0 && !slot ? (
          <div className="node-empty">Drop a step onto this block.</div>
        ) : null}
        {steps.map((step, index) => (
          <Fragment key={step.id}>
            <StepRow
              step={step}
              isLast={index === steps.length - 1}
              isSelected={selected?.nodeId === id && selected?.stepId === step.id}
              isLifted={liftedStepId === step.id}
              // Alone in its block, a step is moved by moving the block.
              dragFrom={steps.length > 1 ? id : undefined}
              onSelect={() => select(id, step.id)}
            />
            {gapAt(index + 1)}
          </Fragment>
        ))}
      </div>
      <Handle type="target" position={Position.Left} className="node-handle node-entry" />
    </div>
  );
};

export default BlockNode;
