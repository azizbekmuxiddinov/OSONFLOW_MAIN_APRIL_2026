"use client"

import { useEffect, useState } from "react"

import { useLanguage } from "@/lib/i18n/language-provider"
import { appPath } from "@/lib/urls"
import { Btn } from "@/modules/marketing/ui/components/site/parts"

import type { Preview } from "../../lib/api"
import { readAsk } from "../../lib/ask-message"
import { PreviewChat } from "./preview-chat"

const HOUR_MS = 60 * 60 * 1000

/** The shop in a phone, a chat about its goods, and one way on. */
export const PreviewResult = ({
  preview,
  token,
  onAgain,
}: {
  preview: Preview
  token: string
  onAgain: () => void
}) => {
  const { language } = useLanguage()
  const [asked, setAsked] = useState<{ text: string; at: number } | null>(null)
  const [hours] = useState(() =>
    Math.max(1, Math.round((preview.expiresAt - Date.now()) / HOUR_MS))
  )
  const { isExample, isClaimed, title } = preview

  useEffect(() => {
    const listen = (event: MessageEvent) => {
      const text = readAsk(event)
      if (text !== null) setAsked({ text, at: Date.now() })
    }
    window.addEventListener("message", listen)

    return () => window.removeEventListener("message", listen)
  }, [])

  const open = isExample
    ? { href: appPath("/sign-up"), label: "Start free" }
    : isClaimed
      ? { href: appPath("/start"), label: "Go to your shop" }
      : {
          href: appPath(`/open-shop?t=${token}`),
          label: "Open this shop",
        }

  return (
    <section className="gx-sec">
      <div className="gx-rail sys-result">
        <div className="sys-head">
          <p className="gx-label">
            {isExample ? "An example shop" : "Preview, not open yet"}
          </p>
          <h1 translate="no">{title}</h1>
          <p>
            {isExample
              ? "The shop and its goods are invented. Yours would have your photos and your prices."
              : `${preview.found} products from the last ${preview.posts} posts of the channel.`}
          </p>
          <Btn href={open.href} tone="solid">
            {open.label}
          </Btn>
        </div>

        <div className="sys-phone">
          <iframe
            src={`/see-your-shop/shop/${token}?lang=${language}`}
            title="The shop"
          />
        </div>

        <div className="sys-open">
          {isExample ? null : (
            <p>
              You sign up, check the prices and open it when you are ready.
              Until then nobody else can see it.
            </p>
          )}
          <p>
            {isExample ? null : (
              <span>{`This preview disappears in ${hours} hours.`}</span>
            )}{" "}
            <button onClick={onAgain} type="button">
              {isExample ? "Try your own channel" : "Try another channel"}
            </button>
          </p>
        </div>

        <PreviewChat asked={asked} preview={preview} token={token}>
          <Btn href={open.href}>{open.label}</Btn>
        </PreviewChat>
      </div>
    </section>
  )
}
