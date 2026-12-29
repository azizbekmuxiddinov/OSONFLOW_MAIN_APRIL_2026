"use client"

import { useState } from "react"
import { useMutation, useQuery } from "convex/react"
import { CheckIcon, CopyIcon, QrCodeIcon } from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"
import { Switch } from "@workspace/ui/components/switch"

import { copyTextToClipboard } from "@/lib/clipboard"

import { errorText } from "../../lib/money"
import { shopPageLink } from "../../lib/shop-page-link"
import { ShopPageSheet } from "./shop-page-sheet"
import { ShopQrSheet } from "./shop-qr-sheet"
import { ShopSelling } from "./shop-selling"

/** The public page with every product: on or off, its address, its QR code. */
export const ShopPageRow = () => {
  const page = useQuery(api.private.shopPage.get, {})
  const setPublished = useMutation(api.private.shopPage.setPublished)
  const [open, setOpen] = useState<"settings" | "qr" | null>(null)
  const [isCopied, setIsCopied] = useState(false)

  if (page === undefined) {
    return null
  }

  const link = page ? shopPageLink(page.slug) : null

  const copyLink = async () => {
    if (link && (await copyTextToClipboard(link.url))) {
      setIsCopied(true)
      window.setTimeout(() => setIsCopied(false), 2000)
    } else {
      toast.error("Couldn't copy the link")
    }
  }

  return (
    <>
      <section className="report-panel flex flex-wrap items-center gap-x-5 gap-y-4 px-5 py-4 sm:px-6">
        <Switch
          aria-label="Shop page"
          checked={page?.isPublished ?? false}
          onCheckedChange={(isPublished) => {
            if (!page) {
              setOpen("settings")
              return
            }

            void setPublished({ isPublished }).catch((error: unknown) =>
              toast.error(errorText(error, "Couldn't save. Try again."))
            )
          }}
        />
        <div className="min-w-[min(100%,14rem)] flex-1">
          <h2 className="text-[0.9375rem] leading-snug font-semibold">
            {page?.isPublished ? "Your shop page is open" : "Shop page is off"}
          </h2>
          {page?.isPublished && link ? (
            <a
              className="mt-0.5 inline-block text-[0.8125rem] leading-relaxed break-all text-[var(--brand-ink)] underline-offset-3 hover:underline"
              href={link.url}
              rel="noreferrer"
              target="_blank"
              translate="no"
            >
              {link.label}
            </a>
          ) : (
            <p className="mt-0.5 text-[0.8125rem] leading-relaxed text-muted-foreground">
              One link with all your products, for Telegram and Instagram.
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {page?.isPublished ? (
            <>
              <Button
                onClick={() => void copyLink()}
                size="sm"
                variant="secondary"
              >
                {isCopied ? (
                  <CheckIcon data-icon="inline-start" />
                ) : (
                  <CopyIcon data-icon="inline-start" />
                )}
                <span aria-live="polite">
                  {isCopied ? "Copied" : "Copy link"}
                </span>
              </Button>
              <Button
                onClick={() => setOpen("qr")}
                size="sm"
                variant="secondary"
              >
                <QrCodeIcon data-icon="inline-start" />
                QR code
              </Button>
            </>
          ) : null}
          <Button
            onClick={() => setOpen("settings")}
            size="sm"
            variant={page?.isPublished ? "ghost" : "secondary"}
          >
            {page ? "Change address" : "Open a shop page"}
          </Button>
        </div>
        {page?.isPublished ? <ShopSelling /> : null}
      </section>

      {open === "settings" ? (
        <ShopPageSheet onClose={() => setOpen(null)} page={page} />
      ) : null}
      {open === "qr" && page && link ? (
        <ShopQrSheet
          link={link}
          name={page.name}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </>
  )
}
