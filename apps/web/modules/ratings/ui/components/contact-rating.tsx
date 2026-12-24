"use client"

import { useQuery } from "convex/react"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@workspace/ui/components/accordion"

import { RATING_LABEL, RatingFace } from "./rating-face"

/** What this customer said about the chat, beside it. Nothing until they do. */
export const ContactRating = ({
  conversationId,
}: {
  conversationId: Id<"conversations"> | null
}) => {
  const rating = useQuery(
    api.private.ratings.getForConversation,
    conversationId ? { conversationId } : "skip"
  )

  if (!rating) {
    return null
  }

  return (
    <AccordionItem
      className="border-b border-[var(--console-hairline-soft)]"
      value="rating"
    >
      <AccordionTrigger className="px-4 py-3 text-xs font-medium text-muted-foreground hover:bg-muted/30 hover:no-underline">
        How it went for them
      </AccordionTrigger>
      <AccordionContent className="px-4 pt-0 pb-3.5 text-xs">
        <p className="mb-0! flex items-center gap-1.5 font-semibold">
          <RatingFace score={rating.score} />
          <span>{RATING_LABEL[rating.score]}</span>
        </p>
        {rating.comment ? (
          <p
            className="mt-1.5 mb-0! leading-relaxed break-words whitespace-pre-line"
            translate="no"
          >
            {rating.comment}
          </p>
        ) : null}
        <p className="mt-1.5 text-muted-foreground">
          {rating.answeredBy === "team"
            ? "Your team answered this chat"
            : "The assistant answered this chat"}
        </p>
      </AccordionContent>
    </AccordionItem>
  )
}
