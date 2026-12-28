import type { AssistantTool } from "../constants"
import type { RequestTemplate, ToolJob } from "./types"

type Parameter = AssistantTool["parameters"][number]

type Ask = { label: string; parameter: Parameter }

/** A value the assistant fills in: its name, its label, and what to put there. */
export const ask = (
  name: string,
  label: string,
  description: string,
  options: { optional?: boolean; type?: Parameter["type"] } = {}
): Ask => ({
  label,
  parameter: {
    name,
    description,
    type: options.type ?? "string",
    required: !options.optional,
  },
})

type HttpJobSpec = Pick<
  ToolJob,
  | "id"
  | "app"
  | "title"
  | "say"
  | "note"
  | "effect"
  | "hosts"
  | "retired"
  | "startsOff"
  | "needs"
> &
  Partial<
    Pick<RequestTemplate, "transport" | "method" | "headers" | "basic" | "body">
  > & {
    url?: string
    /** The name and instruction the model reads. */
    name: string
    description: string
    asks: Ask[]
    voice?: boolean
  }

/** A job that is one HTTP request. */
export const httpJob = ({
  transport = "api_request",
  method = "POST",
  url = "",
  headers,
  basic,
  body,
  name,
  description,
  asks,
  voice = false,
  ...job
}: HttpJobSpec): ToolJob => ({
  ...job,
  request: { transport, method, url, headers, basic, body },
  labels: Object.fromEntries(
    asks.map(({ label, parameter }) => [parameter.name, label])
  ),
  draft: () => ({
    type: transport,
    name,
    description,
    parameters: asks.map(({ parameter }) => parameter),
    config: {},
    enabledForVoice: voice,
  }),
})
