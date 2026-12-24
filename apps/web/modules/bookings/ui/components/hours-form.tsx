"use client"

import { useState } from "react"
import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { XIcon } from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import {
  DAY_MINUTES,
  dayOf,
  formatClock,
  isDay,
} from "@workspace/backend/lib/bookingTimes"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { Switch } from "@workspace/ui/components/switch"

import { errorText } from "@/modules/shop/lib/money"
import { FormField } from "@/modules/shop/ui/components/shop-parts"
import { useDates } from "../../lib/dates"
import "../styles/bookings.css"

type Settings = FunctionReturnType<
  typeof api.private.services.getSetup
>["settings"]
type Hours = Settings["hours"][number]

const STEP = 30
const CAPACITIES = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20, 30, 50]
const NOTICES: [number, string][] = [
  [0, "Right away"],
  [30, "30 minutes before"],
  [60, "1 hour before"],
  [120, "2 hours before"],
  [180, "3 hours before"],
  [720, "12 hours before"],
  [1440, "1 day before"],
  [2880, "2 days before"],
]
const HORIZONS: [number, string][] = [
  [7, "1 week"],
  [14, "2 weeks"],
  [30, "1 month"],
  [60, "2 months"],
  [90, "3 months"],
  [180, "6 months"],
]

const steps = (from: number, to: number, also: number) =>
  [
    ...new Set([
      ...Array.from(
        { length: Math.floor((to - from) / STEP) + 1 },
        (_item, index) => from + index * STEP
      ),
      also,
    ]),
  ].sort((left, right) => left - right)

/** Midnight at the end of a day reads as 24:00, so it is not taken for its start. */
const closingText = (minutes: number) =>
  minutes === DAY_MINUTES ? "24:00" : formatClock(minutes)

