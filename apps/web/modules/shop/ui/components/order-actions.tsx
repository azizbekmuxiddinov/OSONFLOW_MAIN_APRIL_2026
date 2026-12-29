"use client"

import { useState } from "react"
import { useConvex } from "convex/react"
import { DownloadIcon, MessageCircleIcon } from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"

import { useLanguage } from "@/lib/i18n/language-provider"
import { errorText } from "../../lib/money"
import { buildOrdersCsv, csvSeparator, downloadCsv } from "../../lib/orders-csv"
import { OrderMessagesSheet } from "./order-messages-sheet"
import type { OrderStatus } from "./shop-parts"

/** The page's own two actions: the spreadsheet, and what customers are told. */
export const OrderActions = ({
  status,
  search,
  canDownload,
}: {
  /** What the list below is showing, which is what gets downloaded. */
  status?: OrderStatus
  search?: string
  canDownload: boolean
}) => {
  const convex = useConvex()
  const { language, t } = useLanguage()
  const [isDownloading, setIsDownloading] = useState(false)
  const [isWriting, setIsWriting] = useState(false)

  const download = async () => {
    setIsDownloading(true)

    try {
      const [orders, { couriers }] = await Promise.all([
        convex.query(api.private.orderPacking.getForExport, { status, search }),
        convex.query(api.private.couriers.getForOrders, {}),
      ])
      const names = new Map(
        couriers.map((courier) => [courier._id, courier.name])
      )

      if (orders.length) {
        downloadCsv(
          buildOrdersCsv(
            orders.map((order) => ({
              ...order,
              courier: order.courierId && names.get(order.courierId),
            })),
            t,
            csvSeparator(language)
          ),
          t("Orders").toLowerCase()
        )
      } else {
        toast.info("No orders to show.")
      }
    } catch (error) {
      toast.error(errorText(error, "Couldn't download the orders. Try again."))
    } finally {
      setIsDownloading(false)
    }
  }

  return (
    <>
      {canDownload ? (
        <Button
          disabled={isDownloading}
          onClick={() => void download()}
          variant="secondary"
        >
          <DownloadIcon data-icon="inline-start" />
          Download for Excel
        </Button>
      ) : null}
      <Button onClick={() => setIsWriting(true)} variant="secondary">
        <MessageCircleIcon data-icon="inline-start" />
        Messages to customers
      </Button>
      {isWriting ? (
        <OrderMessagesSheet onClose={() => setIsWriting(false)} />
      ) : null}
    </>
  )
}
