"use client"

import { useState } from "react"

import { pickRule } from "@workspace/backend/lib/commentRules"

import { ReportSection } from "@/modules/dashboard/ui/components/report"

import { messageFor, type CommentsPage } from "../../lib/comments"
import { CommentPreview } from "./comment-preview"
import { PostPicture } from "./post-picture"

/** The owner plays the customer. The same code answers here and on Instagram. */
export const TryIt = ({ page }: { page: CommentsPage }) => {
  const [comment, setComment] = useState("narxi?")
  const [mediaId, setMediaId] = useState<string | null>(null)

  const posts = Array.from(
    new Map(
      page.rules.flatMap((rule) =>
        rule.post ? [[rule.post.mediaId, rule.post] as const] : []
      )
    ).values()
  )
  const post = posts.find((item) => item.mediaId === mediaId) ?? null
  const asked = { text: comment, mediaId: post?.mediaId }
  const active = comment.trim()
    ? pickRule(
        page.rules.filter((rule) => rule.isEnabled),
        asked
      )
    : null
  const rule = active ?? (comment.trim() ? pickRule(page.rules, asked) : null)
  const direct = rule ? messageFor(rule, comment, page) : null

  return (
    <ReportSection
      lede="Write a comment the way your customers do. Nothing is sent from here."
      title="Try it"
    >
      {posts.length ? (
        <div className="mb-5 flex flex-wrap gap-2.5" role="group">
          <button
            aria-label="Any post"
            aria-pressed={!post}
            className="comments-post size-14"
            onClick={() => setMediaId(null)}
            type="button"
          >
            <PostPicture isEveryPost />
          </button>
          {posts.map((item) => (
            <button
              aria-label={item.caption?.slice(0, 60) ?? "This post"}
              aria-pressed={item === post}
              className="comments-post size-14"
              key={item.mediaId}
              onClick={() => setMediaId(item.mediaId)}
              type="button"
            >
              <PostPicture url={item.imageUrl} />
            </button>
          ))}
        </div>
      ) : null}
      <input
        aria-label="Comment"
        className="comments-field mb-6"
        maxLength={300}
        onChange={(event) => setComment(event.target.value)}
        placeholder="narxi?"
        translate="no"
        value={comment}
      />
      <CommentPreview
        comment={comment}
        direct={direct}
        post={post}
        publicReply={rule?.publicReply}
        shopName={page.instagram?.username ?? "sizning_dokoningiz"}
      >
        {direct ? (
          <p className="max-w-[52ch] text-[0.875rem] leading-relaxed text-pretty text-muted-foreground">
            {active
              ? "When they answer, your assistant carries on the chat and takes the order."
              : "This is what the rule would write. It is switched off now, so nobody gets it."}
          </p>
        ) : comment.trim() ? (
          <p className="text-[0.9375rem]">
            {rule
              ? "Nothing is sent: the product in this rule is no longer on sale."
              : "No rule answers this comment, so nothing is sent."}
          </p>
        ) : null}
      </CommentPreview>
    </ReportSection>
  )
}
