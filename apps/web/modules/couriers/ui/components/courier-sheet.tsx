"use client"

import { useState } from "react"
import { useAction, useMutation, useQuery } from "convex/react"
import { PhoneIcon, PrinterIcon } from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"

import { SkeletonRows } from "@/modules/dashboard/ui/components/report-skeleton"
import { errorText, formatPhone, useMoney } from "@/modules/shop/lib/money"
import { PackingList } from "@/modules/shop/ui/components/packing-list"

import { CourierCash, PastHandovers, type Courier } from "./courier-cash"
import { CourierForm } from "./courier-form"
import { CourierLinkPart } from "./courier-link-part"

const Part = ({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) => (
  <section className="border-t border-[var(--console-hairline-soft)] py-5 first:border-t-0 first:pt-1">
    <h3 className="mb-2 text-[0.9375rem] font-semibold">{title}</h3>
    {children}
  </section>
)

const Carried = ({ orders }: { orders: Courier["carried"] }) => {
  const money = useMoney()
  const [isPrinting, setIsPrinting] = useState(false)

  return orders.length ? (
    <>
      <ul>
        {orders.map((order) => (
          <li
            className="flex items-start justify-between gap-4 py-1.5 text-sm"
            key={order._id}
          >
            <p className="min-w-0" translate="no">
              <span className="font-medium tabular-nums">{`№${order.number}`}</span>
              <span className="block text-[0.8125rem] leading-snug break-words text-muted-foreground">
                {order.address}
              </span>
            </p>
            <p className="shrink-0 tabular-nums">{money(order.total)}</p>
          </li>
        ))}
      </ul>
      <Button
        className="mt-3"
        onClick={() => setIsPrinting(true)}
        size="sm"
        variant="secondary"
      >
        <PrinterIcon data-icon="inline-start" />
        Print packing list
      </Button>
      {isPrinting ? (
        <PackingList onDone={() => setIsPrinting(false)} orders={orders} />
      ) : null}
    </>
  ) : (
    <p className="text-[0.9375rem] leading-relaxed text-muted-foreground">
      No orders with this courier right now.
    </p>
  )
}

const LinkPart = ({ courier }: { courier: Courier }) => {
  const replaceLink = useAction(api.private.couriers.replaceLink)
  const [token, setToken] = useState<string | null>(null)
  const [isAsking, setIsAsking] = useState(false)

  const replace = async () => {
    try {
      setToken((await replaceLink({ courierId: courier._id })).token)
    } catch (error) {
      toast.error(errorText(error, "Couldn't make a link. Try again."))
    }
  }

  return token ? (
    <CourierLinkPart name={courier.name} token={token} />
  ) : (
    <>
      <p className="text-[0.9375rem] leading-relaxed text-muted-foreground">
        {!courier.isActive
          ? "The link is closed while this courier is paused."
          : courier.linkOpenedAt
            ? "The courier has opened their link. It keeps working every day."
            : "The courier has not opened their link yet."}
      </p>
      <Button
        className="mt-3"
        onClick={() => setIsAsking(true)}
        size="sm"
        variant="secondary"
      >
        Make a new link
      </Button>
      <AlertDialog onOpenChange={setIsAsking} open={isAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Make a new link?</AlertDialogTitle>
            <AlertDialogDescription>
              The old one stops working at once. Send the new one to the
              courier, or they won&apos;t see their orders.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void replace()}>
              Make a new link
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

const About = ({
  courier,
  onClose,
}: {
  courier: Courier
  onClose: () => void
}) => {
  const update = useMutation(api.private.couriers.update)
  const setActive = useMutation(api.private.couriers.setActive)
  const remove = useMutation(api.private.couriers.remove)
  const [isEditing, setIsEditing] = useState(false)
  const [isRemoving, setIsRemoving] = useState(false)

  const run = async (change: Promise<unknown>, done: string) => {
    try {
      await change
      toast.success(done)
      return true
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
      return false
    }
  }

  if (isEditing) {
    return (
      <CourierForm
        courier={courier}
        onCancel={() => setIsEditing(false)}
        onSave={async (fields) => {
          await update({ courierId: courier._id, ...fields })
          toast.success("Saved")
          setIsEditing(false)
        }}
        submit="Save"
      />
    )
  }

  return (
    <div className="-ml-2.5 flex flex-wrap gap-1">
      <Button onClick={() => setIsEditing(true)} size="sm" variant="ghost">
        Edit
      </Button>
      <Button
        onClick={() =>
          void run(
            setActive({
              courierId: courier._id,
              isActive: !courier.isActive,
            }),
            "Saved"
          )
        }
        size="sm"
        variant="ghost"
      >
        {courier.isActive ? "Pause" : "Back to work"}
      </Button>
      <Button onClick={() => setIsRemoving(true)} size="sm" variant="ghost">
        Remove
      </Button>
      <AlertDialog onOpenChange={setIsRemoving} open={isRemoving}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this courier?</AlertDialogTitle>
            <AlertDialogDescription>
              Their link stops working. The orders they carried keep their name.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep</AlertDialogCancel>
            <AlertDialogAction
              onClick={() =>
                void run(
                  remove({ courierId: courier._id }),
                  "Courier removed"
                ).then((isRemoved) => isRemoved && onClose())
              }
              variant="destructive"
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

/** One courier: their cash first, then their orders, then the rest. */
export const CourierSheet = ({
  courierId,
  onClose,
}: {
  courierId: Id<"couriers">
  onClose: () => void
}) => {
  const courier = useQuery(api.private.couriers.getOne, { courierId })

  return (
    <Sheet onOpenChange={(open) => !open && onClose()} open>
      <SheetContent className="gap-0 p-0 sm:max-w-[440px]!" side="right">
        <SheetHeader className="px-5 pt-5 pb-3">
          <SheetTitle className="pr-9 text-[1.375rem] font-bold tracking-[-0.03em]">
            {courier ? <span translate="no">{courier.name}</span> : "Courier"}
          </SheetTitle>
          <SheetDescription>
            {courier && !courier.isActive
              ? "Paused"
              : "Their cash, their orders and their link."}
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">
          {courier === undefined ? (
            <SkeletonRows avatar={false} count={4} trailing={1} />
          ) : courier === null ? (
            <p className="text-[0.9375rem] text-muted-foreground">
              This courier has been removed.
            </p>
          ) : (
            <>
              <Part title="Your cash">
                <CourierCash courier={courier} />
              </Part>
              <Part title="On the way">
                <Carried orders={courier.carried} />
              </Part>
              <Part title="Link">
                <LinkPart courier={courier} />
              </Part>
              {courier.handovers.length ? (
                <Part title="Past handovers">
                  <PastHandovers handovers={courier.handovers} />
                </Part>
              ) : null}
              <Part title="About the courier">
                {courier.phone ? (
                  <Button
                    asChild
                    className="mb-2"
                    size="sm"
                    variant="secondary"
                  >
                    <a href={`tel:${courier.phone}`}>
                      <PhoneIcon data-icon="inline-start" />
                      <span className="tabular-nums" translate="no">
                        {formatPhone(courier.phone)}
                      </span>
                    </a>
                  </Button>
                ) : null}
                <About courier={courier} onClose={onClose} />
              </Part>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
