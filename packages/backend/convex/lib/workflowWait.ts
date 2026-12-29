import type { JsonRecord } from "./workflowEngine"

/** The Wait step with no database in it, shared with the dashboard. */

export const WAIT_UNITS = {
  minutes: 60_000,
  hours: 3_600_000,
  days: 86_400_000,
} as const

export type WaitUnit = keyof typeof WAIT_UNITS

export const MAX_WAIT_MS = 7 * WAIT_UNITS.days

/** Waits that ran out with no word from the customer before a flow gives up. */
export const MAX_UNANSWERED_WAITS = 3

export const WAIT_OVER_PORT = "time"
export const CUSTOMER_WROTE_PORT = "wrote"

export const readWait = (data: JsonRecord) => {
  const unit: WaitUnit =
    data.unit === "minutes" || data.unit === "days" ? data.unit : "hours"
  const amount =
    typeof data.amount === "number" && Number.isFinite(data.amount)
      ? data.amount
      : 0

  return { amount, unit, ms: Math.round(amount * WAIT_UNITS[unit]) }
}

export const isWaitUsable = (data: JsonRecord) => {
  const { ms } = readWait(data)
  return ms >= WAIT_UNITS.minutes && ms <= MAX_WAIT_MS
}

/** What a run really waits, whatever a hand-made definition asks for. */
export const waitMs = (data: JsonRecord) =>
  Math.min(MAX_WAIT_MS, Math.max(WAIT_UNITS.minutes, readWait(data).ms))
