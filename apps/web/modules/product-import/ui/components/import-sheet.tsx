"use client"

import { useEffect, useRef, useState } from "react"
import { useQuery } from "convex/react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog"
import { Button } from "@workspace/ui/components/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { Spinner } from "@workspace/ui/components/spinner"

import { ProductPhoto } from "@/modules/shop/ui/components/shop-parts"

import { usePhotoImport } from "../../hooks/use-photo-import"
import { needsOf } from "../../lib/drafts"
import { ChannelSummary } from "./channel-summary"
import { DraftRow } from "./draft-row"
import { PhotoSource } from "./photo-source"

/**
 * What to open with. A channel that is named is read at once; "waiting" are the
 * new posts of it that were found while nobody was looking.
 */
export type ImportStart =
  | { from: "photos" }
  | { from: "channel"; channel?: string }
  | { from: "waiting"; channel: string }

/** Photos in at the top, a list to check, and one button to add it all. */
export const ImportSheet = ({
  start = { from: "photos" },
  onClose,
}: {
  start?: ImportStart
  onClose: () => void
}) => {
  const shop = useQuery(api.private.products.getShop, {})
  const work = usePhotoImport()
  const [isLeaving, setIsLeaving] = useState(false)

  const { drafts, left, progress, problem } = work
  const isChannel = start.from !== "photos"

  const hasStarted = useRef(false)
  useEffect(() => {
    if (hasStarted.current || start.from === "photos" || !start.channel) {
      return
    }

    hasStarted.current = true
    void (start.from === "waiting"
      ? work.addWaiting(start.channel)
      : work.addChannel(start.channel))
  })

  const needs = needsOf(
    drafts,
    (shop?.products ?? []).map((product) => product.name)
  )
  const ready = drafts.filter((draft) => !needs.get(draft.id))
  const waiting = drafts.length - ready.length
  const photoUrl = (id: string) =>
    work.photos.find((photo) => photo.id === id)?.url

  const close = () => {
    if (drafts.length || progress || work.isReadingChannel) {
      setIsLeaving(true)
    } else {
      onClose()
    }
  }

  const save = async () => {
    const added = await work.addAll(ready)

    if (added) {
      toast.success(added === 1 ? "1 product added" : `${added} products added`)
    }

    if (added === drafts.length && !left.length) {
      onClose()
    }
  }

  return (
    <Sheet onOpenChange={(open) => !open && close()} open>
      <SheetContent className="gap-0 p-0 sm:max-w-[560px]!" side="right">
        <SheetHeader className="px-5 pt-5 pb-3">
          <SheetTitle className="text-[1.1875rem] tracking-[-0.02em]">
            {isChannel ? "Add from your Telegram channel" : "Add from photos"}
          </SheetTitle>
          <SheetDescription>
            {isChannel
              ? "Check each one before you add it. The price is taken only where the post says it plainly."
              : "We write the name and description. The price is taken only if it is written on the photo or in the post."}
          </SheetDescription>
        </SheetHeader>

        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
        >
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-3">
            {drafts.length ? (
              <ul>
                {drafts.map((draft, index) => (
                  <DraftRow
                    disabled={work.isSaving}
                    draft={draft}
                    isFirst={index === 0}
                    key={draft.id}
                    needs={needs.get(draft.id) ?? null}
                    onChange={(next) => work.change(draft.id, next)}
                    onJoinAbove={() => work.joinAbove(draft.id)}
                    onMainPhoto={(id) => work.setMainPhoto(draft.id, id)}
                    onRemove={() => work.remove(draft.id)}
                    onSplitOff={() => work.splitOff(draft.id)}
                    photoUrl={photoUrl}
                  />
                ))}
              </ul>
            ) : null}

            {work.isReadingChannel ? (
              <p
                aria-live="polite"
                className="flex items-center gap-2.5 py-3 text-sm"
              >
                <Spinner className="size-4" />
                <span>
                  {!progress
                    ? "Reading the posts"
                    : progress.done < progress.total
                      ? `Getting the photos: ${progress.done} of ${progress.total}`
                      : "Looking at the photos"}
                </span>
              </p>
            ) : progress ? (
              <p
                aria-live="polite"
                className="flex items-center gap-2.5 py-3 text-sm"
              >
                <Spinner className="size-4" />
                <span>
                  {progress.total === 1
                    ? "Looking at 1 photo"
                    : progress.done
                      ? `Looked at ${progress.done} of ${progress.total} photos`
                      : `Looking at ${progress.total} photos`}
                </span>
              </p>
            ) : null}

            {work.channelNote ? (
              <p className="text-sm leading-relaxed text-destructive">
                {work.channelNote}
              </p>
            ) : null}

            {work.channel && !work.isReadingChannel ? (
              <ChannelSummary
                hasDrafts={drafts.length > 0}
                onOlder={
                  work.isSaving
                    ? undefined
                    : () => void work.addChannel(work.channel!.channel)
                }
                work={work.channel}
              />
            ) : null}

            {left.length && !progress ? (
              <div className="rounded-[16px] bg-muted p-4">
                <p className="text-sm font-medium">
                  {problem ?? "We found nothing to sell on these photos"}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {left.map((id) => (
                    <ProductPhoto
                      className="size-12 bg-card"
                      key={id}
                      url={photoUrl(id)}
                    />
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {problem ? (
                    <Button
                      onClick={work.readAgain}
                      size="sm"
                      type="button"
                      variant="secondary"
                    >
                      Try again
                    </Button>
                  ) : null}
                  <Button
                    onClick={work.fillInByHand}
                    size="sm"
                    type="button"
                    variant="secondary"
                  >
                    Fill them in myself
                  </Button>
                  <Button
                    onClick={work.dismissLeft}
                    size="sm"
                    type="button"
                    variant="ghost"
                  >
                    Leave them out
                  </Button>
                </div>
              </div>
            ) : null}

            {work.unopened ? (
              <p className="text-sm text-destructive">
                {work.unopened === 1
                  ? "1 photo couldn't be opened. Try a JPG or PNG."
                  : `${work.unopened} photos couldn't be opened. Try JPG or PNG.`}
              </p>
            ) : null}

            {progress ||
            work.isReadingChannel ||
            work.isSaving ||
            work.room <= 0 ||
            (isChannel && (work.channel || drafts.length > 0)) ? null : (
              <PhotoSource
                isChannel={isChannel}
                onChannel={(name) => void work.addChannel(name)}
                isFirst={work.photos.length === 0}
                onFiles={(files) => void work.addFiles(files)}
                onPosts={(ids) => void work.addPosts(ids)}
                room={work.room}
              />
            )}
          </div>

          <div className="border-t border-[var(--console-hairline-soft)] px-5 py-4">
            {waiting && !work.isSaving ? (
              <p className="mb-3 text-[0.8125rem] leading-snug text-muted-foreground">
                {waiting === 1
                  ? "1 product isn't ready yet. It stays here until you fill it in."
                  : `${waiting} products aren't ready yet. They stay here until you fill them in.`}
              </p>
            ) : null}
            <div className="flex items-center gap-2">
              <Button
                disabled={
                  work.isSaving ||
                  work.isReadingChannel ||
                  progress !== null ||
                  ready.length === 0
                }
                type="submit"
              >
                {work.isSaving
                  ? "Adding…"
                  : ready.length > 1
                    ? `Add ${ready.length} products`
                    : "Add product"}
              </Button>
              <Button
                disabled={work.isSaving}
                onClick={close}
                type="button"
                variant="ghost"
              >
                Cancel
              </Button>
            </div>
          </div>
        </form>

        <AlertDialog onOpenChange={setIsLeaving} open={isLeaving}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Leave without adding them?</AlertDialogTitle>
              <AlertDialogDescription>
                {isChannel
                  ? "The channel can be read again any time."
                  : "What was read from the photos is not kept."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Stay here</AlertDialogCancel>
              <AlertDialogAction onClick={onClose} variant="destructive">
                Leave
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
  )
}
