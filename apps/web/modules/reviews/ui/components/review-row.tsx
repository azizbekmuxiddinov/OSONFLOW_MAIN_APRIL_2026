"use client"

import { useState } from "react"
import Link from "next/link"
import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { Textarea } from "@workspace/ui/components/textarea"

import { errorText } from "@/modules/shop/lib/money"
import { dayOf, useDayLabel } from "@/modules/shop/lib/promo-date"

import { Stars } from "./stars"

type Overview = FunctionReturnType<typeof api.private.reviews.getOverview>
export type OwnerReview = Overview["waiting"][number]

const REASONS = [
  { reason: "spam", label: "It is advertising or spam" },
  { reason: "insult", label: "It insults someone" },
  {
    reason: "personal",
    label: "It has a phone, an address or other private details",
  },
] as const

const HIDDEN_WORDS = {
  spam: "Hidden as spam. Its stars don't count.",
  insult: "Hidden as an insult. Its stars don't count.",
  personal: "Hidden for private details. Its stars still count.",
}

const AnswerForm = ({
  review,
  onClose,
}: {
  review: OwnerReview
  onClose: () => void
}) => {
  const answer = useMutation(api.private.reviews.answer)
  const [text, setText] = useState(review.answer ?? "")
  const [isSaving, setIsSaving] = useState(false)

  const save = async () => {
    setIsSaving(true)

    try {
      await answer({
        reviewId: review._id,
        changedAt: review.changedAt,
        text,
      })
      onClose()
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
      setIsSaving(false)
    }
  }

  return (
    <form
      className="mt-4"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <label
        className="text-[0.9375rem] font-medium"
        htmlFor={`answer-${review._id}`}
      >
        Your answer, everyone will see it
      </label>
      <Textarea
        autoFocus
        className="mt-2"
        id={`answer-${review._id}`}
        maxLength={600}
        onChange={(event) => setText(event.target.value)}
        rows={3}
        value={text}
      />
      <div className="mt-3 flex gap-2">
        <Button
          disabled={isSaving || (!text.trim() && !review.answer)}
          type="submit"
        >
          Save
        </Button>
        <Button onClick={onClose} type="button" variant="ghost">
          Cancel
        </Button>
      </div>
    </form>
  )
}

/** One review: the customer's own words, and what the shop can do about them. */
export const ReviewRow = ({ review }: { review: OwnerReview }) => {
  const publish = useMutation(api.private.reviews.publish)
  const hide = useMutation(api.private.reviews.hide)
  const dayLabel = useDayLabel()
  const [today] = useState(() => dayOf(Date.now()))
  const [isAnswering, setIsAnswering] = useState(false)
  const { order, status } = review
  const hasWords = Boolean(review.text) || review.photos.length > 0
  const version = { reviewId: review._id, changedAt: review.changedAt }

  const run = (change: Promise<unknown>, done: string) =>
    change
      .then(() => toast.success(done))
      .catch((error: unknown) =>
        toast.error(errorText(error, "Couldn't save. Try again."))
      )

  return (
    <li className="reviews-row px-5 py-5 sm:px-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Stars count={review.stars} />
        <h3 className="min-w-0 font-semibold break-words" translate="no">
          {review.option
            ? `${review.productName}, ${review.option}`
            : review.productName}
        </h3>
      </div>
      {review.text ? (
        <p className="reviews-said" translate="no">
          {review.text}
        </p>
      ) : null}
      {review.photos.length > 0 ? (
        <ul className="mt-3 flex gap-2">
          {review.photos.map((photo, index) => (
            <li key={photo}>
              <a
                className="block rounded-[14px]"
                href={photo}
                rel="noreferrer"
                target="_blank"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  alt={`Photo ${index + 1}`}
                  className="size-24 rounded-[14px] bg-muted object-cover"
                  loading="lazy"
                  src={photo}
                />
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-3 text-[0.8125rem] leading-relaxed text-muted-foreground">
        <span translate="no">{review.shownName}</span>
        {" · "}
        <span>{dayLabel(dayOf(review.writtenAt), today)}</span>
        {order ? (
          <>
            {" · "}
            <Link
              className="underline underline-offset-2"
              href={`/conversations/${order.conversationId}`}
            >
              {`Order №${order.number}, open the chat`}
            </Link>
          </>
        ) : null}
      </p>
      {status === "hidden" && review.hiddenReason ? (
        <p className="mt-2 text-[0.9375rem]">
          {HIDDEN_WORDS[review.hiddenReason]}
        </p>
      ) : null}
      {review.stars <= 2 && order ? (
        <p className="mt-2 text-[0.9375rem]">
          <span translate="no">{order.customerName}</span>
          {": "}
          <a
            className="underline underline-offset-2"
            href={`tel:${order.phone}`}
            translate="no"
          >
            {order.phone}
          </a>
        </p>
      ) : null}
      {review.answer && !isAnswering ? (
        <div className="mt-3 rounded-[18px] bg-muted px-4 py-3">
          <p className="text-[0.8125rem] text-muted-foreground">
            What you answered
          </p>
          <p className="break-words whitespace-pre-line" translate="no">
            {review.answer}
          </p>
        </div>
      ) : null}
      {isAnswering ? (
        <AnswerForm onClose={() => setIsAnswering(false)} review={review} />
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          {status !== "published" ? (
            <Button
              onClick={() =>
                void run(publish(version), "Now everyone can see it")
              }
              size="sm"
              variant="secondary"
            >
              Show to everyone
            </Button>
          ) : null}
          <Button
            onClick={() => setIsAnswering(true)}
            size="sm"
            variant={status === "published" ? "secondary" : "ghost"}
          >
            {review.answer ? "Change the answer" : "Write an answer"}
          </Button>
          {status !== "hidden" && hasWords ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="ghost">
                  Hide it
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="max-w-80">
                <DropdownMenuLabel>What is wrong with it?</DropdownMenuLabel>
                {REASONS.map(({ reason, label }) => (
                  <DropdownMenuItem
                    className="py-2 text-[0.9375rem]"
                    key={reason}
                    onSelect={() =>
                      void run(
                        hide({ ...version, reason }),
                        "Nobody sees it now"
                      )
                    }
                  >
                    {label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      )}
    </li>
  )
}
