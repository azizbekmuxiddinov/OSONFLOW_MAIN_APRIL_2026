"use client"

import { useState } from "react"
import Link from "next/link"
import { useMutation, useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"

import { errorText } from "@/modules/shop/lib/money"

type PairIdea = FunctionReturnType<
  typeof api.private.loyalty.getPairIdeas
>[number]

const IdeaRow = ({ idea }: { idea: PairIdea }) => {
  const accept = useMutation(api.private.loyalty.acceptPair)
  const [isSaving, setIsSaving] = useState(false)

  const take = async () => {
    setIsSaving(true)

    try {
      await accept({ productId: idea.productId, withId: idea.withId })
      toast.success("Your assistant will suggest them together")
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
      setIsSaving(false)
    }
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[var(--console-hairline-soft)] py-3.5">
      <div className="min-w-0">
        <p className="font-semibold" translate="no">
          {`${idea.name} + ${idea.withName}`}
        </p>
        <p className="mt-0.5 text-[0.8125rem] text-muted-foreground">
          {`Bought together in ${idea.orders} orders`}
        </p>
      </div>
      <Button
        disabled={isSaving}
        onClick={() => void take()}
        size="sm"
        variant="secondary"
      >
        Suggest together
      </Button>
    </li>
  )
}

/** Goes well with, for an owner who has not found it on a product yet. */
export const PairIdeas = () => {
  const ideas = useQuery(api.private.loyalty.getPairIdeas, {})

  if (ideas === undefined) {
    return null
  }

  return (
    <section className="report-panel px-5 pt-5 pb-5 sm:px-6">
      <h2 className="report-section-title">One more product in the order</h2>
      <p className="mt-1.5 mb-4 max-w-[60ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
        Choose what goes well with a product, and your assistant suggests it once
        while the customer is ordering. If they say no, it does not ask again.
      </p>
      {ideas.length ? (
        <ul>
          {ideas.map((idea) => (
            <IdeaRow idea={idea} key={`${idea.productId}:${idea.withId}`} />
          ))}
        </ul>
      ) : null}
      <Button asChild size="sm" variant="secondary">
        <Link href="/products">Choose on your products</Link>
      </Button>
    </section>
  )
}
