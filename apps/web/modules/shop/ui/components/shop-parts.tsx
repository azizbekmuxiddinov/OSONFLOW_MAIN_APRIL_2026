"use client"

import type * as React from "react"
import { ImageIcon } from "lucide-react"

import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { cn } from "@workspace/ui/lib/utils"

import { groupDigits, parseAmount } from "../../lib/money"

export type OrderStatus = "new" | "sent" | "delivered" | "cancelled"

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: "To send",
  sent: "On the way",
  delivered: "Delivered",
  cancelled: "Cancelled",
}

export const OrderStatusPill = ({ status }: { status: OrderStatus }) => (
  <span className="shop-status" data-status={status}>
    {ORDER_STATUS_LABELS[status]}
  </span>
)

export const ProductPhoto = ({
  url,
  className,
}: {
  url: string | null | undefined
  className?: string
}) => (
  <span aria-hidden className={cn("shop-photo size-11", className)}>
    {url ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img alt="" loading="lazy" src={url} />
    ) : (
      <ImageIcon className="size-4 opacity-60" strokeWidth={1.8} />
    )}
  </span>
)

export const FormField = ({
  id,
  label,
  hint,
  children,
  className,
}: {
  id: string
  label: string
  hint?: string
  children: React.ReactNode
  className?: string
}) => (
  <div className={cn("min-w-0 space-y-1.5", className)}>
    <Label htmlFor={id}>{label}</Label>
    {children}
    {hint ? (
      <p className="text-xs leading-relaxed text-muted-foreground">{hint}</p>
    ) : null}
  </div>
)

/** A whole number that groups its thousands while it is being typed. */
export const NumberInput = ({
  value,
  onChange,
  suffix,
  className,
  ...props
}: {
  value: number | undefined
  onChange: (value: number | undefined) => void
  suffix?: string
} & Omit<
  React.ComponentProps<typeof Input>,
  "value" | "onChange" | "type"
>) => (
  <span className="relative block">
    <Input
      {...props}
      autoComplete="off"
      className={cn("tabular-nums", suffix && "pr-14", className)}
      inputMode="numeric"
      onChange={(event) => onChange(parseAmount(event.target.value))}
      value={value === undefined ? "" : groupDigits(value)}
    />
    {suffix ? (
      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
        {suffix}
      </span>
    ) : null}
  </span>
)
