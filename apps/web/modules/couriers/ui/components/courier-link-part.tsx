"use client"

import { CopyIcon, SendIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"

import { copyTextToClipboard } from "@/lib/clipboard"
import { useLanguage } from "@/lib/i18n/language-provider"

import { courierLink } from "../../lib/courier-link"

/** A link that has just been made. It cannot be shown again later. */
export const CourierLinkPart = ({
  name,
  token,
}: {
  name: string
  token: string
}) => {
  const { t } = useLanguage()
  const url = courierLink(token)

  const copy = async () => {
    if (await copyTextToClipboard(url)) {
      toast.success("Link copied")
    } else {
      toast.error("Couldn't copy. Select the link and copy it yourself.")
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-[0.9375rem] leading-relaxed">
        {`Send this link to ${name}. It opens their orders for today, with no app and no password.`}
      </p>
      <Input
        aria-label="Courier's link"
        onFocus={(event) => event.target.select()}
        readOnly
        translate="no"
        value={url}
      />
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <a
            href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(t("Your orders for today"))}`}
            rel="noreferrer"
            target="_blank"
          >
            <SendIcon data-icon="inline-start" />
            Send in Telegram
          </a>
        </Button>
        <Button onClick={() => void copy()} variant="secondary">
          <CopyIcon data-icon="inline-start" />
          Copy link
        </Button>
      </div>
      <p className="text-[0.8125rem] leading-relaxed text-muted-foreground">
        Send it only to this courier: anyone with the link sees the addresses.
        We show it once. If it gets lost, make a new one.
      </p>
    </div>
  )
}
