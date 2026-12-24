"use client"

import Link from "next/link"
import { useQuery } from "convex/react"
import { ChevronRightIcon } from "lucide-react"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"

import { TagList } from "./customer-tags"

/** The way from a conversation to everything known about this person. */
export const ContactCustomer = ({
  conversationId,
}: {
  conversationId: Id<"conversations"> | null
}) => {
  const customer = useQuery(
    api.private.customers.getForConversation,
    conversationId ? { conversationId } : "skip"
  )

  if (!customer) {
    return null
  }

  return (
    <Link
      className="block border-b border-[var(--console-hairline-soft)] px-4 py-3 text-xs font-medium outline-none hover:bg-muted/30 focus-visible:bg-muted/50"
      href={`/customers?customer=${customer._id}`}
    >
      <span className="flex items-center justify-between gap-2">
        <span>Customer profile</span>
        <ChevronRightIcon
          aria-hidden
          className="size-3.5 text-muted-foreground"
        />
      </span>
      {customer.tags.length ? (
        <span className="mt-2 flex flex-wrap items-center gap-1.5">
          <TagList max={4} tags={customer.tags} />
        </span>
      ) : null}
    </Link>
  )
}
