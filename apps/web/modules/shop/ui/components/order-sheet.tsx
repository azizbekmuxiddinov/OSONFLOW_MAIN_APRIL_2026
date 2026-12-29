"use client"

import { useState } from "react"
import Link from "next/link"
import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { formatDistanceToNow } from "date-fns"
import { MessageCircleIcon, PencilIcon, PhoneIcon } from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { Textarea } from "@workspace/ui/components/textarea"

import { useCouriers, useGiveOut } from "@/modules/couriers/lib/use-couriers"
import { GiveMenu } from "@/modules/couriers/ui/components/give-menu"
import {
  OrderCourierPart,
  OrderCourierProblem,
} from "@/modules/couriers/ui/components/order-courier"

import { errorText, formatPhone, useMoney } from "../../lib/money"
import { CHANNEL_LABELS } from "./order-parts"
import { CancelOrderText, OrderUpdateNote } from "./order-update-note"
import {
  FormField,
  OrderStatusPill,
  ProductPhoto,
  type OrderStatus,
} from "./shop-parts"

export type Order = FunctionReturnType<
  typeof api.private.orders.getMany
>["page"][number]

/** The one thing to do next with an order, if there is one. */
export const NEXT_STEP: Partial<
  Record<OrderStatus, { status: OrderStatus; label: string; done: string }>
> = {
  new: { status: "sent", label: "Mark as sent", done: "Marked as sent" },
  sent: {
    status: "delivered",
    label: "Delivered and paid",
    done: "Marked as delivered",
  },
}

export const useSetOrderStatus = () => {
  const setStatus = useMutation(api.private.orders.setStatus)

  return async (order: Order, status: OrderStatus, done: string) => {
    const previous = order.status

    try {
      await setStatus({ orderId: order._id, status })
      toast.success(done, {
        action: {
          label: "Undo",
          onClick: () =>
            void setStatus({ orderId: order._id, status: previous }).catch(
              (error: unknown) =>
                toast.error(errorText(error, "Couldn't undo. Try again."))
            ),
        },
      })
    } catch (error) {
      toast.error(errorText(error, "Couldn't update the order. Try again."))
    }
  }
}

const DeliveryForm = ({
  order,
  onDone,
}: {
  order: Order
  onDone: () => void
}) => {
  const updateDelivery = useMutation(api.private.orders.updateDelivery)
  const [customerName, setCustomerName] = useState(order.customerName)
  const [phone, setPhone] = useState(order.phone)
  const [address, setAddress] = useState(order.address)
  const [note, setNote] = useState(order.note ?? "")
  const [isSaving, setIsSaving] = useState(false)

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    setIsSaving(true)

    try {
      await updateDelivery({
        orderId: order._id,
        customerName,
        phone,
        address,
        note,
      })
      toast.success("Saved")
      onDone()
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
      setIsSaving(false)
    }
  }

  return (
    <form className="space-y-4" onSubmit={save}>
      <FormField id="order-name" label="Name">
        <Input
          id="order-name"
          maxLength={80}
          onChange={(event) => setCustomerName(event.target.value)}
          value={customerName}
        />
      </FormField>
      <FormField id="order-phone" label="Phone">
        <Input
          id="order-phone"
          inputMode="tel"
          onChange={(event) => setPhone(event.target.value)}
          required
          value={phone}
        />
      </FormField>
      <FormField id="order-address" label="Address">
        <Textarea
          id="order-address"
          maxLength={300}
          onChange={(event) => setAddress(event.target.value)}
          required
          rows={2}
          value={address}
        />
      </FormField>
      <FormField id="order-note" label="Note">
        <Textarea
          id="order-note"
          maxLength={500}
          onChange={(event) => setNote(event.target.value)}
          rows={2}
          value={note}
        />
      </FormField>
      <div className="flex gap-2">
        <Button disabled={isSaving} size="sm" type="submit">
          {isSaving ? "Saving…" : "Save"}
        </Button>
        <Button onClick={onDone} size="sm" type="button" variant="ghost">
          Cancel
        </Button>
      </div>
    </form>
  )
}

