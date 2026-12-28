"use client"

import { useState } from "react"

import {
  DEFAULT_WIDGET_SCRIPT_URL,
  INTEGRATION_SNIPPET_BUILDERS,
} from "@/modules/integrations/constants"
import { CopyButton, Highlighted } from "../docs/docs-primitives"

/** The dashboard's own snippet, and two calls from the API reference. */
const SAMPLES = [
  {
    name: "Add the widget",
    code: INTEGRATION_SNIPPET_BUILDERS.html5({
      organizationId: "YOUR_ORGANIZATION_ID",
      scriptUrl: DEFAULT_WIDGET_SCRIPT_URL,
      position: "bottom-right",
    }),
  },
  {
    name: "Start a conversation",
    code: `curl "$OSONFLOW_API_URL/conversations" \\
  -H "Authorization: Bearer $OSONFLOW_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "contactId": "CONTACT_ID",
    "message": "Buyurtmam qachon yetib keladi?"
  }'`,
  },
  {
    name: "Send the next message",
    code: `const response = await fetch(
  \`\${process.env.OSONFLOW_API_URL}/conversations/\${id}/messages\`,
  {
    method: "POST",
    headers: {
      Authorization: \`Bearer \${process.env.OSONFLOW_API_KEY}\`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ text: "Buyurtma raqamim 1042" }),
  }
)
const { data } = await response.json()`,
  },
]

export function Samples() {
  const [on, setOn] = useState(0)
  const { name, code } = SAMPLES[on]!
  return (
    <div className="gx-code">
      <div aria-label="Code samples" className="gx-code__tabs" role="group">
        {SAMPLES.map((sample, i) => (
          <button
            aria-pressed={on === i}
            key={sample.name}
            onClick={() => setOn(i)}
            type="button"
          >
            {sample.name}
          </button>
        ))}
        <CopyButton key={name} text={code} />
      </div>
      <Highlighted code={code} />
    </div>
  )
}
