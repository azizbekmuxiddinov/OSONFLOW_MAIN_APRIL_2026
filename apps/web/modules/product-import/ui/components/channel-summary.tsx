"use client"

import { Button } from "@workspace/ui/components/button"

import type { ChannelWork } from "../../hooks/use-photo-import"

/** What was left out of the list, so that nothing goes missing quietly. */
export const ChannelSummary = ({
  work,
  hasDrafts,
  onOlder,
}: {
  work: ChannelWork
  hasDrafts: boolean
  onOlder?: () => void
}) => {
  const { sold, several, other, known } = work.left
  const lines = [
    known ? `Already dealt with: ${known}` : null,
    sold ? `Sold already: ${sold}` : null,
    several ? `Several products in one post: ${several}` : null,
    other ? `Nothing to sell in them: ${other}` : null,
  ].filter((line) => line !== null)

  return (
    <div className="rounded-[16px] bg-muted p-4">
      <p className="text-sm font-medium">
        {lines.length
          ? hasDrafts
            ? "Posts we left out"
            : "No new products in these posts"
          : work.older
            ? "That's the newest part of your channel"
            : "That's the whole channel"}
      </p>
      {lines.length ? (
        <ul className="mt-1.5 space-y-0.5 text-[0.8125rem] leading-relaxed text-muted-foreground">
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : null}
      {work.older && onOlder ? (
        <Button
          className="mt-3"
          onClick={onOlder}
          size="sm"
          type="button"
          variant="secondary"
        >
          Read older posts
        </Button>
      ) : null}
    </div>
  )
}
