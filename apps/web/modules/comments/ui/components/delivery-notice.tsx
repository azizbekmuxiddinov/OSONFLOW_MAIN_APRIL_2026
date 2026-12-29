"use client"

import { useState } from "react"
import Link from "next/link"
import { useAction } from "convex/react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"

import { errorText } from "@/modules/shop/lib/money"

import type { CommentsPage } from "../../lib/comments"

const Notice = ({
  title,
  body,
  children,
}: {
  title: string
  body: string
  children: React.ReactNode
}) => (
  <section className="report-panel px-5 py-5 sm:px-6">
    <h2 className="flex items-baseline gap-2.5 text-[0.9375rem] leading-snug font-semibold">
      <span
        aria-hidden
        className="size-2.5 shrink-0 rounded-full bg-[var(--wait)]"
      />
      {title}
    </h2>
    <p className="mt-1.5 max-w-[62ch] text-[0.875rem] leading-relaxed text-pretty text-muted-foreground">
      {body}
    </p>
    <div className="mt-4 flex flex-wrap gap-2">{children}</div>
  </section>
)

const OpenIntegrations = ({ label }: { label: string }) => (
  <Button asChild size="sm" variant="secondary">
    <Link href="/integrations">{label}</Link>
  </Button>
)

/** Says plainly when comments are not being answered, and what to do about it. */
export const DeliveryNotice = ({ page }: { page: CommentsPage }) => {
  const checkDelivery = useAction(api.private.instagramComments.checkDelivery)
  const [isChecking, setIsChecking] = useState(false)
  const last = page.recent.find((comment) => comment.status !== "skipped")
  const isOn = page.rules.some((rule) => rule.isEnabled)

  const check = async () => {
    setIsChecking(true)

    try {
      const { isSubscribed } = await checkDelivery({})

      if (isSubscribed) {
        toast.success("Instagram now sends us your comments")
      } else {
        toast.error("Still nothing. Instagram hasn't allowed it yet.")
      }
    } catch (error) {
      toast.error(errorText(error, "Couldn't check. Try again."))
    } finally {
      setIsChecking(false)
    }
  }

  if (!page.instagram) {
    return page.rules.length ? (
      <Notice
        body="You can write rules and try them out here. They start answering once your Instagram is connected and you switch them on."
        title="Instagram isn't connected, so nobody gets a message yet"
      >
        <OpenIntegrations label="Connect Instagram" />
      </Notice>
    ) : null
  }

  if (page.delivery && !page.delivery.isSubscribed) {
    return (
      <Notice
        body="Your chats work as before. Disconnect Instagram in Integrations, connect it again and allow comments when it asks. If this message stays, Instagram hasn't approved comments for Osonflow yet, and rules won't answer until it does."
        title="Instagram isn't sending us your comments"
      >
        <Button
          disabled={isChecking}
          onClick={() => void check()}
          size="sm"
          variant="secondary"
        >
          {isChecking ? "Checking…" : "Check again"}
        </Button>
        <OpenIntegrations label="Open Integrations" />
      </Notice>
    )
  }

  if (last?.reason === "reconnect" || last?.reason === "no_permission") {
    return (
      <Notice
        body="Connect it again in Integrations and allow both messages and comments. New comments are answered from then on."
        title="Instagram stopped letting us answer"
      >
        <OpenIntegrations label="Open Integrations" />
      </Notice>
    )
  }

  if (isOn && page.delivery && !page.delivery.lastCommentAt) {
    return (
      <Notice
        body="Write one under your own post from another account. If it doesn't show up here in a minute, check that your Instagram is public. If it is, Instagram hasn't approved comments for Osonflow yet."
        title="No comment has reached us yet"
      >
        <Button
          disabled={isChecking}
          onClick={() => void check()}
          size="sm"
          variant="secondary"
        >
          {isChecking ? "Checking…" : "Check again"}
        </Button>
      </Notice>
    )
  }

  return null
}
