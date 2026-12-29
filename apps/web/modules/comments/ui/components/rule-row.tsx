"use client"

import { useMutation } from "convex/react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { PRICE_EXAMPLES } from "@workspace/backend/lib/commentRules"
import { Switch } from "@workspace/ui/components/switch"

import { errorText } from "@/modules/shop/lib/money"

import {
  exampleComment,
  messageFor,
  type CommentRule,
  type CommentsPage,
} from "../../lib/comments"
import { PostPicture } from "./post-picture"

const count = (value: number, one: string, many: (value: string) => string) =>
  value === 1 ? one : many(String(value))

/** What came of it so far, each part a whole phrase. */
const resultsOf = (rule: CommentRule) =>
  rule.answeredCount === 0
    ? ["No comments answered yet"]
    : [
        count(
          rule.answeredCount,
          "1 comment answered",
          (n) => `${n} comments answered`
        ),
        count(
          rule.wroteBackCount,
          "1 person wrote back",
          (n) => `${n} people wrote back`
        ),
        count(rule.orderCount, "1 order", (n) => `${n} orders`),
      ]

export const RuleRow = ({
  rule,
  page,
  onOpen,
}: {
  rule: CommentRule
  page: CommentsPage
  onOpen: () => void
}) => {
  const setEnabled = useMutation(api.private.instagramComments.setEnabled)
  const direct = messageFor(rule, exampleComment(rule), page)
  const isOnePost = rule.post !== null

  return (
    <li
      className="shop-row grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-x-4 px-5 py-6 sm:px-6"
      data-muted={rule.isEnabled ? undefined : ""}
    >
      <PostPicture
        className="shop-row-fade sm:row-span-2 sm:self-start"
        isEveryPost={!isOnePost}
        url={rule.post?.imageUrl}
      />
      <button
        className="shop-row-open shop-row-fade min-w-0 text-[1.0625rem] leading-snug font-semibold tracking-[-0.01em]"
        onClick={onOpen}
        type="button"
      >
        {rule.anyComment
          ? isOnePost
            ? "When anyone comments under this post,"
            : "When anyone comments under any post,"
          : isOnePost
            ? "When someone writes this under this post:"
            : "When someone writes this under any post:"}
      </button>
      <Switch
        aria-label="Answer these comments"
        checked={rule.isEnabled}
        className="relative z-10"
        disabled={!page.instagram && !rule.isEnabled}
        onCheckedChange={(isEnabled) =>
          void setEnabled({ ruleId: rule._id, isEnabled }).catch(
            (error: unknown) =>
              toast.error(errorText(error, "Couldn't save. Try again."))
          )
        }
      />
      <div className="shop-row-fade col-span-3 mt-3 min-w-0 sm:col-span-1 sm:col-start-2 sm:mt-0">
        {rule.anyComment ? null : (
          <p className="mb-3.5 flex flex-wrap gap-1.5 sm:mt-2" translate="no">
            {[
              ...(rule.asksPrice ? PRICE_EXAMPLES.slice(0, 4) : []),
              ...rule.words,
            ].map((word) => (
              <span className="comments-said" key={word}>
                {word}
              </span>
            ))}
          </p>
        )}
        <p className="text-[0.9375rem] font-medium">
          we write to them in Direct:
        </p>
        {direct ? (
          <p className="comments-direct mt-2 w-fit" translate="no">
            {direct}
          </p>
        ) : (
          <p className="mt-1 text-sm text-destructive">
            Nothing: this product is no longer on sale. Choose another one.
          </p>
        )}
        {rule.publicReply ? (
          <p className="mt-3 text-[0.875rem] leading-snug text-muted-foreground">
            <span>and answer under the comment:</span>{" "}
            <span className="text-foreground" translate="no">
              {rule.publicReply}
            </span>
          </p>
        ) : null}
        <p className="mt-4 text-[0.875rem] leading-snug text-muted-foreground tabular-nums">
          {resultsOf(rule).map((part, index) => (
            <span key={part}>
              {index ? " · " : ""}
              <span>{part}</span>
            </span>
          ))}
        </p>
      </div>
    </li>
  )
}
