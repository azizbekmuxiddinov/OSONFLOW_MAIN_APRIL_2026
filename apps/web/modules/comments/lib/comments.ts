import type { FunctionReturnType } from "convex/server"

import type { api } from "@workspace/backend/_generated/api"
import {
  directMessage,
  speechOfComment,
} from "@workspace/backend/lib/commentRules"

export type CommentsPage = FunctionReturnType<
  typeof api.private.instagramComments.getPage
>
export type CommentRule = CommentsPage["rules"][number]
export type RecentComment = CommentsPage["recent"][number]

/** What this rule would write to Direct right now, or null for nothing. */
export const messageFor = (
  rule: Pick<CommentRule, "product" | "message"> & {
    post: { caption?: string } | null
  },
  comment: string,
  page: Pick<CommentsPage, "greeting" | "takesOrders">
) =>
  directMessage({
    product: rule.product,
    message: rule.message,
    speech: speechOfComment(comment, [rule.post?.caption ?? "", page.greeting]),
    takesOrders: page.takesOrders,
  })

/** A comment this rule answers, to show what it does. */
export const exampleComment = (
  rule: Pick<CommentRule, "anyComment" | "asksPrice" | "words">
) =>
  rule.asksPrice || rule.anyComment ? "narxi?" : (rule.words[0] ?? "narxi?")

export const parseWords = (text: string) =>
  text
    .split(/[,;\n]+/)
    .map((word) => word.trim())
    .filter(Boolean)
