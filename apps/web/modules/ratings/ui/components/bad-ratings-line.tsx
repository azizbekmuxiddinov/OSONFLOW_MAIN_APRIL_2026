"use client"

import Link from "next/link"
import { useQuery } from "convex/react"
import { ArrowRightIcon } from "lucide-react"

import { api } from "@workspace/backend/_generated/api"

import { RatingFace } from "./rating-face"

/** One line on Home when customers were unhappy this week, otherwise nothing. */
export const BadRatingsLine = () => {
  const bad = useQuery(api.private.ratings.getBadThisWeek)

  if (!bad?.count) {
    return null
  }

  return (
    <Link
      className="dash-tile flex items-center gap-3 rounded-[20px] px-5 py-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:px-6"
      href="/analytics?ratings=bad"
    >
      <RatingFace className="size-5" score="bad" />
      <span className="min-w-0 flex-1 text-[0.9375rem] leading-snug font-medium">
        {bad.count === 1
          ? "1 chat was rated bad in the last 7 days"
          : `${bad.count} chats were rated bad in the last 7 days`}
      </span>
      <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  )
}
