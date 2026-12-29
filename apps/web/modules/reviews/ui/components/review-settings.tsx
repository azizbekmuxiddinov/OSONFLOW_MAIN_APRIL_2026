"use client"

import Link from "next/link"
import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { reviewStarsText } from "@workspace/backend/lib/reviewTexts"
import { Switch } from "@workspace/ui/components/switch"

import { useLanguage } from "@/lib/i18n/language-provider"
import { errorText } from "@/modules/shop/lib/money"

type Overview = FunctionReturnType<typeof api.private.reviews.getOverview>
type Settings = Overview["settings"]

const DAYS = [
  { value: 1, label: "1 day after delivery" },
  { value: 2, label: "2 days after delivery" },
  { value: 3, label: "3 days after delivery" },
] as const

const PUBLISH = [
  {
    value: "good",
    label: "Good ones by themselves, the rest after me",
    hint: "4 and 5 stars without photos or links appear at once. Everything else waits for you.",
  },
  {
    value: "all",
    label: "Every review by itself",
    hint: "Photos and bad words appear at once too. You can hide them later.",
  },
  {
    value: "none",
    label: "I look at each one first",
    hint: "Nothing is shown until you press the button.",
  },
] as const

export const useReviewSettings = () => {
  const save = useMutation(
    api.private.reviews.saveSettings
  ).withOptimisticUpdate((store, change) => {
    for (const { args, value } of store.getAllQueries(
      api.private.reviews.getOverview
    )) {
      if (value) {
        store.setQuery(api.private.reviews.getOverview, args, {
          ...value,
          settings: { ...value.settings, ...change },
        })
      }
    }
  })

  return (change: Partial<Settings>) =>
    void save(change).catch((error: unknown) =>
      toast.error(errorText(error, "Couldn't save. Try again."))
    )
}

const Choices = <T extends string | number>({
  legend,
  name,
  options,
  value,
  onPick,
}: {
  legend: string
  name: string
  options: readonly { value: T; label: string; hint?: string }[]
  value: T
  onPick: (value: T) => void
}) => (
  <fieldset>
    <legend className="text-[0.9375rem] font-semibold">{legend}</legend>
    <div className="mt-1.5">
      {options.map((option) => (
        <label className="reviews-choice" key={option.value}>
          <input
            checked={value === option.value}
            name={name}
            onChange={() => onPick(option.value)}
            type="radio"
          />
          <span className="min-w-0">
            <span className="block text-[0.9375rem]">{option.label}</span>
            {option.hint ? (
              <span className="mt-0.5 block text-[0.8125rem] leading-relaxed text-muted-foreground">
                {option.hint}
              </span>
            ) : null}
          </span>
        </label>
      ))}
    </div>
  </fieldset>
)

/** Whom Osonflow can really write to a day or more after a delivery. */
const Reach = ({ channels }: Pick<Overview, "channels">) => (
  <ul className="grid gap-2 text-[0.9375rem] leading-relaxed">
    <li>
      {channels.telegram ? (
        "Telegram: everyone who ordered there gets the question."
      ) : (
        <>
          <span>Telegram is not connected, so nobody is asked there.</span>{" "}
          <Link className="underline underline-offset-2" href="/integrations">
            Connect Telegram
          </Link>
        </>
      )}
    </li>
    {channels.instagram || channels.whatsapp ? (
      <li>
        Instagram and WhatsApp: only customers who wrote to you in the last 24
        hours. These apps allow no more, so most won&apos;t be asked.
      </li>
    ) : null}
    <li>
      {channels.page
        ? "Your shop page: nobody is written to, but a delivered order there has a button to rate it."
        : "Chat on your website: customers who left can't be written to."}
    </li>
  </ul>
)

export const ReviewSettings = ({ data }: { data: Overview }) => {
  const { language } = useLanguage()
  const save = useReviewSettings()
  const { settings, channels, asked, example } = data

  return (
    <>
      <section className="report-panel px-5 py-5 sm:px-6 sm:py-6">
        <div className="flex items-start justify-between gap-4">
          <label className="min-w-0" htmlFor="ask-for-reviews">
            <span className="report-section-title block">
              Ask customers after delivery
            </span>
            <span className="mt-1.5 block text-[0.9375rem] leading-relaxed text-muted-foreground">
              Each order is asked about once, between 9:00 and 21:00, and never
              on a day when another automatic message went out.
            </span>
          </label>
          <Switch
            checked={settings.asking}
            className="mt-1"
            id="ask-for-reviews"
            onCheckedChange={(asking) => save({ asking })}
          />
        </div>
        {settings.asking ? (
          <div className="mt-6 grid gap-6">
            <Choices
              legend="When to ask"
              name="after-days"
              onPick={(afterDays) => save({ afterDays })}
              options={DAYS}
              value={settings.afterDays}
            />
            <div>
              <h3 className="text-[0.9375rem] font-semibold">
                What they get in Telegram
              </h3>
              <div className="shop-example mt-2" translate="no">
                <p className="whitespace-pre-line" data-from="assistant">
                  {reviewStarsText(
                    language,
                    "Dilnoza",
                    example ?? "Charm kamar"
                  )}
                </p>
                <p aria-hidden className="reviews-buttons">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <span key={star}>{`${star} ★`}</span>
                  ))}
                </p>
              </div>
            </div>
            <div>
              <h3 className="mb-2 text-[0.9375rem] font-semibold">
                Who can be asked
              </h3>
              <Reach channels={channels} />
              {asked.sent + asked.closed > 0 ? (
                <p className="mt-3 text-[0.9375rem] leading-relaxed text-muted-foreground">
                  {`In the last 30 days: ${asked.sent} asked, ${asked.closed} could not be reached.`}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
      </section>
      <section className="report-panel px-5 py-5 sm:px-6 sm:py-6">
        <Choices
          legend="What appears on your shop page"
          name="publish"
          onPick={(publish) => save({ publish })}
          options={PUBLISH}
          value={settings.publish}
        />
      </section>
    </>
  )
}
