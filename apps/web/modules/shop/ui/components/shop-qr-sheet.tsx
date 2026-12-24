"use client"

import { useEffect, useState } from "react"
import { DownloadIcon, PrinterIcon } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"

import { useLanguage } from "@/lib/i18n/language-provider"

import { drawShopPoster, printPoster } from "../../lib/shop-poster"

export const ShopQrSheet = ({
  link,
  name,
  onClose,
}: {
  link: { url: string; label: string }
  name: string
  onClose: () => void
}) => {
  const { t } = useLanguage()
  const invitation = t("Scan to see our products")
  const [poster, setPoster] = useState<string | null>(null)

  useEffect(() => {
    let isCurrent = true

    // A canvas draws with whatever is loaded at that moment, so wait for the
    // typeface first.
    void document.fonts.ready.then(() => {
      if (isCurrent) {
        setPoster(
          drawShopPoster({
            link: link.url,
            address: link.label,
            name,
            invitation,
          })
        )
      }
    })

    return () => {
      isCurrent = false
    }
  }, [invitation, link.label, link.url, name])

  return (
    <Sheet onOpenChange={(open) => !open && onClose()} open>
      <SheetContent className="gap-0 p-0 sm:max-w-[440px]!" side="right">
        <SheetHeader className="px-5 pt-5 pb-3">
          <SheetTitle className="text-[1.1875rem] tracking-[-0.02em]">
            QR code
          </SheetTitle>
          <SheetDescription>
            Print it and put it on the counter. Customers scan it with their
            phone camera.
          </SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto bg-muted px-5 py-6">
          {poster ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              alt={link.url}
              className="max-h-full w-auto max-w-full rounded-[10px]"
              src={poster}
            />
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--console-hairline-soft)] px-5 py-4">
          <Button
            disabled={!poster}
            onClick={() => poster && printPoster(poster)}
          >
            <PrinterIcon data-icon="inline-start" />
            Print
          </Button>
          <Button asChild variant="secondary">
            <a
              aria-disabled={!poster}
              download={`${link.label.split("/").pop()}-qr.png`}
              href={poster ?? undefined}
            >
              <DownloadIcon data-icon="inline-start" />
              Download picture
            </a>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
