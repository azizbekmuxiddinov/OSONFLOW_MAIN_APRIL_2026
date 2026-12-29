"use client"

import { useEffect, useState } from "react"
import { useAction } from "convex/react"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"

import { errorText } from "@/modules/shop/lib/money"

import { PostPicture } from "./post-picture"

export type InstagramPost = {
  id: string
  caption?: string
  imageUrl?: string
  permalink?: string
}

/** The shop's own Instagram posts, newest first. */
export const PostPicker = ({
  chosen,
  onToggle,
}: {
  chosen: string[]
  onToggle: (post: InstagramPost) => void
}) => {
  const listPosts = useAction(api.private.instagramComments.listPosts)
  const [posts, setPosts] = useState<InstagramPost[]>([])
  const [next, setNext] = useState<string>()
  const [problem, setProblem] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [page, setPage] = useState<{ after?: string }>({})

  useEffect(() => {
    let isCurrent = true

    listPosts(page)
      .then((result) => {
        if (!isCurrent) return
        setPosts((current) =>
          page.after ? [...current, ...result.posts] : result.posts
        )
        setNext(result.next)
      })
      .catch((error: unknown) => {
        if (isCurrent) {
          setProblem(
            errorText(
              error,
              "Instagram didn't show your posts. Try again in a minute."
            )
          )
        }
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false)
      })

    return () => {
      isCurrent = false
    }
  }, [listPosts, page])

  const load = (after?: string) => {
    setIsLoading(true)
    setProblem(null)
    setPage({ after })
  }

  return (
    <div className="space-y-3">
      {posts.length || isLoading ? (
        <div className="grid grid-cols-4 gap-2 p-1 sm:grid-cols-5">
          {posts.map((post) => (
            <button
              aria-label={post.caption?.slice(0, 80) ?? "Instagram post"}
              aria-pressed={chosen.includes(post.id)}
              className="comments-post aspect-square"
              key={post.id}
              onClick={() => onToggle(post)}
              title={post.caption?.slice(0, 200)}
              type="button"
            >
              <PostPicture
                className="size-full rounded-none"
                url={post.imageUrl}
              />
            </button>
          ))}
          {isLoading
            ? Array.from({ length: 5 }, (_, index) => (
                <Skeleton
                  className="aspect-square rounded-[10px]"
                  key={index}
                />
              ))
            : null}
        </div>
      ) : null}
      {problem ? (
        <p className="text-sm leading-relaxed text-destructive">{problem}</p>
      ) : !isLoading && posts.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          There are no posts on this Instagram yet.
        </p>
      ) : null}
      {problem || (next && !isLoading) ? (
        <Button
          onClick={() => load(problem ? page.after : next)}
          size="sm"
          type="button"
          variant="secondary"
        >
          {problem ? "Try again" : "Show older posts"}
        </Button>
      ) : null}
    </div>
  )
}
