"use client"

import { useMutation, useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"

import { ReportSection } from "@/modules/dashboard/ui/components/report"
import { errorText, useMoney } from "@/modules/shop/lib/money"
import { ProductPhoto } from "@/modules/shop/ui/components/shop-parts"

import { useMoment } from "../../lib/when"

type Post = FunctionReturnType<
  typeof api.private.telegramChannel.listPosts
>[number]

const whyNot = (post: Post) =>
  post.status === "lost"
    ? "Telegram didn't answer. Look in the channel before you post it again."
    : post.problem === "sold_out"
      ? "It was sold out by then, so it wasn't posted."
      : post.problem === "no_bot" ||
          /rights|not a member|chat not found|kicked|administrator/i.test(
            post.problem ?? ""
          )
        ? "Your bot wasn't allowed to post to the channel."
        : "Telegram didn't accept it. Try posting it again."

const PostRow = ({ post }: { post: Post }) => {
  const money = useMoney()
  const moment = useMoment()
  const cancel = useMutation(api.private.telegramChannel.cancel)
  const isOut = post.status === "sent" || post.status === "gone"

  return (
    <li className="shop-row grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-x-3.5 px-5 py-3 sm:px-6">
      <ProductPhoto url={post.imageUrl} />
      <div className="min-w-0">
        {post.url && post.status === "sent" ? (
          <a
            className="shop-row-open block truncate text-[0.9375rem] font-semibold"
            href={post.url}
            rel="noreferrer"
            target="_blank"
            translate="no"
          >
            {post.name}
          </a>
        ) : (
          <p
            className="truncate text-[0.9375rem] font-semibold"
            translate="no"
          >
            {post.name}
          </p>
        )}
        <p className="text-[0.8125rem] leading-snug text-muted-foreground">
          {moment(post.sendAt)}
        </p>
        {post.status === "failed" || post.status === "lost" ? (
          <p className="mt-0.5 text-[0.8125rem] leading-snug">{whyNot(post)}</p>
        ) : null}
      </div>
      <div className="text-right text-[0.8125rem] leading-snug">
        {post.orders ? (
          <>
            <p className="font-semibold tabular-nums">
              {post.orders === 1 ? "1 order" : `${post.orders} orders`}
            </p>
            <p className="text-muted-foreground tabular-nums">
              {money(post.total)}
            </p>
          </>
        ) : isOut ? (
          <p className="text-muted-foreground">
            {post.status === "gone"
              ? "Deleted from the channel"
              : "No orders yet"}
          </p>
        ) : post.status === "waiting" ? (
          <Button
            onClick={() =>
              void cancel({ postId: post.id }).catch((error: unknown) =>
                toast.error(errorText(error, "Couldn't save. Try again."))
              )
            }
            size="sm"
            variant="ghost"
          >
            Don&apos;t post
          </Button>
        ) : post.status === "sending" ? (
          <p className="text-muted-foreground">Sending…</p>
        ) : (
          <p className="text-muted-foreground">Not posted</p>
        )}
      </div>
    </li>
  )
}

/** Nothing at all until something was posted. */
export const PostList = () => {
  const posts = useQuery(api.private.telegramChannel.listPosts, {})

  if (!posts?.length) {
    return null
  }

  return (
    <ReportSection
      flush
      lede="An order counts for a post when the customer pressed its button and ordered within a week."
      title="What each post brought"
    >
      <ul>
        {posts.map((post) => (
          <PostRow key={post.id} post={post} />
        ))}
      </ul>
    </ReportSection>
  )
}
