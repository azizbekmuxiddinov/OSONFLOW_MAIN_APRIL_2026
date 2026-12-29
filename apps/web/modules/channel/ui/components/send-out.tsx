"use client"

import { useState } from "react"
import Link from "next/link"
import { useAction, useMutation } from "convex/react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"
import { Label } from "@workspace/ui/components/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { Switch } from "@workspace/ui/components/switch"

import { ReportSection } from "@/modules/dashboard/ui/components/report"
import { errorText } from "@/modules/shop/lib/money"

import { useMoment } from "../../lib/when"
import { SwitchRow } from "./switch-row"

const HOURS = Array.from({ length: 15 }, (_, index) => index + 8)
const USUAL_HOUR = 18

/** Exactly what to tap in Telegram, because nobody else can do it for them. */
const LetBotIn = ({ channel, bot }: { channel: string; bot: string }) => {
  const checkPosting = useAction(api.private.telegramChannel.checkPosting)
  const [isChecking, setIsChecking] = useState(false)

  const check = async () => {
    setIsChecking(true)

    try {
      const answer = await checkPosting({})

      if (answer === "not_admin") {
        toast.error(
          "Your bot can't post there yet. Go through the steps again."
        )
      } else if (answer !== "ok") {
        toast.error("Telegram didn't answer. Try again in a minute.")
      }
    } catch (error) {
      toast.error(errorText(error, "Couldn't check. Try again."))
    } finally {
      setIsChecking(false)
    }
  }

  return (
    <div className="px-5 pb-5 sm:px-6">
      <p className="text-[0.9375rem] font-semibold">
        Let your bot post there first
      </p>
      <ol className="mt-3 max-w-[56ch] list-decimal space-y-2 pl-5 text-[0.9375rem] leading-relaxed">
        <li>{`Open @${channel} in Telegram and press its name at the top.`}</li>
        <li>Press Administrators, then Add Admin.</li>
        <li>{`Search for @${bot} and choose it.`}</li>
        <li>Leave “Post messages” on and press Done.</li>
      </ol>
      <Button
        className="mt-5"
        disabled={isChecking}
        onClick={() => void check()}
      >
        {isChecking ? "Checking…" : "Done, check it"}
      </Button>
    </div>
  )
}

const Daily = ({
  daily,
}: {
  daily: { hour: number; nextAt: number; nextProduct: string | null } | null
}) => {
  const setDaily = useMutation(api.private.telegramChannel.setDaily)
  const moment = useMoment()
  const [hour, setHour] = useState(daily?.hour ?? USUAL_HOUR)

  const save = (isOn: boolean, next: number) => {
    setHour(next)
    void setDaily({ isOn, hour: next }).catch((error: unknown) =>
      toast.error(errorText(error, "Couldn't save. Try again."))
    )
  }

  return (
    <>
      <SwitchRow
        hint="Your bot chooses the one your channel hasn't seen for the longest. The same product comes back after a week at the earliest."
        title="Post one product every day"
      >
        <Switch
          aria-label="Post one product every day"
          checked={daily !== null}
          onCheckedChange={(isOn) => save(isOn, hour)}
        />
      </SwitchRow>
      {daily ? (
        <div className="space-y-1.5 px-5 pb-5 sm:px-6">
          <Label htmlFor="daily-hour">Time</Label>
          <Select
            onValueChange={(value) => save(true, Number(value))}
            value={String(hour)}
          >
            <SelectTrigger className="w-full" id="daily-hour">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {HOURS.map((item) => (
                <SelectItem key={item} value={String(item)}>
                  {`${String(item).padStart(2, "0")}:00`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="pt-1 text-[0.8125rem] leading-relaxed text-muted-foreground">
            {daily.nextProduct ? (
              <>
                <span>{`Next, ${moment(daily.nextAt)}:`}</span>{" "}
                <span className="font-medium text-foreground" translate="no">
                  {daily.nextProduct}
                </span>
              </>
            ) : (
              "Nothing to post next time. We need a product that is on sale, has a photo and wasn't posted this week."
            )}
          </p>
        </div>
      ) : null}
    </>
  )
}

/** From the shop into the channel, once the shop's own bot may post there. */
export const SendOut = ({
  channel,
  bot,
  hasProducts,
  onPost,
}: {
  channel: {
    name: string
    canPost: boolean
    daily: { hour: number; nextAt: number; nextProduct: string | null } | null
  }
  bot: string | null
  hasProducts: boolean
  onPost: () => void
}) => (
  <ReportSection
    flush
    lede="A photo, the price, the sizes that are left and a button to order. When it sells out or the price changes, the post says so."
    title="Post your products"
  >
    {bot === null ? (
      <div className="px-5 pb-5 sm:px-6">
        <p className="max-w-[56ch] text-[0.9375rem] leading-relaxed">
          Your shop&apos;s own Telegram bot does the posting, and it is not
          connected yet.
        </p>
        <Button asChild className="mt-4" variant="secondary">
          <Link href="/integrations">Connect the bot</Link>
        </Button>
      </div>
    ) : !channel.canPost ? (
      <LetBotIn bot={bot} channel={channel.name} />
    ) : (
      <>
        <div className="px-5 pb-5 sm:px-6">
          {hasProducts ? (
            <Button onClick={onPost}>Post a product</Button>
          ) : (
            <p className="text-[0.9375rem] text-muted-foreground">
              Add products first, then post them here.
            </p>
          )}
        </div>
        <Daily daily={channel.daily} key={channel.name} />
      </>
    )}
  </ReportSection>
)
