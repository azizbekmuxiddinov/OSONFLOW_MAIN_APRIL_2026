import type { Doc } from "@workspace/backend/_generated/dataModel"

export const CHANNEL_LABELS: Record<Doc<"orders">["channel"], string> = {
  widget: "Website chat",
  telegram: "Telegram",
  instagram: "Instagram",
  whatsapp: "WhatsApp",
}
