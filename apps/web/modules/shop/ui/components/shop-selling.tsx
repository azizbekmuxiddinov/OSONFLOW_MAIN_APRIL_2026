"use client"

import { useState } from "react"
import Link from "next/link"
import { useAction, useMutation, useQuery } from "convex/react"
import { CheckIcon, CopyIcon } from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"
import { Switch } from "@workspace/ui/components/switch"

import { copyTextToClipboard } from "@/lib/clipboard"

import { errorText } from "../../lib/money"

const TEXT = "text-[0.8125rem] leading-relaxed text-muted-foreground"
const LINK =
  "font-medium text-[var(--brand-ink)] underline-offset-3 hover:underline"

const CopyLink = ({ url }: { url: string }) => {
  const [isCopied, setIsCopied] = useState(false)

  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <a
        className={`${LINK} text-[0.8125rem] break-all`}
        href={url}
        rel="noreferrer"
        target="_blank"
        translate="no"
      >
        {url.replace("https://", "")}
      </a>
      <Button
        onClick={async () => {
          if (await copyTextToClipboard(url)) {
            setIsCopied(true)
            window.setTimeout(() => setIsCopied(false), 2000)
          } else {
            toast.error("Couldn't copy the link")
          }
        }}
        size="sm"
        variant="ghost"
      >
        {isCopied ? (
          <CheckIcon data-icon="inline-start" />
        ) : (
          <CopyIcon data-icon="inline-start" />
        )}
        <span aria-live="polite">{isCopied ? "Copied" : "Copy link"}</span>
      </Button>
    </span>
  )
}

/**
 * A link that opens the shop straight away exists only once the owner has
 * told @BotFather about it; Telegram gives no way to do that for them.
 */
const DirectLink = ({ bot, url }: { bot: string; url: string }) => {
  const check = useAction(api.private.shopPage.checkDirectLink)
  const [isOpen, setIsOpen] = useState(false)
  const [isChecking, setIsChecking] = useState(false)

  if (!isOpen) {
    return (
      <Button
        className="-ml-2.5"
        onClick={() => setIsOpen(true)}
        size="sm"
        variant="ghost"
      >
        Get a link that opens the shop at once
      </Button>
    )
  }

  return (
    <div className="mt-2 max-w-[60ch] space-y-3">
      <ol className={`${TEXT} list-decimal space-y-1.5 pl-5`}>
        <li>Open @BotFather in Telegram, send /mybots and choose your bot.</li>
        <li>Press Bot Settings, then Configure Mini App, then Enable.</li>
        <li>
          Send this address when it asks for one.
          <CopyLink url={url} />
        </li>
      </ol>
      <Button
        disabled={isChecking}
        onClick={async () => {
          setIsChecking(true)

          try {
            if (!(await check({}))) {
              toast.error(`Telegram doesn't show it yet for @${bot}.`)
            }
          } catch (error) {
            toast.error(errorText(error, "Couldn't check. Try again."))
          } finally {
            setIsChecking(false)
          }
        }}
        size="sm"
        variant="secondary"
      >
        {isChecking ? "Checking…" : "Done, check it"}
      </Button>
    </div>
  )
}

/** Under an open shop page: where its customers can order. */
export const ShopSelling = () => {
  const selling = useQuery(api.private.shopPage.getSelling, {})
  const setOrdersOnPage = useMutation(api.private.shopPage.setOrdersOnPage)
  const setTelegramShop = useAction(api.private.shopPage.setTelegramShop)
  const [isSwitching, setIsSwitching] = useState(false)

  if (!selling) {
    return null
  }

  const { telegram } = selling
  const bot = telegram.botUsername
  const isOn = telegram.isConnected && telegram.isOn

  return (
    <>
      <div className="flex w-full items-start gap-5 border-t border-[var(--console-hairline-soft)] pt-4">
        <Switch
          aria-label="Take orders on the page"
          checked={selling.ordersOnPage}
          disabled={!selling.takesOrders}
          onCheckedChange={(isOn) =>
            void setOrdersOnPage({ isOn }).catch((error: unknown) =>
              toast.error(errorText(error, "Couldn't save. Try again."))
            )
          }
        />
        <div className="min-w-0 flex-1">
          <h3 className="text-[0.9375rem] leading-snug font-semibold">
            Take orders on the page
          </h3>
          <p className={`mt-0.5 ${TEXT}`}>
            {!selling.takesOrders
              ? "Switch on selling first, then customers can order here too."
              : selling.ordersOnPage
                ? "Customers fill a cart and order without writing to you. Orders arrive as usual."
                : "Customers only look here and order in chat."}
          </p>
        </div>
      </div>

      <div className="flex w-full items-start gap-5 border-t border-[var(--console-hairline-soft)] pt-4">
        <Switch
          aria-label="Open your shop inside Telegram"
          checked={isOn}
          disabled={!telegram.isConnected || isSwitching}
          onCheckedChange={async (next) => {
            setIsSwitching(true)

            try {
              await setTelegramShop({ isOn: next })
            } catch (error) {
              toast.error(errorText(error, "Couldn't save. Try again."))
            } finally {
              setIsSwitching(false)
            }
          }}
        />
        <div className="min-w-0 flex-1">
          <h3 className="text-[0.9375rem] leading-snug font-semibold">
            Open your shop inside Telegram
          </h3>
          {!telegram.isConnected ? (
            <p className={`mt-0.5 ${TEXT}`}>
              <span>Your Telegram bot is not connected yet.</span>{" "}
              <Link className={LINK} href="/integrations">
                Connect the bot
              </Link>
            </p>
          ) : (
            <>
              <p className={`mt-0.5 ${TEXT}`}>
                {isOn
                  ? "Your bot now has a shop button next to the message box."
                  : "Your bot gets a shop button. Customers choose and order without leaving Telegram."}
              </p>
              {isOn && telegram.error ? (
                <p className="mt-1 text-[0.8125rem] font-medium text-destructive">
                  {
                    "Telegram didn't accept the shop button. Try again in a minute, or connect the bot again."
                  }
                </p>
              ) : null}
              {isOn && telegram.isApplied && bot ? (
                <div className="mt-1">
                  <CopyLink
                    url={`https://t.me/${bot}${telegram.hasDirectLink ? "?startapp" : ""}`}
                  />
                  {!telegram.hasDirectLink && telegram.url ? (
                    <DirectLink bot={bot} url={telegram.url} />
                  ) : null}
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </>
  )
}
