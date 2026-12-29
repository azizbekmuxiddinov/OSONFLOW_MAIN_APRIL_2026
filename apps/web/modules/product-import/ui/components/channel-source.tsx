"use client"

import { useState } from "react"
import { useQuery } from "convex/react"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"

import { FormField } from "@/modules/shop/ui/components/shop-parts"

/** The name of a channel. It sits in the sheet's form, so Enter is caught here. */
export const ChannelSource = ({
  onRead,
  onBack,
}: {
  onRead: (name: string) => void
  onBack?: () => void
}) => {
  const saved = useQuery(api.private.telegramChannel.get, {})?.channel?.name
  const [typed, setTyped] = useState<string | null>(null)
  const name = typed ?? (saved ? `@${saved}` : "")
  const read = () => {
    if (name.trim()) onRead(name.trim())
  }

  return (
    <div className="space-y-4">
      <FormField
        hint="It has to be public: anyone can open it by its link."
        id="import-channel"
        label="Your channel"
      >
        <Input
          autoCapitalize="none"
          autoComplete="off"
          id="import-channel"
          maxLength={200}
          onChange={(event) => setTyped(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault()
              read()
            }
          }}
          placeholder="@yourshop"
          spellCheck={false}
          value={name}
        />
      </FormField>
      <div className="flex flex-wrap gap-2">
        <Button disabled={!name.trim()} onClick={read} type="button">
          Read the channel
        </Button>
        {onBack ? (
          <Button onClick={onBack} type="button" variant="ghost">
            Back
          </Button>
        ) : null}
      </div>
    </div>
  )
}
