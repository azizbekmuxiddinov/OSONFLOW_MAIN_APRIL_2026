import type { FunctionReturnType } from "convex/server"

import { api } from "@workspace/backend/_generated/api"

import {
  formatCsvTimestamp,
  stringifyCsvRows,
} from "@/modules/dashboard/ui/lib/conversation-export"
import { formatPhone } from "@/modules/shop/lib/money"

export type Customer = FunctionReturnType<
  typeof api.private.customers.getMany
>["page"][number]

export type CustomerProfile = NonNullable<
  FunctionReturnType<typeof api.private.customers.getOne>
>

export type CustomerFilter = "all" | "bought" | "wrote" | "quiet"

export const CHANNEL_LABELS: Record<Customer["channel"], string> = {
  widget: "Website chat",
  telegram: "Telegram",
  instagram: "Instagram",
  whatsapp: "WhatsApp",
}

/** What to call someone: their name, or else the best way to reach them. */
export const customerName = (customer: {
  name: string
  phone?: string
  handle?: string
  email?: string
}) =>
  customer.name ||
  customer.handle ||
  (customer.phone ? formatPhone(customer.phone) : "") ||
  customer.email ||
  "Unnamed visitor"

/** What their picture is lettered from; a bare number shows how it ends. */
export const customerInitials = (
  customer: Parameters<typeof customerName>[0]
) =>
  customer.name || customer.handle || !customer.phone
    ? customerName(customer)
    : customer.phone.slice(-2)

/** The line under the name, unless it would only repeat it. */
export const customerReach = (customer: Customer) => {
  const reach = customer.phone
    ? formatPhone(customer.phone)
    : (customer.handle ?? customer.email)

  return reach === customerName(customer) ? undefined : reach
}

export const buildCustomersCsv = (
  customers: Customer[],
  t: (text: string) => string
) =>
  stringifyCsvRows([
    [
      "Customer name",
      "Phone",
      "Email",
      "Username",
      "Channel",
      "Tags",
      "Orders",
      "Total spent",
      "Last wrote",
      "First seen",
    ].map(t),
    ...customers.map((customer) => [
      customer.name,
      customer.phone,
      customer.email,
      customer.handle,
      t(CHANNEL_LABELS[customer.channel]),
      customer.tags.join(", "),
      customer.orderCount,
      customer.totalSpent,
      formatCsvTimestamp(customer.lastWroteAt),
      formatCsvTimestamp(customer.firstSeenAt),
    ]),
  ])
