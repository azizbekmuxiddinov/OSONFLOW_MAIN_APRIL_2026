import {
  stringifyCsvRows,
  type CsvValue,
} from "@/modules/dashboard/ui/lib/conversation-export"

import { CHANNEL_LABELS } from "../ui/components/order-parts"
import {
  ORDER_STATUS_LABELS,
  type OrderStatus,
} from "../ui/components/shop-parts"

export type ExportedOrder = {
  number: number
  createdAt: number
  status: OrderStatus
  items: { name: string; option?: string; quantity: number }[]
  customerName: string
  phone: string
  address: string
  note?: string
  channel: keyof typeof CHANNEL_LABELS
  promoCode?: string
  discount?: number
  bonusUsed?: number
  bonusEarned?: number
  deliveryFee: number
  total: number
  /** Their name, as it is now. */
  courier?: string
}

/** "2026-12-23 14:05" in local time: a date in Excel, whatever its language. */
const formatDate = (timestamp: number) => {
  const date = new Date(timestamp)
  const two = (value: number) => String(value).padStart(2, "0")

  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())} ${two(date.getHours())}:${two(date.getMinutes())}`
}

/**
 * A number that opens with "+" is a sum to Excel. The country code in brackets
 * keeps it a phone number, and readable.
 */
const formatPhoneCell = (phone: string) =>
  phone.replace(/^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/, "(+998) $1 $2 $3 $4")

const oneLine = (value: string) => value.replace(/\s+/g, " ").trim()

/** The sheet, in the dashboard's language, so `t` is passed in. */
export const buildOrdersCsv = (
  orders: ExportedOrder[],
  t: (value: string) => string,
  separator: string
) => {
  const rows: CsvValue[][] = [
    [
      "Order number",
      "Ordered at",
      "Status",
      "Products",
      "Customer",
      "Phone",
      "Address",
      "Note",
      "Promo code",
      "Discount",
      "Paid with cashback",
      "Delivery price",
      "Total",
      "Cashback given",
      "Ordered from",
      "Courier",
    ].map(t),
    ...orders.map((order) => [
      order.number,
      formatDate(order.createdAt),
      t(ORDER_STATUS_LABELS[order.status]),
      order.items
        .map(
          (item) =>
            `${item.quantity} × ${oneLine(item.name)}${item.option ? ` (${oneLine(item.option)})` : ""}`
        )
        .join("; "),
      oneLine(order.customerName),
      formatPhoneCell(order.phone),
      oneLine(order.address),
      oneLine(order.note ?? ""),
      order.promoCode ?? "",
      order.discount ?? 0,
      order.bonusUsed ?? 0,
      order.deliveryFee,
      order.total,
      order.bonusEarned ?? 0,
      t(CHANNEL_LABELS[order.channel]),
      oneLine(order.courier ?? ""),
    ]),
  ]

  return stringifyCsvRows(rows, separator)
}

/**
 * Excel splits columns by the computer's own list separator: a semicolon
 * wherever decimals are written with a comma, which is Uzbekistan and Russia.
 */
export const csvSeparator = (language: string) =>
  language === "uz" ||
  language === "ru" ||
  (1.5).toLocaleString(navigator.language).includes(",")
    ? ";"
    : ","

export const downloadCsv = (csv: string, name: string) => {
  // Without the mark in front, Excel reads Cyrillic as gibberish.
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")

  link.href = url
  link.download = `${name}-${formatDate(Date.now()).slice(0, 10)}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
