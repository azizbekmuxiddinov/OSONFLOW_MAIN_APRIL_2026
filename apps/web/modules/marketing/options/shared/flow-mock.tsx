"use client"

import { useEffect, useRef, useState } from "react"

import { Icon, type IconName } from "@/features/workflows/nodes/StepIcon"
import "./product.css"

/**
 * The workflow canvas: block anatomy and values from
 * features/workflows/styles/workflow-builder.css, icons from
 * features/workflows/nodes/StepIcon.tsx. Pick a customer message and it takes
 * its branch. On small screens the blocks stack and the wires go away.
 */
const RUNS = [
  {
    ask: "Where is my order?",
    exit: "Order status",
    reply: "It's with the courier. You'll have it between 17:10 and 17:40.",
    steps: [
      ["api", "Look up order", "GET /orders/{order_id}"],
      ["message", "Message", "Reply with the delivery date"],
    ],
  },
  {
    ask: "I want to send this back.",
    exit: "Return or exchange",
    reply: "You're inside the 14 days. Here is your return label.",
    steps: [
      ["function", "Check the return window", "14 days from delivery"],
      ["integration", "Shopify", "Open a return and send the label"],
    ],
  },
  {
    ask: "Can I speak to someone?",
    exit: "Talk to a person",
    reply: "Of course. I've passed this chat to the team.",
    steps: [["message", "Message", "Hand the chat to your team"]],
  },
] as const

/** Wire geometry on the fixed 1040 by 470 plane the blocks sit on. */
const WIRES = [
  "M446 243 C540 243 560 84 660 84",
  "M446 277 C540 277 560 243 660 243",
  "M446 311 C540 311 560 386 660 386",
]

const Step = ({ step }: { step: readonly [string, string, string] }) => (
  <div className="pm-step">
    <Icon name={step[0] as IconName} size={18} />
    <span>
      <b>{step[1]}</b>
      <small>{step[2]}</small>
    </span>
  </div>
)

export function FlowMock() {
  const [run, setRun] = useState(0)
  const [arrived, setArrived] = useState(true)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const send = (i: number) => {
    clearTimeout(timer.current)
    setRun(i)
    setArrived(false)
    timer.current = setTimeout(() => setArrived(true), 900)
  }

  return (
    <div className="pm-flow">
      <div aria-label="Send a message" className="pm-flow__asks" role="group">
        <span>Send a message through it</span>
        {RUNS.map((item, i) => (
          <button
            aria-pressed={run === i}
            key={item.ask}
            onClick={() => send(i)}
            type="button"
          >
            {item.ask}
          </button>
        ))}
      </div>
      <div className="pm-flow__view">
        <div className="pm-flow__plane">
          <svg aria-hidden="true" viewBox="0 0 1040 470">
            <path className="is-on" d="M84 188 C116 188 116 188 150 188" />
            {WIRES.map((d) => (
              <path d={d} key={d} />
            ))}
            <path className="is-on is-run" d={WIRES[run]} key={run} pathLength={1} />
          </svg>
          <span className="pm-start">Start</span>
          <div className="pm-node pm-node--ask" data-on>
            <b>Understand the question</b>
            <div>
              <Step
                step={["agent", "Support agent", "Answers from your help pages"]}
              />
              <ul>
                {RUNS.map((item, i) => (
                  <li data-on={run === i || undefined} key={item.exit}>
                    {item.exit}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          {RUNS.map((item, i) => (
            <div
              className={`pm-node pm-node--${i}`}
              data-on={(run === i && arrived) || undefined}
              key={item.exit}
            >
              <b>{item.exit}</b>
              {item.steps.map((step) => (
                <div key={step[1]}>
                  <Step step={step} />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <p aria-live="polite" className="pm-flow__reply" data-on={arrived || undefined}>
        <span>The customer reads</span>
        {RUNS[run]!.reply}
      </p>
    </div>
  )
}