export const Choice = ({
  id,
  label,
  value,
  options,
  onChange,
}: {
  id?: string
  label?: string
  value: number
  options: [number, string][]
  onChange: (value: number) => void
}) => (
  <Select
    onValueChange={(next) => onChange(Number(next))}
    value={String(value)}
  >
    <SelectTrigger aria-label={label} className="w-full" id={id}>
      <SelectValue />
    </SelectTrigger>
    <SelectContent className="max-h-72" position="popper">
      {options.map(([option, text]) => (
        <SelectItem key={option} value={String(option)}>
          {text}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
)

/** A value saved some other way still has to show in its list. */
const withValue = (options: [number, string][], value: number) =>
  options.some(([option]) => option === value)
    ? options
    : [...options, [value, String(value)] as [number, string]]

export const HoursForm = ({ settings }: { settings: Settings }) => {
  const dates = useDates()
  const saveSettings = useMutation(api.private.services.saveSettings)
  const [draft, setDraft] = useState(settings)
  const [saved, setSaved] = useState(settings)
  const [dayOff, setDayOff] = useState("")
  // Hours of a day that was just switched off, in case it is switched back.
  const [closedHours, setClosedHours] = useState<Record<number, Hours>>({})
  const [isSaving, setIsSaving] = useState(false)
  const isChanged = JSON.stringify(draft) !== JSON.stringify(saved)
  const today = dayOf(Date.now())

  const change = (next: Partial<Settings>) =>
    setDraft((current) => ({ ...current, ...next }))
  const setHours = (day: number, next: Hours | null) =>
    setDraft((current) => ({
      ...current,
      hours: [
        ...current.hours.filter((item) => item.day !== day),
        ...(next ? [next] : []),
      ].sort((left, right) => left.day - right.day),
    }))
  const setOpen = (hours: Hours, open: number) =>
    setHours(hours.day, {
      ...hours,
      open,
      // Keep closing after opening, and within a day of it.
      close:
        hours.close > open && hours.close <= open + DAY_MINUTES
          ? hours.close
          : Math.min(open + 60, open + DAY_MINUTES),
    })

  const addDayOff = () => {
    if (isDay(dayOff) && dayOff >= today) {
      change({
        closedDates: [...new Set([...draft.closedDates, dayOff])].sort(),
      })
      setDayOff("")
    }
  }

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    setIsSaving(true)

    try {
      await saveSettings(draft)
      setSaved(draft)
      toast.success("Saved")
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
    } finally {
      setIsSaving(false)
    }
  }

  const first = draft.hours[0]

  return (
    <form
      className="report-panel flex min-w-0 flex-col self-start overflow-hidden"
      onSubmit={save}
    >
      <div className="flex min-h-14 items-center justify-between gap-3 px-5 pt-4 pb-1 sm:px-6">
        <h2 className="report-section-title">Opening hours</h2>
        {first &&
        draft.hours.some(
          (item) => item.open !== first.open || item.close !== first.close
        ) ? (
          <Button
            onClick={() =>
              change({
                hours: draft.hours.map((item) => ({
                  ...first,
                  day: item.day,
                })),
              })
            }
            size="sm"
            type="button"
            variant="ghost"
          >
            Same hours every day
          </Button>
        ) : null}
      </div>
      <div className="px-5 pt-1 pb-3 sm:px-6">
        {[1, 2, 3, 4, 5, 6, 7].map((day) => {
          const hours = draft.hours.find((item) => item.day === day)
          const name = dates.weekday(day)

          return (
            <div className="booking-hours-row" key={day}>
              <Switch
                aria-label={name}
                checked={hours !== undefined}
                onCheckedChange={(isOpen) => {
                  if (hours) {
                    setClosedHours((current) => ({ ...current, [day]: hours }))
                  }
                  setHours(
                    day,
                    isOpen
                      ? (closedHours[day] ?? {
                          day,
                          open: first?.open ?? 540,
                          close: first?.close ?? 1080,
                        })
                      : null
                  )
                }}
              />
              <span
                className={
                  hours
                    ? "truncate text-[0.9375rem] font-medium"
                    : "truncate text-[0.9375rem] text-muted-foreground"
                }
                translate="no"
              >
                <span className="sm:hidden">{dates.shortWeekdayAt(day)}</span>
                <span className="hidden sm:inline">{name}</span>
              </span>
              {hours ? (
                <div
                  className="grid grid-cols-[5.25rem_auto_5.25rem] items-center gap-1.5 tabular-nums"
                  translate="no"
                >
                  <Choice
                    label="Opens at"
                    onChange={(open) => setOpen(hours, open)}
                    options={steps(0, DAY_MINUTES - STEP, hours.open).map(
                      (item) => [item, formatClock(item)]
                    )}
                    value={hours.open}
                  />
                  <span aria-hidden className="text-muted-foreground">
                    –
                  </span>
                  <Choice
                    label="Closes at"
                    onChange={(close) => setHours(day, { ...hours, close })}
                    options={steps(
                      hours.open + STEP,
                      hours.open + DAY_MINUTES,
                      hours.close
                    ).map((item) => [item, closingText(item)])}
                    value={hours.close}
                  />
                </div>
              ) : (
                <span className="pr-1 text-sm text-muted-foreground">
                  Day off
                </span>
              )}
            </div>
          )
        })}
        <div className="booking-hours-row booking-break-row">
          <Switch
            aria-label="Daily break"
            checked={draft.breakTime !== undefined}
            onCheckedChange={(isOn) =>
              change({ breakTime: isOn ? { start: 780, end: 840 } : undefined })
            }
          />
          <span
            className={
              draft.breakTime
                ? "truncate text-[0.9375rem] font-medium"
                : "truncate text-[0.9375rem] text-muted-foreground"
            }
          >
            Break
          </span>
          {draft.breakTime ? (
            <div
              className="grid grid-cols-[5.25rem_auto_5.25rem] items-center gap-1.5 tabular-nums"
              translate="no"
            >
              <Choice
                label="Break starts at"
                onChange={(start) =>
                  change({
                    breakTime: {
                      start,
                      end: Math.max(draft.breakTime?.end ?? 0, start + STEP),
                    },
                  })
                }
                options={steps(
                  0,
                  DAY_MINUTES - STEP,
                  draft.breakTime.start
                ).map((item) => [item, formatClock(item)])}
                value={draft.breakTime.start}
              />
              <span aria-hidden className="text-muted-foreground">
                –
              </span>
              <Choice
                label="Break ends at"
                onChange={(end) =>
                  change({
                    breakTime: { start: draft.breakTime?.start ?? 0, end },
                  })
                }
                options={steps(
                  draft.breakTime.start + STEP,
                  DAY_MINUTES,
                  draft.breakTime.end
                ).map((item) => [item, closingText(item)])}
                value={draft.breakTime.end}
              />
            </div>
          ) : (
            <span className="pr-1 text-sm text-muted-foreground">No break</span>
          )}
        </div>
      </div>

      <div className="grid gap-5 border-t border-[var(--console-hairline-soft)] px-5 py-5 sm:px-6">
        <FormField
          hint="Two hairdressers or two chairs means two."
          id="booking-capacity"
          label="Customers at the same time"
        >
          <Choice
            id="booking-capacity"
            onChange={(capacity) => change({ capacity })}
            options={withValue(
              CAPACITIES.map((item) => [item, String(item)]),
              draft.capacity
            )}
            value={draft.capacity}
          />
        </FormField>
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField id="booking-notice" label="Latest they can book">
            <Choice
              id="booking-notice"
              onChange={(noticeMinutes) => change({ noticeMinutes })}
              options={withValue(NOTICES, draft.noticeMinutes)}
              value={draft.noticeMinutes}
            />
          </FormField>
          <FormField id="booking-horizon" label="How far ahead">
            <Choice
              id="booking-horizon"
              onChange={(daysAhead) => change({ daysAhead })}
              options={withValue(HORIZONS, draft.daysAhead)}
              value={draft.daysAhead}
            />
          </FormField>
        </div>
        <FormField
          hint="Holidays and other days you are closed."
          id="booking-day-off"
          label="Days off"
        >
          <div className="flex gap-2">
            <Input
              id="booking-day-off"
              min={today}
              onChange={(event) => setDayOff(event.target.value)}
              type="date"
              value={dayOff}
            />
            <Button
              disabled={!isDay(dayOff) || dayOff < today}
              onClick={addDayOff}
              type="button"
              variant="secondary"
            >
              Add day off
            </Button>
          </div>
          {draft.closedDates.length ? (
            <ul className="flex flex-wrap gap-1.5 pt-1.5">
              {draft.closedDates.map((date) => (
                <li
                  className="flex items-center gap-1 rounded-[10px] bg-muted py-1 pr-1 pl-2.5 text-sm"
                  key={date}
                >
                  <span translate="no">{dates.date(date)}</span>
                  <Button
                    aria-label="Remove"
                    className="size-6"
                    onClick={() =>
                      change({
                        closedDates: draft.closedDates.filter(
                          (item) => item !== date
                        ),
                      })
                    }
                    size="icon-sm"
                    type="button"
                    variant="ghost"
                  >
                    <XIcon />
                  </Button>
                </li>
              ))}
            </ul>
          ) : null}
        </FormField>
      </div>

      <div className="flex items-center gap-3 border-t border-[var(--console-hairline-soft)] px-5 py-4 sm:px-6">
        <Button disabled={isSaving || !isChanged} type="submit">
          {isSaving ? "Saving…" : "Save hours"}
        </Button>
        {isChanged && !isSaving ? (
          <p className="text-[0.8125rem] text-muted-foreground">
            You have unsaved changes
          </p>
        ) : null}
      </div>
    </form>
  )
}
