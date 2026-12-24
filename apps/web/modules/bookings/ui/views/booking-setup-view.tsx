"use client"

import { useState } from "react"
import { useMutation, useQuery } from "convex/react"
import { PlusIcon } from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Switch } from "@workspace/ui/components/switch"

import { ConsolePage } from "@/modules/dashboard/ui/components/console"
import { PageBar } from "@/modules/dashboard/ui/components/report"
import { SkeletonRows } from "@/modules/dashboard/ui/components/report-skeleton"
import "@/modules/dashboard/ui/styles/report.css"
import { errorText, useMoney } from "@/modules/shop/lib/money"
import "@/modules/shop/ui/styles/shop.css"
import { BookingMessages } from "../components/booking-messages"
import { HoursForm } from "../components/hours-form"
import { ServiceSheet, type Service } from "../components/service-sheet"

const ServiceRow = ({
  service,
  onOpen,
}: {
  service: Service
  onOpen: () => void
}) => {
  const money = useMoney()
  const setActive = useMutation(api.private.services.setActive)

  return (
    <li
      className="shop-row flex items-center gap-4 px-5 py-3.5 sm:px-6"
      data-muted={service.isActive ? undefined : ""}
    >
      <button
        className="shop-row-open shop-row-fade min-w-0 flex-1"
        onClick={onOpen}
        type="button"
      >
        <span
          className="block text-[0.9375rem] leading-snug font-semibold break-words"
          translate="no"
        >
          {service.name}
        </span>
        <span className="mt-0.5 block text-[0.8125rem] text-muted-foreground tabular-nums">
          <span>{`${service.minutes} min`}</span>
          {service.price === undefined ? null : (
            <span translate="no">{` · ${money(service.price)}`}</span>
          )}
        </span>
      </button>
      <Switch
        aria-label="Can be booked"
        checked={service.isActive}
        className="relative z-10"
        onCheckedChange={(isActive) =>
          void setActive({ serviceId: service._id, isActive }).catch(
            (error: unknown) =>
              toast.error(errorText(error, "Couldn't save. Try again."))
          )
        }
      />
    </li>
  )
}

export const BookingSetupView = () => {
  const setup = useQuery(api.private.services.getSetup, {})
  const setTakesBookings = useMutation(api.private.services.setTakesBookings)
  const [editing, setEditing] = useState<Service | "new" | null>(null)
  const hasActive = setup?.services.some((service) => service.isActive) ?? false
  const isOn = Boolean(setup?.takesBookings && hasActive)

  return (
    <ConsolePage>
      <div className="report flex flex-col gap-4">
        <PageBar
          hint="What customers can book, and when you are open. Your assistant never offers any other time."
          title="Services and hours"
        />

        {setup === undefined ? (
          <>
            <Skeleton className="h-[4.75rem] rounded-[20px]" />
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="report-panel p-5">
                <SkeletonRows avatar={false} count={3} />
              </div>
              <div className="report-panel p-5">
                <SkeletonRows avatar={false} count={7} />
              </div>
            </div>
          </>
        ) : (
          <>
            <section className="report-panel flex items-center gap-5 px-5 py-4 sm:px-6">
              <Switch
                aria-label="Book in chat"
                checked={isOn}
                disabled={!hasActive}
                onCheckedChange={(takesBookings) =>
                  void setTakesBookings({ takesBookings }).catch(
                    (error: unknown) =>
                      toast.error(errorText(error, "Couldn't save. Try again."))
                  )
                }
              />
              <div className="min-w-0 flex-1">
                <h2 className="text-[0.9375rem] leading-snug font-semibold">
                  {isOn
                    ? "Your assistant books times in chat"
                    : "Booking in chat is off"}
                </h2>
                <p className="mt-0.5 text-[0.8125rem] leading-relaxed text-muted-foreground">
                  {isOn
                    ? "Customers pick a free time, and it shows up under Bookings."
                    : hasActive
                      ? "Check your opening hours below, then switch it on."
                      : "Add a service first, then switch it on."}
                </p>
              </div>
            </section>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="grid min-w-0 gap-4 self-start">
                <section className="report-panel min-w-0 overflow-hidden">
                  <div className="flex min-h-14 items-center justify-between gap-3 px-5 pt-4 pb-3 sm:px-6">
                    <h2 className="report-section-title">Services</h2>
                    {setup.services.length ? (
                      <Button onClick={() => setEditing("new")} size="sm">
                        <PlusIcon data-icon="inline-start" />
                        Add service
                      </Button>
                    ) : null}
                  </div>
                  {setup.services.length ? (
                    <ul>
                      {setup.services.map((service) => (
                        <ServiceRow
                          key={service._id}
                          onOpen={() => setEditing(service)}
                          service={service}
                        />
                      ))}
                    </ul>
                  ) : (
                    <div className="px-5 pb-6 sm:px-6">
                      <p className="max-w-[44ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
                        A haircut, a check-up, a lesson, a car wash: whatever
                        people make an appointment for.
                      </p>
                      <Button
                        className="mt-5"
                        onClick={() => setEditing("new")}
                      >
                        <PlusIcon data-icon="inline-start" />
                        Add your first service
                      </Button>
                    </div>
                  )}
                </section>
                <BookingMessages messages={setup.messages} />
              </div>
              <HoursForm settings={setup.settings} />
            </div>
          </>
        )}
      </div>

      {editing ? (
        <ServiceSheet
          onClose={() => setEditing(null)}
          service={editing === "new" ? null : editing}
        />
      ) : null}
    </ConsolePage>
  )
}