export const OrderSheet = ({
  order,
  onClose,
}: {
  order: Order
  onClose: () => void
}) => {
  const money = useMoney()
  const setStatus = useSetOrderStatus()
  const giveOut = useGiveOut()
  const { choices } = useCouriers()
  const [isEditing, setIsEditing] = useState(false)
  const [isConfirmingCancel, setIsConfirmingCancel] = useState(false)
  const next = NEXT_STEP[order.status]

  return (
    <Sheet onOpenChange={(open) => !open && onClose()} open>
      <SheetContent className="gap-0 p-0 sm:max-w-[440px]!" side="right">
        <SheetHeader className="px-5 pt-5 pb-4">
          <div className="flex items-center gap-2.5 pr-9">
            <SheetTitle className="text-[1.375rem] font-bold tracking-[-0.03em] tabular-nums">
              {`№${order.number}`}
            </SheetTitle>
            <OrderStatusPill status={order.status} />
          </div>
          <SheetDescription>
            <span>
              {formatDistanceToNow(order.createdAt, { addSuffix: true })}
            </span>
            {" · "}
            <span>
              {order.source === "shop_page"
                ? "Shop page"
                : order.source === "telegram_app"
                  ? "Shop in Telegram"
                  : CHANNEL_LABELS[order.channel]}
            </span>
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">
          {order.status === "cancelled" ? (
            <p className="mb-4 rounded-xl bg-muted px-3.5 py-2.5 text-sm">
              {order.cancelledBy === "customer"
                ? "The customer cancelled this order in the chat."
                : "Your team cancelled this order."}
            </p>
          ) : null}
          <OrderCourierProblem order={order} />
          <OrderUpdateNote order={order} />

          <ul>
            {order.items.map((item) => (
              <li
                className="flex items-center gap-3 border-t border-[var(--console-hairline-soft)] py-3"
                key={`${item.productId}:${item.option ?? ""}`}
              >
                <ProductPhoto url={item.imageUrl} />
                <span className="min-w-0 flex-1" translate="no">
                  <span className="block text-sm leading-snug font-semibold">
                    {item.name}
                  </span>
                  <span className="block text-[0.8125rem] text-muted-foreground tabular-nums">
                    {item.option ? `${item.option} · ` : ""}
                    {`${item.quantity} × ${money(item.price)}`}
                  </span>
                </span>
                <span className="shrink-0 text-sm tabular-nums">
                  {money(item.price * item.quantity)}
                </span>
              </li>
            ))}
          </ul>
          <dl className="space-y-1.5 border-t border-[var(--console-hairline-soft)] pt-3 text-sm">
            {order.promoCode && order.discount !== undefined ? (
              <div className="flex justify-between gap-4 text-muted-foreground">
                <dt className="min-w-0 break-words">
                  <span>Promo code</span>{" "}
                  <span
                    className="font-semibold text-foreground"
                    translate="no"
                  >
                    {order.promoCode}
                  </span>
                </dt>
                <dd className="shrink-0 tabular-nums">
                  {`−${money(order.discount)}`}
                </dd>
              </div>
            ) : null}
            {order.bonusUsed ? (
              <div className="flex justify-between gap-4 text-muted-foreground">
                <dt>Paid with cashback</dt>
                <dd className="shrink-0 tabular-nums">
                  {`−${money(order.bonusUsed)}`}
                </dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-4 text-muted-foreground">
              <dt>Delivery</dt>
              <dd className="tabular-nums">
                {order.deliveryFee ? money(order.deliveryFee) : "Free"}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <dt className="font-semibold">Cash on delivery</dt>
              <dd className="text-[1.25rem] font-bold tracking-[-0.03em] tabular-nums">
                {money(order.total)}
              </dd>
            </div>
          </dl>
          {order.monthlyAsk ? (
            <p className="mt-3 rounded-xl bg-[var(--wait)] px-3.5 py-2.5 text-sm leading-relaxed text-[#15122b]">
              {`The customer asks to pay monthly: ${order.monthlyAsk.months} × ${money(order.monthlyAsk.perMonth)}. Agree it with them yourself; the total above is the cash price.`}
            </p>
          ) : null}
          {order.bonusEarned ? (
            <p className="mt-2 text-[0.8125rem] text-muted-foreground">
              {`The customer got ${money(order.bonusEarned)} of cashback for this order.`}
            </p>
          ) : null}

          <div className="mt-7 flex items-center justify-between">
            <h3 className="text-[0.9375rem] font-semibold">Deliver to</h3>
            {isEditing ? null : (
              <Button
                onClick={() => setIsEditing(true)}
                size="sm"
                variant="ghost"
              >
                <PencilIcon data-icon="inline-start" />
                Edit
              </Button>
            )}
          </div>
          <div className="mt-2">
            {isEditing ? (
              <DeliveryForm onDone={() => setIsEditing(false)} order={order} />
            ) : (
              <div
                className="space-y-1 text-[0.9375rem] leading-relaxed"
                translate="no"
              >
                {order.customerName ? <p>{order.customerName}</p> : null}
                <p className="tabular-nums">{formatPhone(order.phone)}</p>
                <p className="break-words">{order.address}</p>
                {order.note ? (
                  <p className="text-muted-foreground">{order.note}</p>
                ) : null}
              </div>
            )}
          </div>
          {isEditing ? null : (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button asChild size="sm" variant="secondary">
                <a href={`tel:${order.phone}`}>
                  <PhoneIcon data-icon="inline-start" />
                  Call
                </a>
              </Button>
              <Button asChild size="sm" variant="secondary">
                <Link href={`/conversations/${order.conversationId}`}>
                  <MessageCircleIcon data-icon="inline-start" />
                  Open chat
                </Link>
              </Button>
            </div>
          )}
          <OrderCourierPart order={order} />
        </div>

        {isEditing ? null : (
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--console-hairline-soft)] px-5 py-4">
            {next && order.status === "new" && choices.length ? (
              <GiveMenu
                choices={choices}
                label={next.label}
                onGive={(courier) => void giveOut([order._id], courier)}
                onWithout={() => void setStatus(order, next.status, next.done)}
                without="Without a courier"
              />
            ) : next ? (
              <Button
                onClick={() => void setStatus(order, next.status, next.done)}
              >
                {next.label}
              </Button>
            ) : null}
            {order.status === "cancelled" ? (
              <Button
                onClick={() => void setStatus(order, "new", "Order restored")}
                variant="secondary"
              >
                Restore order
              </Button>
            ) : (
              <Button
                className={next ? "ml-auto" : undefined}
                onClick={() => setIsConfirmingCancel(true)}
                variant="ghost"
              >
                Cancel order
              </Button>
            )}
          </div>
        )}

        <AlertDialog
          onOpenChange={setIsConfirmingCancel}
          open={isConfirmingCancel}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Cancel this order?</AlertDialogTitle>
              <AlertDialogDescription>
                <CancelOrderText orderId={order._id} />
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep it</AlertDialogCancel>
              <AlertDialogAction
                onClick={() =>
                  void setStatus(order, "cancelled", "Order cancelled")
                }
                variant="destructive"
              >
                Cancel order
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
  )
}
