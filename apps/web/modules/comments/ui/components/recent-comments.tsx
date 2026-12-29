"use client"

import { formatDistanceToNow } from "date-fns"

import { ReportSection } from "@/modules/dashboard/ui/components/report"

import type { RecentComment } from "../../lib/comments"

const REASONS: Record<NonNullable<RecentComment["reason"]>, string> = {
  already_today: "Already answered today",
  product_gone: "Not answered: the product is off sale",
  too_many: "Not answered: too many comments at once",
  reconnect: "Not sent: Instagram needs connecting again",
  no_permission: "Not sent: Instagram didn't allow it",
  refused: "Not sent: Instagram refused it",
  unsure: "Not sure it arrived",
}

const outcomeOf = (comment: RecentComment) =>
  comment.hasOrdered
    ? "Ordered"
    : comment.hasWrittenBack
      ? "Wrote back"
      : comment.status === "sending"
        ? "Sending…"
        : comment.status === "sent"
          ? "Answered in Direct"
          : REASONS[comment.reason ?? "refused"]

export const RecentComments = ({ comments }: { comments: RecentComment[] }) => (
  <ReportSection flush title="Latest Instagram comments">
    <ul>
      {comments.map((comment) => (
        <li className="shop-row px-5 py-3.5 sm:px-6" key={comment._id}>
          <p className="comments-text" translate="no">
            <span className="mr-1.5 font-semibold">
              {comment.username ?? "Instagram"}
            </span>
            {comment.commentText}
          </p>
          <p className="mt-0.5 text-[0.8125rem] leading-snug text-muted-foreground">
            <span
              className={
                comment.status === "failed" ? "text-destructive" : undefined
              }
            >
              {outcomeOf(comment)}
            </span>
            {" · "}
            <span>
              {formatDistanceToNow(comment.createdAt, { addSuffix: true })}
            </span>
          </p>
        </li>
      ))}
    </ul>
  </ReportSection>
)
