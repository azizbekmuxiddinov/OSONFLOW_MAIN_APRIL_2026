"use client"

import { useState } from "react"
import { useAction } from "convex/react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"
import { Switch } from "@workspace/ui/components/switch"

import { ReportSection } from "@/modules/dashboard/ui/components/report"
import type { ImportStart } from "@/modules/product-import/ui/components/import-sheet"
import { errorText } from "@/modules/shop/lib/money"

import { channelProblem } from "../../lib/problems"
import { SwitchRow } from "./switch-row"

/** From the channel into the shop: by hand, and new posts by themselves. */
export const BringIn = ({
  channel,
  waiting,
  isMain,
  onImport,
}: {
  channel: { name: string; bringsPosts: boolean; readProblem: string | null }
  waiting: number
  /** The first thing to do here, while the shop has no products. */
  isMain: boolean
  onImport: (start: ImportStart) => void
}) => {
  const setBringsPosts = useAction(api.private.telegramChannel.setBringsPosts)
  const [isSaving, setIsSaving] = useState(false)

  const change = async (isOn: boolean) => {
    setIsSaving(true)

    try {
      const saved = await setBringsPosts({ isOn })
      if (!saved.ok) toast.error(channelProblem(saved.problem))
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <ReportSection
      flush
      lede="We read the posts and make a list of products with photos and prices. You check it before anything is added."
      title="Products from your channel"
    >
      {waiting ? (
        <div className="mx-5 mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-[16px] bg-[var(--wait)] px-4 py-3 text-[#15122b] sm:mx-6">
          <p className="text-[0.9375rem] font-semibold">
            {waiting === 1
              ? "1 new product is waiting for you"
              : `${waiting} new products are waiting for you`}
          </p>
          <Button
            className="bg-[#15122b] text-white hover:bg-[#15122b]/85"
            onClick={() =>
              onImport({ from: "waiting", channel: channel.name })
            }
            size="sm"
          >
            Check them
          </Button>
        </div>
      ) : null}
      <div className="px-5 pb-5 sm:px-6">
        <Button
          onClick={() => onImport({ from: "channel", channel: channel.name })}
          variant={isMain ? "default" : "secondary"}
        >
          Read the channel
        </Button>
      </div>
      <SwitchRow
        hint="We look a few times a day. New products wait here until you check them, and nothing goes on sale by itself."
        title="Look for new posts"
      >
        <Switch
          aria-label="Look for new posts"
          checked={channel.bringsPosts}
          disabled={isSaving}
          onCheckedChange={(isOn) => void change(isOn)}
        />
      </SwitchRow>
      {channel.bringsPosts && channel.readProblem ? (
        <p className="-mt-2 px-5 pb-4 text-[0.8125rem] leading-relaxed text-destructive sm:px-6">
          {channelProblem(channel.readProblem)}
        </p>
      ) : null}
    </ReportSection>
  )
}
