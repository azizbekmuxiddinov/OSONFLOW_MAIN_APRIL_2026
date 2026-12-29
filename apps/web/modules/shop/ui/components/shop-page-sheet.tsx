"use client"

import { useEffect, useState } from "react"
import { useOrganization } from "@clerk/nextjs"
import { useMutation, useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import {
  addressProblem,
  MAX_ADDRESS,
  MAX_PAGE_NAME,
  suggestAddress,
  typeAddress,
} from "@workspace/backend/lib/shopAddress"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { cn } from "@workspace/ui/lib/utils"

import { useLanguage } from "@/lib/i18n/language-provider"

import { errorText } from "../../lib/money"
import { shopPageLink } from "../../lib/shop-page-link"
import { FormField } from "./shop-parts"

const CHECK_DELAY_MS = 300

const ADDRESS_NOTES = {
  free: "This address is free.",
  yours: "This address is yours.",
  taken: "This address is already taken.",
  invalid: "Use 3 to 40 latin letters, numbers and hyphens in the address.",
  reserved: "This address can't be used. Choose another one.",
}

export const ShopPageSheet = ({
  page,
  onClose,
}: {
  page: FunctionReturnType<typeof api.private.shopPage.get>
  onClose: () => void
}) => {
  const { language } = useLanguage()
  const { organization } = useOrganization()
  const save = useMutation(api.private.shopPage.save)
  const organizationName = organization?.name.slice(0, MAX_PAGE_NAME) ?? ""
  // Null until typed in, so a name that loads late still fills the form.
  const [typedName, setTypedName] = useState(page?.name ?? null)
  const [typedSlug, setTypedSlug] = useState(page?.slug ?? null)
  const [isSaving, setIsSaving] = useState(false)
  // A shop that began as a look at its own channel is called what that is.
  const preview = useQuery(
    api.private.instantShop.getPending,
    page ? "skip" : {}
  )
  const name =
    typedName ?? preview?.title.slice(0, MAX_PAGE_NAME) ?? organizationName
  const slug = typedSlug ?? suggestAddress(preview?.channel ?? name)
  const [checkedSlug, setCheckedSlug] = useState(slug)
  const [prefix] = useState(() => shopPageLink("").label)

  useEffect(() => {
    const timeout = window.setTimeout(
      () => setCheckedSlug(slug),
      CHECK_DELAY_MS
    )

    return () => window.clearTimeout(timeout)
  }, [slug])

  const problem = addressProblem(slug)
  const checked = useQuery(
    api.private.shopPage.checkAddress,
    checkedSlug === slug && !problem && slug !== page?.slug ? { slug } : "skip"
  )
  const state = problem ?? checked
  const isBad = state === "taken" || state === "invalid" || state === "reserved"
  const willMove = Boolean(page?.isPublished && slug !== page.slug && !isBad)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setIsSaving(true)

    try {
      await save({
        slug,
        name,
        language,
        // The first time, saving is what opens the page.
        isPublished: page ? page.isPublished : true,
      })
      toast.success(page ? "Saved" : "Your shop page is open")
      onClose()
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
      setIsSaving(false)
    }
  }

  return (
    <Sheet onOpenChange={(open) => !open && onClose()} open>
      <SheetContent className="gap-0 p-0 sm:max-w-[440px]!" side="right">
        <SheetHeader className="px-5 pt-5 pb-3">
          <SheetTitle className="text-[1.1875rem] tracking-[-0.02em]">
            Shop page
          </SheetTitle>
          <SheetDescription>
            Anyone with the link sees the products you have on sale.
          </SheetDescription>
        </SheetHeader>
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit}>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-3">
            <FormField id="shop-page-name" label="Shop name">
              <Input
                autoComplete="off"
                id="shop-page-name"
                maxLength={MAX_PAGE_NAME}
                onChange={(event) => setTypedName(event.target.value)}
                required
                value={name}
              />
            </FormField>
            <FormField id="shop-page-address" label="Page address">
              <div className="flex items-center rounded-lg border border-input bg-transparent focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
                <span
                  className="shrink-0 pl-3 text-sm text-muted-foreground"
                  translate="no"
                >
                  {prefix}
                </span>
                <Input
                  aria-describedby="shop-page-address-note"
                  aria-invalid={Boolean(slug) && isBad}
                  autoCapitalize="none"
                  autoComplete="off"
                  autoCorrect="off"
                  className="border-0 bg-transparent! pl-0 shadow-none focus-visible:ring-0 aria-invalid:ring-0"
                  id="shop-page-address"
                  maxLength={MAX_ADDRESS}
                  onChange={(event) =>
                    setTypedSlug(typeAddress(event.target.value))
                  }
                  required
                  spellCheck={false}
                  value={slug}
                />
              </div>
              <p
                className={cn(
                  "min-h-4 text-xs leading-relaxed",
                  slug && isBad ? "text-destructive" : "text-muted-foreground"
                )}
                id="shop-page-address-note"
                role="status"
              >
                {slug && state ? ADDRESS_NOTES[state] : null}
              </p>
              {willMove ? (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Links and QR codes with the old address will keep working.
                </p>
              ) : null}
            </FormField>
          </div>
          <div className="flex items-center gap-2 border-t border-[var(--console-hairline-soft)] px-5 py-4">
            <Button disabled={isSaving || isBad || !name.trim()} type="submit">
              {isSaving ? "Saving…" : page ? "Save" : "Open the page"}
            </Button>
            <Button onClick={onClose} type="button" variant="ghost">
              Cancel
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
