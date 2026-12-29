"use client"

import { useEffect, useState } from "react"
import { useOrganization } from "@clerk/nextjs"
import { DownloadIcon, SendIcon } from "lucide-react"
import { toast } from "sonner"

import { addDays } from "@workspace/backend/lib/bookingTimes"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { Switch } from "@workspace/ui/components/switch"

import { useLanguage } from "@/lib/i18n/language-provider"
import { ReportFilter } from "@/modules/dashboard/ui/components/report"
import { FormField } from "@/modules/shop/ui/components/shop-parts"

import { drawShareCard, monthLabel } from "../../lib/share-card"
import { useTotals } from "../../lib/totals"

const firstOfMonth = (day: string) => `${day.slice(0, 8)}01`

export const ShareSheet = ({
  today,
  onClose,
}: {
  today: string
  onClose: () => void
}) => {
  const { language } = useLanguage()
  const { organization } = useOrganization()
  const thisMonth = firstOfMonth(today)
  const lastMonth = firstOfMonth(addDays(thisMonth, -1))
  const current = useTotals(thisMonth, today)
  const earlier = useTotals(lastMonth, addDays(thisMonth, -1))
  const [picked, setPicked] = useState<"this" | "last" | null>(null)
  const [typedName, setTypedName] = useState<string | null>(null)
  const [showsSum, setShowsSum] = useState(true)
  const [picture, setPicture] = useState<{ url: string; file: File }>()

  // On the first of the month there may be nothing to show yet.
  const month =
    picked ??
    (current && earlier && !current.orders && earlier.orders ? "last" : "this")
  const totals = month === "this" ? current : earlier
  const from = month === "this" ? thisMonth : lastMonth
  const shopName =
    typedName ?? current?.shopName ?? organization?.name?.trim() ?? ""
  const orders = totals?.orders ?? 0
  const total = totals?.total ?? 0

  useEffect(() => {
    let isCurrent = true
    let url: string | undefined

    if (orders === 0) {
      return
    }

    // A canvas draws with whatever is loaded at that moment, so wait for the
    // typeface first.
    void document.fonts.ready.then(() => {
      if (!isCurrent) return

      drawShareCard({
        shopName: shopName.trim(),
        month: monthLabel(from, language),
        orders,
        total: showsSum ? total : null,
        language,
      }).toBlob((blob) => {
        if (!blob || !isCurrent) return

        url = URL.createObjectURL(blob)
        setPicture({
          url,
          file: new File([blob], `osonflow-${from.slice(0, 7)}.png`, {
            type: "image/png",
          }),
        })
      }, "image/png")
    })

    return () => {
      isCurrent = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [from, language, orders, shopName, showsSum, total])

  const canSend =
    picture !== undefined &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [picture.file] })

  return (
    <Sheet onOpenChange={(open) => !open && onClose()} open>
      <SheetContent className="gap-0 p-0 sm:max-w-[460px]!" side="right">
        <SheetHeader className="px-5 pt-5 pb-3">
          <SheetTitle className="text-[1.1875rem] tracking-[-0.02em]">
            Share this month
          </SheetTitle>
          <SheetDescription>
            A picture for your Telegram group, channel or story.
          </SheetDescription>
        </SheetHeader>

        <div className="report flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pb-6">
          {earlier?.orders ? (
            <div
              aria-label="Month"
              className="flex shrink-0 gap-6"
              role="group"
            >
              <ReportFilter
                active={month === "this"}
                onClick={() => setPicked("this")}
              >
                This month
              </ReportFilter>
              <ReportFilter
                active={month === "last"}
                onClick={() => setPicked("last")}
              >
                Last month
              </ReportFilter>
            </div>
          ) : null}

          {totals && orders === 0 ? (
            <p className="text-sm leading-relaxed text-muted-foreground">
              No orders this month yet. The picture appears after the first one.
            </p>
          ) : (
            <div className="aspect-[4/5] w-full max-w-[22rem] shrink-0 self-center overflow-hidden rounded-[10px] bg-muted">
              {picture ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  alt="Your month in orders"
                  className="size-full"
                  src={picture.url}
                />
              ) : null}
            </div>
          )}

          <FormField id="share-name" label="Shop name">
            <Input
              id="share-name"
              maxLength={60}
              onChange={(event) => setTypedName(event.target.value)}
              value={shopName}
            />
          </FormField>
          <label className="flex items-center justify-between gap-6">
            <span>
              <span className="block text-sm font-medium">Show the sum</span>
              <span className="mt-0.5 block text-[0.8125rem] leading-snug text-muted-foreground">
                Off: only the number of orders is on the picture.
              </span>
            </span>
            <Switch checked={showsSum} onCheckedChange={setShowsSum} />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--console-hairline-soft)] px-5 py-4">
          <Button asChild={orders > 0 && !!picture} disabled={!orders}>
            {orders > 0 && picture ? (
              <a download={picture.file.name} href={picture.url}>
                <DownloadIcon data-icon="inline-start" />
                Download picture
              </a>
            ) : (
              <>
                <DownloadIcon data-icon="inline-start" />
                Download picture
              </>
            )}
          </Button>
          {canSend && orders > 0 ? (
            <Button
              onClick={() =>
                void navigator
                  .share({ files: [picture.file] })
                  .catch((error: unknown) => {
                    // Closing the phone's own share menu is not a failure.
                    if ((error as Error)?.name !== "AbortError") {
                      toast.error("Couldn't share it. Download it instead.")
                    }
                  })
              }
              variant="secondary"
            >
              <SendIcon data-icon="inline-start" />
              Send
            </Button>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  )
}
