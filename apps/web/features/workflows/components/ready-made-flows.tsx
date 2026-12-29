"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMutation, useQuery } from "convex/react"
import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"
import { toast } from "sonner"

import { useLanguage } from "@/lib/i18n/language-provider"
import { SkeletonRows } from "@/modules/dashboard/ui/components/report-skeleton"
import {
  buildFlow,
  FLOW_TEMPLATES,
  type FlowShop,
  type FlowTemplate,
} from "../lib/flow-templates"
import { readableError } from "../lib/readable-error"
import "../styles/workflows-list.css"
import { FlowDrawing } from "./flow-drawing-svg"

type Missing = { text: string; action: string; href: string }

/**
 * Finished flows to start from, one under another. Each is made in the
 * language of the dashboard and opens on the canvas as an ordinary draft, so
 * nothing here reaches a customer until the owner publishes it.
 */
export const ReadyMadeFlows = () => {
  const { language } = useLanguage()
  const router = useRouter()
  const shop = useQuery(api.private.products.getShop)
  const promos = useQuery(api.private.promos.getAll)
  const saveWorkflow = useMutation(api.private.workflows.save)
  const [now] = useState(() => Date.now())
  const [creating, setCreating] = useState<string | null>(null)

  const ownShop = useMemo<FlowShop>(
    () => ({
      products: shop?.products ?? [],
      promoCode: promos?.promos.find(
        (promo) =>
          promo.isActive &&
          (!promo.endsAt || promo.endsAt > now) &&
          (!promo.maxUses || promo.usedCount < promo.maxUses)
      )?.code,
    }),
    [now, promos, shop]
  )
  const flows = useMemo(
    () =>
      FLOW_TEMPLATES.map((template) => ({
        template,
        definition: buildFlow(template, language, ownShop),
      })),
    [language, ownShop]
  )

  const missingFor = ({ needs }: FlowTemplate): Missing | null => {
    if (
      needs.includes("products") &&
      !ownShop.products.some((product) => product.isActive)
    ) {
      return {
        text: "You'll need: products.",
        action: "Add products",
        href: "/products",
      }
    }

    if (needs.includes("promo") && !ownShop.promoCode) {
      return {
        text: "You'll need: a promo code.",
        action: "Make a promo code",
        href: "/promo-codes",
      }
    }

    if (needs.includes("products") && !shop?.settings.takesOrders) {
      return {
        text: "You'll need: orders switched on.",
        action: "Switch on orders",
        href: "/products",
      }
    }

    return null
  }

  const handleUse = async ({
    template,
    definition,
  }: (typeof flows)[number]) => {
    if (creating) return

    setCreating(template.id)
    try {
      const saved = await saveWorkflow({
        definition,
        name: definition.name,
        description: definition.description ?? "",
      })
      router.push(`/workflows/${saved.id}`)
    } catch (error) {
      setCreating(null)
      toast.error(readableError(error, "Could not create that workflow."))
    }
  }

  if (!shop || !promos) {
    return <SkeletonRows count={4} />
  }

  return (
    <ul>
      {flows.map((flow) => {
        const { template, definition } = flow
        const missing = missingFor(template)
        // Without its code this flow would promise a discount with no name.
        const isBlocked = template.needs.includes("promo") && !ownShop.promoCode

        return (
          <li className="flow-row" key={template.id}>
            <FlowDrawing definition={definition} />
            <div className="min-w-0">
              <h3 className="text-sm font-semibold" translate="no">
                {definition.name}
              </h3>
              <p
                className="mt-1 max-w-[56ch] text-[0.8125rem] leading-relaxed text-muted-foreground"
                translate="no"
              >
                {definition.description}
              </p>
              {missing ? (
                <p className="mt-2 text-[0.8125rem]">
                  <span>{missing.text}</span>{" "}
                  <Link
                    className="workflows-row-link font-medium underline underline-offset-4"
                    href={missing.href}
                  >
                    {missing.action}
                  </Link>
                </p>
              ) : null}
            </div>
            <Button
              disabled={creating !== null || isBlocked}
              onClick={() => void handleUse(flow)}
              size="sm"
              variant="outline"
            >
              {creating === template.id ? "Opening…" : "Use this"}
              <span className="sr-only" translate="no">
                {definition.name}
              </span>
            </Button>
          </li>
        )
      })}
    </ul>
  )
}
