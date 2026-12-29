import { drawFlow } from "../lib/flow-drawing"
import type { FlowDefinition } from "../lib/flow-templates"

/** A small picture of a flow, drawn from the flow itself. */
export const FlowDrawing = ({ definition }: { definition: FlowDefinition }) => {
  const { cards, wires, bounds } = drawFlow(definition)

  return (
    <svg
      aria-hidden
      className="flow-drawing"
      preserveAspectRatio="xMidYMid meet"
      viewBox={`${bounds.left - 16} ${bounds.top - 16} ${bounds.width + 32} ${bounds.height + 32}`}
    >
      {wires.map((wire) => (
        <path className="flow-drawing-wire" d={wire.path} key={wire.id} />
      ))}
      {cards.map((card) => (
        <g key={card.id} transform={`translate(${card.x} ${card.y})`}>
          <rect
            className={
              card.isStart ? "flow-drawing-start" : "flow-drawing-card"
            }
            height={card.height}
            rx={card.isStart ? 26 : 18}
            width={card.width}
          />
          {card.steps.map((step) => (
            <g key={step.id} transform={`translate(0 ${step.y})`}>
              <rect
                className="flow-drawing-tile"
                data-tone={step.tone}
                height={34}
                rx={9}
                width={34}
                x={12}
                y={8}
              />
              <rect
                className="flow-drawing-line"
                height={9}
                rx={4.5}
                width={96}
                x={58}
                y={20}
              />
              {step.lines.map((share, line) => (
                <rect
                  className="flow-drawing-line"
                  height={6}
                  key={line}
                  rx={3}
                  width={196 * share}
                  x={58}
                  y={46 + line * 17}
                />
              ))}
              {step.exits.map((exit) =>
                exit.id ? (
                  <circle
                    className="flow-drawing-exit"
                    cx={card.width}
                    cy={exit.y - step.y}
                    key={exit.id}
                    r={8}
                  />
                ) : null
              )}
            </g>
          ))}
        </g>
      ))}
    </svg>
  )
}
