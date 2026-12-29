"use client"

import { useState } from "react"
import { useAction } from "convex/react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"

import { errorText } from "@/modules/shop/lib/money"
import { FormField } from "@/modules/shop/ui/components/shop-parts"

import { channelProblem } from "../../lib/problems"

/** The channel's name, kept only once Telegram has shown us that channel. */
export const ChannelForm = ({
  name = "",
  onCancel,
  onSaved,
}: {
  name?: string
  onCancel?: () => void
  onSaved?: () => void
}) => {
  const saveChannel = useAction(api.private.telegramChannel.saveChannel)
  const [typed, setTyped] = useState(name && `@${name}`)
  const [problem, setProblem] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const save = async () => {
    setProblem(null)
    setIsSaving(true)

    try {
      const saved = await saveChannel({ channel: typed })

      if (saved.ok) {
        onSaved?.()
      } else {
        setProblem(channelProblem(saved.problem))
      }
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form
      className="max-w-[26rem] space-y-4"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <FormField id="channel-name" label="Your channel">
        <Input
          aria-describedby={problem ? "channel-problem" : undefined}
          aria-invalid={problem !== null}
          autoCapitalize="none"
          autoComplete="off"
          id="channel-name"
          maxLength={200}
          onChange={(event) => setTyped(event.target.value)}
          placeholder="@yourshop"
          spellCheck={false}
          value={typed}
        />
      </FormField>
      {problem ? (
        <p
          className="text-[0.8125rem] leading-relaxed text-destructive"
          id="channel-problem"
          role="alert"
        >
          {problem}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button disabled={isSaving || !typed.trim()} type="submit">
          {isSaving ? "Looking for it…" : "Continue"}
        </Button>
        {onCancel ? (
          <Button onClick={onCancel} type="button" variant="ghost">
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  )
}
