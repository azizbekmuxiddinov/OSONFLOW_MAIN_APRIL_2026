"use client"

import { useQuery } from "convex/react"
import { useAtomValue, useSetAtom } from "jotai"
import { UserXIcon } from "lucide-react"
import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"
import { NOT_ME_COPY } from "@workspace/ui/lib/shop-window"
import {
  contactSessionIdAtomFamily,
  isNotMeOpenAtom,
  organizationIdAtom,
} from "@/modules/widget/atoms/widget-atoms"
import { useWidgetLanguage } from "../../hooks/use-widget-words"

/** Where there is no list of past chats to put it under: calls, workflows. */
export const WidgetNotMeButton = ({ className }: { className?: string }) => {
  const organizationId = useAtomValue(organizationIdAtom) ?? ""
  const contactSessionId = useAtomValue(
    contactSessionIdAtomFamily(organizationId)
  )
  const setIsOpen = useSetAtom(isNotMeOpenAtom)
  const { ask } = NOT_ME_COPY[useWidgetLanguage()]
  const details = useQuery(
    api.public.contactSessions.getDetails,
    contactSessionId ? { contactSessionId, organizationId } : "skip"
  )

  // Nobody has said who they are, so there is nobody to mistake them for.
  if (!details || details.isAnonymous) {
    return null
  }

  return (
    <Button
      aria-label={ask}
      className={className}
      onClick={() => setIsOpen(true)}
      size="icon"
      title={ask}
      type="button"
      variant="transparent"
    >
      <UserXIcon className="size-4" />
    </Button>
  )
}
