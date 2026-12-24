"use client"

import { useState } from "react"
import { useMutation, useQuery } from "convex/react"
import { PlusIcon, XIcon } from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"

import { errorText } from "@/modules/shop/lib/money"
import "../styles/customers.css"

const MAX_TAG_LENGTH = 24
const MAX_SUGGESTIONS = 10

export const TagList = ({ tags, max }: { tags: string[]; max?: number }) => {
  const shown = tags.slice(0, max)
  const rest = tags.length - shown.length

  return (
    <>
      {shown.map((tag) => (
        <span className="customer-tag" key={tag} translate="no">
          <span className="truncate">{tag}</span>
        </span>
      ))}
      {rest > 0 ? (
        <span className="text-xs text-muted-foreground tabular-nums">
          {`+${rest}`}
        </span>
      ) : null}
    </>
  )
}

/** The owner's own words for a customer, offering the ones already in use. */
export const TagEditor = ({
  customerId,
  tags,
}: {
  customerId: Id<"customers">
  tags: string[]
}) => {
  const addTag = useMutation(api.private.customers.addTag)
  const removeTag = useMutation(api.private.customers.removeTag)
  const known = useQuery(api.private.customers.getTags, {})
  const [isAdding, setIsAdding] = useState(false)
  const [draft, setDraft] = useState("")

  const typed = draft.trim().toLowerCase()
  const suggestions = (known ?? [])
    .filter((tag) => !tags.includes(tag) && tag.toLowerCase().includes(typed))
    .slice(0, MAX_SUGGESTIONS)

  const change = async (work: Promise<unknown>) => {
    try {
      await work
      return true
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
      return false
    }
  }

  const add = async (tag: string) => {
    if (tag.trim() && (await change(addTag({ customerId, tag })))) {
      setDraft("")
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5">
        {tags.map((tag) => (
          <span className="customer-tag" data-editable="" key={tag}>
            <span className="truncate" translate="no">
              {tag}
            </span>
            <button
              className="customer-tag-remove"
              onClick={() => void change(removeTag({ customerId, tag }))}
              type="button"
            >
              <XIcon aria-hidden className="size-3" />
              <span className="sr-only">Remove tag</span>
            </button>
          </span>
        ))}
        {isAdding ? null : (
          <Button onClick={() => setIsAdding(true)} size="sm" variant="ghost">
            <PlusIcon data-icon="inline-start" />
            Add a tag
          </Button>
        )}
      </div>

      {isAdding ? (
        <form
          className="mt-2.5"
          onSubmit={(event) => {
            event.preventDefault()
            void add(draft)
          }}
        >
          <div className="flex gap-2">
            <Input
              aria-label="New tag"
              autoFocus
              data-own-escape=""
              maxLength={MAX_TAG_LENGTH}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setDraft("")
                  setIsAdding(false)
                }
              }}
              placeholder="VIP, wholesale, regular"
              value={draft}
            />
            {typed ? (
              <Button type="submit">Add</Button>
            ) : (
              <Button
                onClick={() => setIsAdding(false)}
                type="button"
                variant="ghost"
              >
                Done
              </Button>
            )}
          </div>
          {suggestions.length ? (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <span className="mr-0.5 text-xs text-muted-foreground">
                Tags you use
              </span>
              {suggestions.map((tag) => (
                <button
                  className="customer-tag"
                  key={tag}
                  onClick={() => void add(tag)}
                  translate="no"
                  type="button"
                >
                  {tag}
                </button>
              ))}
            </div>
          ) : null}
        </form>
      ) : null}
    </div>
  )
}
