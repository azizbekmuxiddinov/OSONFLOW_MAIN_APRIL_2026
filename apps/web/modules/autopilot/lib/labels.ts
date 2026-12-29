import type { AutopilotKind } from "@workspace/backend/lib/autopilotTexts"

export const KIND_TITLES: Record<AutopilotKind, string> = {
  unfinished: "Unfinished orders",
  back_in_stock: "Back in stock",
  win_back: "Quiet customers",
}

/** One message in the list, named after what it was about. */
export const MESSAGE_KINDS: Record<AutopilotKind, string> = {
  unfinished: "Unfinished order",
  back_in_stock: "Back in stock",
  win_back: "Quiet customer",
}

export const waitLabel = (hours: number) =>
  hours === 1 ? "1 hour later" : `${hours} hours later`

export const quietLabel = (days: number) => `After ${days} days of silence`

export const whyNotSent = (reason: string | undefined, channel: string) => {
  switch (reason) {
    case "window_closed":
      return `${channel} only allows messages within 24 hours of the customer's last one.`
    case "not_connected":
      return `${channel} isn't connected right now.`
    case "left":
      return "They can't be reached in the chat any more."
    case "blocked":
      return "They blocked your bot."
    case "unsure":
      return `${channel} didn't confirm that the message arrived.`
    default:
      return `${channel} didn't accept the message.`
  }
}

const TIME_ZONE = "Asia/Tashkent"

const clockOf = (at: number) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  }).format(at)

const dayOf = (at: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(at)

/** Reminders are at most a day away, so it is either today or tomorrow. */
export const reminderLabel = (at: number, now: number) =>
  dayOf(at) === dayOf(now)
    ? `Reminder at ${clockOf(at)}`
    : `Reminder tomorrow at ${clockOf(at)}`
