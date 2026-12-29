"use client"

import { useState } from "react"
import Link from "next/link"
import { useMutation, useQuery } from "convex/react"
import { ArrowLeftIcon } from "lucide-react"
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
  AlertDialogTrigger,
} from "@workspace/ui/components/alert-dialog"
import { Button } from "@workspace/ui/components/button"
import { Checkbox } from "@workspace/ui/components/checkbox"
import { Input } from "@workspace/ui/components/input"
import { Textarea } from "@workspace/ui/components/textarea"
import { OFFER_WORDS } from "@workspace/ui/lib/site-offer-words"
import { DEFAULT_WIDGET_APPEARANCE } from "@workspace/ui/lib/widget-customization"

import { useLanguage } from "@/lib/i18n/language-provider"
import { PageBar } from "@/modules/dashboard/ui/components/report"
import { errorText, useMoney } from "@/modules/shop/lib/money"
import { FormField, NumberInput } from "@/modules/shop/ui/components/shop-parts"

import {
  draftOf,
  KIND_LABELS,
  missingIn,
  newDraft,
  toArgs,
  toSiteOffer,
  type Offer,
  type OfferDraft,
  type OfferKind,
  type OffersData,
  type OfferWhen,
} from "../../lib/offer-draft"
import { OfferPreview } from "./offer-preview"
import { PrizeFields } from "./prize-fields"

const WHEN_LABELS: Record<OfferWhen, string> = {
  leaving: "When they are about to leave",
  seconds: "After some time on the page",
  scroll: "When they have scrolled most of the page",
  return: "When they come back to your website",
}

