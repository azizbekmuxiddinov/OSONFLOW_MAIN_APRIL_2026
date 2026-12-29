"use client"

import { XIcon } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { cn } from "@workspace/ui/lib/utils"

import {
  NumberInput,
  ProductPhoto,
} from "@/modules/shop/ui/components/shop-parts"

import type { Draft, DraftNeeds } from "../../lib/drafts"

const NEEDS: Record<Exclude<DraftNeeds, null>, string> = {
  name: "Write what it is",
  price: "Write the price",
  other_name: "You already have this one. Rename it or take it out.",
}

/** One product as it will be added. Everything on it can be typed over. */
export const DraftRow = ({
  draft,
  needs,
  isFirst,
  photoUrl,
  disabled,
  onChange,
  onRemove,
  onJoinAbove,
  onMainPhoto,
  onSplitOff,
}: {
  draft: Draft
  needs: DraftNeeds
  isFirst: boolean
  photoUrl: (photoId: string) => string | undefined
  disabled: boolean
  onChange: (next: Partial<Draft>) => void
  onRemove: () => void
  onJoinAbove: () => void
  onMainPhoto: (photoId: string) => void
  onSplitOff: () => void
}) => {
  const [main, ...others] = draft.photoIds
  const note = draft.problem ?? (needs ? NEEDS[needs] : null)

  return (
    <li className="border-t border-[var(--console-hairline-soft)] py-5 first:border-t-0 first:pt-1">
      <div className="grid grid-cols-[4.5rem_minmax(0,1fr)_1.75rem] gap-x-3.5">
        <div>
          <ProductPhoto
            className="size-[4.5rem]"
            url={main && photoUrl(main)}
          />
          {others.length ? (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {others.map((photoId) => (
                <button
                  aria-label="Show this photo to customers"
                  className="rounded-[8px] outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  disabled={disabled}
                  key={photoId}
                  onClick={() => onMainPhoto(photoId)}
                  type="button"
                >
                  <ProductPhoto
                    className="size-8 rounded-[8px]"
                    url={photoUrl(photoId)}
                  />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="min-w-0 space-y-2">
          <Input
            aria-label="Name"
            className="font-semibold"
            disabled={disabled}
            maxLength={120}
            onChange={(event) => onChange({ name: event.target.value })}
            placeholder="Name"
            value={draft.name}
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <NumberInput
              aria-label="Price"
              className={cn(
                needs === "price" &&
                  "bg-[var(--wait-soft)] dark:bg-[color-mix(in_srgb,var(--wait)_16%,transparent)]"
              )}
              disabled={disabled}
              onChange={(price) => onChange({ price, priceText: undefined })}
              placeholder="Price"
              suffix="so'm"
              value={draft.price}
            />
            <Input
              aria-label="Sizes or colours"
              disabled={disabled}
              onChange={(event) => onChange({ sizes: event.target.value })}
              placeholder="Sizes: S, M, L"
              value={draft.sizes}
            />
          </div>
          {note ? (
            <p
              className={cn(
                "text-[0.8125rem] leading-snug",
                draft.problem || needs === "other_name"
                  ? "text-destructive"
                  : "font-medium"
              )}
            >
              {!draft.problem && needs === "price" && draft.priceNote
                ? `Write the price. The post says “${draft.priceNote}”`
                : note}
            </p>
          ) : draft.priceText ? (
            <p className="text-[0.8125rem] leading-snug text-muted-foreground">
              {`We read the price as “${draft.priceText}”`}
            </p>
          ) : null}
          <Input
            aria-label="Description"
            disabled={disabled}
            maxLength={1000}
            onChange={(event) => onChange({ description: event.target.value })}
            placeholder="Description"
            value={draft.description}
          />
          {isFirst && others.length === 0 ? null : (
            <div className="-ml-2.5 flex flex-wrap">
              {others.length ? (
                <Button
                  disabled={disabled}
                  onClick={onSplitOff}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  The large photo is another product
                </Button>
              ) : (
                <Button
                  disabled={disabled}
                  onClick={onJoinAbove}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  Same product as above
                </Button>
              )}
            </div>
          )}
        </div>

        <Button
          aria-label="Take it out"
          disabled={disabled}
          onClick={onRemove}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <XIcon />
        </Button>
      </div>
    </li>
  )
}
