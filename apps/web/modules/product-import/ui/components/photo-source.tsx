"use client"

import { useRef, useState } from "react"
import { useQuery } from "convex/react"
import { ImagesIcon } from "lucide-react"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"

import { PostPicker } from "@/modules/comments/ui/components/post-picker"
import "@/modules/comments/ui/styles/comments.css"

import { ChannelSource } from "./channel-source"

/** Where the photos come from: this phone or computer, or the shop's Instagram. */
export const PhotoSource = ({
  room,
  isFirst,
  isChannel,
  onFiles,
  onPosts,
  onChannel,
}: {
  /** Opens on the channel instead of the photos. */
  isChannel: boolean
  onChannel: (name: string) => void
  room: number
  isFirst: boolean
  onFiles: (files: File[]) => void
  onPosts: (mediaIds: string[]) => void
}) => {
  const instagram = useQuery(api.private.instagram.getDashboard, {})
  const input = useRef<HTMLInputElement>(null)
  const [isOver, setIsOver] = useState(false)
  const [isPicking, setIsPicking] = useState(false)
  const [isNaming, setIsNaming] = useState(isChannel)
  const [chosen, setChosen] = useState<string[]>([])

  if (isNaming) {
    return (
      <ChannelSource
        onBack={isChannel ? undefined : () => setIsNaming(false)}
        onRead={onChannel}
      />
    )
  }

  if (isPicking) {
    return (
      <div className="space-y-4">
        <PostPicker
          chosen={chosen}
          onToggle={(post) =>
            setChosen((current) =>
              current.includes(post.id)
                ? current.filter((id) => id !== post.id)
                : current.length < room
                  ? [...current, post.id]
                  : current
            )
          }
        />
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={!chosen.length}
            onClick={() => {
              setIsPicking(false)
              setChosen([])
              onPosts(chosen)
            }}
            type="button"
          >
            {chosen.length === 1
              ? "Read 1 post"
              : chosen.length
                ? `Read ${chosen.length} posts`
                : "Choose posts"}
          </Button>
          <Button
            onClick={() => setIsPicking(false)}
            type="button"
            variant="ghost"
          >
            Back
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <button
        className="shop-drop"
        data-over={isOver ? "" : undefined}
        onClick={() => input.current?.click()}
        onDragLeave={() => setIsOver(false)}
        onDragOver={(event) => {
          event.preventDefault()
          setIsOver(true)
        }}
        onDrop={(event) => {
          event.preventDefault()
          setIsOver(false)
          onFiles(Array.from(event.dataTransfer.files))
        }}
        type="button"
      >
        <span className="shop-photo size-20 bg-card">
          <ImagesIcon className="size-5" strokeWidth={1.8} />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold">
            {isFirst ? "Choose photos" : "Add more photos"}
          </span>
          <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
            {isFirst
              ? "Up to 20 at once. Several photos of one product are fine."
              : `Room for ${room} more`}
          </span>
        </span>
      </button>
      <input
        accept="image/*"
        className="hidden"
        multiple
        onChange={(event) => {
          onFiles(Array.from(event.target.files ?? []))
          event.target.value = ""
        }}
        ref={input}
        type="file"
      />
      <div className="flex flex-wrap gap-2">
        {instagram?.integration?.isEnabled ? (
          <Button
            onClick={() => setIsPicking(true)}
            type="button"
            variant="secondary"
          >
            Choose from Instagram posts
          </Button>
        ) : null}
        <Button
          onClick={() => setIsNaming(true)}
          type="button"
          variant="secondary"
        >
          Read a Telegram channel
        </Button>
      </div>
    </div>
  )
}