const Part = ({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) => (
  <section className="report-panel space-y-5 px-5 py-5 sm:px-6 sm:py-6">
    <h2 className="report-section-title">{title}</h2>
    {children}
  </section>
)

const Tick = ({
  id,
  label,
  checked,
  onChange,
}: {
  id: string
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) => (
  <label
    className="flex cursor-pointer items-start gap-2.5 text-sm leading-snug"
    htmlFor={id}
  >
    <Checkbox
      checked={checked}
      className="mt-0.5"
      id={id}
      onCheckedChange={(next) => onChange(next === true)}
    />
    <span>{label}</span>
  </label>
)

export const OfferEditor = ({
  offer,
  kind,
  button,
  onClose,
}: {
  /** Null while a new one is being made. */
  offer: Offer | null
  kind: OfferKind
  button: OffersData["button"]
  onClose: () => void
}) => {
  const { language } = useLanguage()
  const money = useMoney()
  const shop = useQuery(api.private.products.getShop, {})
  const codes = useQuery(api.private.promos.getAll, {})
  const create = useMutation(api.private.siteOffers.create)
  const update = useMutation(api.private.siteOffers.update)
  const remove = useMutation(api.private.siteOffers.remove)
  const [draft, setDraft] = useState<OfferDraft>(() =>
    offer ? draftOf(offer) : newDraft(kind)
  )
  const [isSaving, setIsSaving] = useState(false)
  const set = (change: Partial<OfferDraft>) =>
    setDraft((current) => ({ ...current, ...change }))

  const products = shop?.products ?? []
  const promos = codes?.promos ?? []
  const words = OFFER_WORDS[language]
  const hasProduct =
    kind === "product" || (kind === "message" && draft.opens === "product")
  const missing = missingIn(draft)
  const usual = {
    message: words.message,
    product: products.find((item) => item._id === draft.productId)?.name ?? "",
    discount: words.discount,
    wheel: words.wheel,
  }[kind]
  const usualButton = {
    message: hasProduct ? words.look : words.openChat,
    product: words.orderInChat,
    discount: words.useInChat,
    wheel: words.spin,
  }[kind]

  const save = async () => {
    if (missing) {
      toast.error(missing)
      return
    }

    setIsSaving(true)

    try {
      if (offer) {
        await update({ offerId: offer._id, ...toArgs(draft) })
        toast.success("Offer saved")
      } else {
        await create(toArgs(draft))
        toast.success("Saved. Switch it on when you are ready.")
      }

      onClose()
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
      setIsSaving(false)
    }
  }

  return (
    <div className="report flex flex-col gap-4">
      <div>
        <Button
          className="-ml-2.5 text-muted-foreground"
          onClick={onClose}
          size="sm"
          type="button"
          variant="ghost"
        >
          <ArrowLeftIcon data-icon="inline-start" />
          All offers
        </Button>
        <PageBar title={KIND_LABELS[kind]} />
      </div>

      <div className="offer-editor">
        <form
          className="flex min-w-0 flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
        >
          <Part title="What it says">
            {kind === "discount" ? (
              promos.length || codes === undefined ? (
                <FormField id="offer-code" label="Promo code">
                  <select
                    className="offer-select"
                    id="offer-code"
                    onChange={(event) =>
                      set({ promoCodeId: event.target.value })
                    }
                    value={draft.promoCodeId}
                  >
                    <option value="">Choose a code</option>
                    {promos.map((promo) => (
                      <option key={promo._id} translate="no" value={promo._id}>
                        {`${promo.code}  −${promo.kind === "percent" ? `${promo.value}%` : money(promo.value)}`}
                      </option>
                    ))}
                  </select>
                </FormField>
              ) : (
                <p className="text-[0.9375rem] leading-relaxed">
                  You have no promo codes yet.{" "}
                  <Link className="font-semibold underline" href="/promo-codes">
                    Make one first
                  </Link>
                </p>
              )
            ) : null}

            {kind === "message" ? (
              <FormField id="offer-opens" label="The button opens">
                <select
                  className="offer-select"
                  id="offer-opens"
                  onChange={(event) =>
                    set({ opens: event.target.value as OfferDraft["opens"] })
                  }
                  value={draft.opens}
                >
                  <option value="chat">The chat</option>
                  <option value="product">One of your products</option>
                </select>
              </FormField>
            ) : null}

            {hasProduct ? (
              products.length || shop === undefined ? (
                <FormField id="offer-product" label="Product">
                  <select
                    className="offer-select"
                    id="offer-product"
                    onChange={(event) => set({ productId: event.target.value })}
                    value={draft.productId}
                  >
                    <option value="">Choose a product</option>
                    {products
                      .filter(
                        (item) => item.isActive || item._id === draft.productId
                      )
                      .map((item) => (
                        <option key={item._id} translate="no" value={item._id}>
                          {`${item.name} · ${money(item.price)}`}
                        </option>
                      ))}
                  </select>
                </FormField>
              ) : (
                <p className="text-[0.9375rem] leading-relaxed">
                  You have no products yet.{" "}
                  <Link className="font-semibold underline" href="/products">
                    Add one first
                  </Link>
                </p>
              )
            ) : null}

            <FormField id="offer-title" label="Headline">
              <Input
                id="offer-title"
                maxLength={60}
                onChange={(event) => set({ title: event.target.value })}
                placeholder={usual}
                translate="no"
                value={draft.title}
              />
            </FormField>

            <FormField id="offer-text" label="A line under it">
              <Textarea
                id="offer-text"
                maxLength={160}
                onChange={(event) => set({ text: event.target.value })}
                placeholder={kind === "wheel" ? words.wheelText : ""}
                rows={2}
                translate="no"
                value={draft.text}
              />
            </FormField>

            <FormField
              hint="Leave a field empty and it is written for you, in the visitor's language."
              id="offer-button"
              label="Button"
            >
              <Input
                id="offer-button"
                maxLength={28}
                onChange={(event) => set({ button: event.target.value })}
                placeholder={usualButton}
                translate="no"
                value={draft.button}
              />
            </FormField>

            {kind === "message" && !hasProduct ? (
              <FormField
                hint="It is sent as the visitor's own message, so your assistant answers it at once. Leave it empty to only open the chat."
                id="offer-question"
                label="Question it sends"
              >
                <Input
                  id="offer-question"
                  maxLength={200}
                  onChange={(event) => set({ question: event.target.value })}
                  translate="no"
                  value={draft.question}
                />
              </FormField>
            ) : null}
          </Part>

          {kind === "wheel" ? (
            <Part title="Prizes">
              <PrizeFields
                onChange={(prizes) => set({ prizes })}
                prizes={draft.prizes}
              />
              <FormField
                hint="Each winner gets a code of their own that works once."
                id="offer-code-days"
                label="How long a prize can be used"
              >
                <NumberInput
                  className="max-w-40"
                  id="offer-code-days"
                  onChange={(codeDays) => set({ codeDays })}
                  value={draft.codeDays}
                />
                <p className="text-xs text-muted-foreground">Days, 1 to 90</p>
              </FormField>
            </Part>
          ) : null}

          <Part title="When it shows">
            <FormField id="offer-when" label="Moment">
              <select
                className="offer-select"
                id="offer-when"
                onChange={(event) =>
                  set({ when: event.target.value as OfferWhen })
                }
                value={draft.when}
              >
                {(Object.keys(WHEN_LABELS) as OfferWhen[]).map((when) => (
                  <option key={when} value={when}>
                    {WHEN_LABELS[when]}
                  </option>
                ))}
              </select>
            </FormField>

            {draft.when === "seconds" ? (
              <FormField id="offer-seconds" label="After how many seconds">
                <NumberInput
                  className="max-w-40"
                  id="offer-seconds"
                  onChange={(seconds) => set({ seconds })}
                  value={draft.seconds}
                />
              </FormField>
            ) : null}

            <FormField
              hint="Part of the page's address. Leave it empty for every page."
              id="offer-page"
              label="Only on pages with"
            >
              <Input
                autoCapitalize="off"
                id="offer-page"
                maxLength={120}
                onChange={(event) => set({ page: event.target.value })}
                placeholder="/catalog"
                spellCheck={false}
                translate="no"
                value={draft.page}
              />
            </FormField>

            <Tick
              checked={draft.newOnly}
              id="offer-new-only"
              label="Only to people visiting for the first time"
              onChange={(newOnly) => set({ newOnly })}
            />

            <FormField id="offer-first-day" label="First day">
              <Input
                className="max-w-52"
                id="offer-first-day"
                onChange={(event) => set({ firstDay: event.target.value })}
                type="date"
                value={draft.firstDay}
              />
            </FormField>
            <FormField
              hint="Leave both empty and it runs until you switch it off."
              id="offer-last-day"
              label="Last day"
            >
              <Input
                className="max-w-52"
                id="offer-last-day"
                onChange={(event) => set({ lastDay: event.target.value })}
                type="date"
                value={draft.lastDay}
              />
            </FormField>

            <FormField
              hint="A visitor gets at most one offer per visit, and never while the chat is open."
              id="offer-quiet"
              label="After they close it, stay hidden for how many days"
            >
              <NumberInput
                className="max-w-40"
                id="offer-quiet"
                onChange={(quietDays) => set({ quietDays })}
                value={draft.quietDays}
              />
            </FormField>
          </Part>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button disabled={isSaving} size="lg" type="submit">
              Save offer
            </Button>
            {offer ? (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button
                    className="text-muted-foreground hover:text-destructive"
                    type="button"
                    variant="ghost"
                  >
                    Delete offer
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete this offer?</AlertDialogTitle>
                    <AlertDialogDescription>
                      {kind === "wheel"
                        ? "It disappears from your website, together with the list of who won. Codes people already won keep working."
                        : "It disappears from your website, together with its numbers."}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => {
                        onClose()
                        void remove({ offerId: offer._id }).catch(
                          (error: unknown) =>
                            toast.error(
                              errorText(error, "Couldn't delete. Try again.")
                            )
                        )
                      }}
                      variant="destructive"
                    >
                      Delete offer
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            ) : null}
          </div>
        </form>

        <div className="offer-editor-preview">
          <OfferPreview
            button={{
              color: button.color ?? DEFAULT_WIDGET_APPEARANCE.launcherColor,
              isLeft: button.isLeft,
            }}
            codeDays={draft.codeDays ?? 14}
            empty={
              (hasProduct && !draft.productId) ||
              (kind === "discount" && !draft.promoCodeId)
                ? missing
                : null
            }
            offer={toSiteOffer(draft, products, promos)}
            prizes={draft.prizes}
          />
        </div>
      </div>
    </div>
  )
}
