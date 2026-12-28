/**
 * The runtime answers a test with one string whether it worked or not, because
 * that string is what the assistant reads. These turn it back into something a
 * person can act on.
 */

export type TestProblem = "key" | "address" | "details" | "busy" | "refused"

export const TEST_PROBLEMS: Record<TestProblem, string> = {
  key: "{app} didn't accept the key. Check that you copied all of it.",
  address: "{app} couldn't find that. Check the details you filled in.",
  details: "{app} didn't accept these details. Try different ones.",
  busy: "{app} isn't answering right now. Try again in a minute.",
  refused: "{app} said no.",
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const parse = (output: string): unknown => {
  try {
    return JSON.parse(output)
  } catch {
    return undefined
  }
}

export const testProblem = (output: string): TestProblem | null => {
  const failed = /^(?:API request|Webhook call) failed \((\d+)\)/.exec(output)

  if (failed) {
    const status = Number(failed[1])
    if (status === 401 || status === 403) return "key"
    if (status === 404 || status === 405 || status === 410) return "address"
    if (status === 429 || status >= 500) return "busy"
    return "details"
  }

  if (/has an unusable (webhook )?URL|is missing a/.test(output)) {
    return "address"
  }

  if (
    /action did not complete|is not connected|is not available|invalid headers/.test(
      output
    )
  ) {
    return "refused"
  }

  // Slack, Linear and monday.com answer 200 and put the refusal in the body.
  const body = parse(output)
  if (
    isRecord(body) &&
    (body.ok === false || (Array.isArray(body.errors) && body.errors.length))
  ) {
    return "refused"
  }

  return null
}

const MAX_LINES = 8

/** The answer's plain facts, for someone who doesn't read JSON. */
export const readableLines = (output: string) => {
  const body = parse(output)
  if (typeof body !== "object" || body === null) return null

  const lines: Array<{ label: string; value: string }> = []

  const walk = (value: unknown, label: string, depth: number) => {
    if (lines.length >= MAX_LINES || depth > 4) return

    if (Array.isArray(value)) {
      value.forEach((item) => walk(item, label, depth + 1))
      return
    }

    if (isRecord(value)) {
      Object.entries(value).forEach(([key, item]) => walk(item, key, depth + 1))
      return
    }

    const text = value === null || value === undefined ? "" : String(value)
    if (!text || !label) return

    const words = label
      .replace(/[_-]+/g, " ")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .toLowerCase()

    lines.push({
      label: words.charAt(0).toUpperCase() + words.slice(1),
      value: text,
    })
  }

  walk(body, "", 0)
  return lines.length > 0 ? lines : null
}
