"use client"

import { useState } from "react"
import { usePaginatedQuery, useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"

import { api } from "@workspace/backend/_generated/api"
import { averageText } from "@workspace/backend/lib/reviewRules"
import { Button } from "@workspace/ui/components/button"

import { useLanguage } from "@/lib/i18n/language-provider"
import { ConsolePage } from "@/modules/dashboard/ui/components/console"
import { PageBar } from "@/modules/dashboard/ui/components/report"
import { SkeletonRows } from "@/modules/dashboard/ui/components/report-skeleton"
import "@/modules/dashboard/ui/styles/report.css"
import "@/modules/shop/ui/styles/shop.css"

import { ReviewRow } from "../components/review-row"
import {
  ReviewSettings,
  useReviewSettings,
} from "../components/review-settings"
import { Stars } from "../components/stars"
import "../styles/reviews.css"

type Overview = FunctionReturnType<typeof api.private.reviews.getOverview>

const PAGE_SIZE = 10

const Intro = ({ onStart }: { onStart: () => void }) => (
  <section className="report-panel px-6 py-8 sm:px-9 sm:py-10">
    <h2 className="max-w-[20ch] text-[1.75rem] leading-[1.12] font-bold tracking-[-0.035em] text-balance">
      Let happy customers speak for you
    </h2>
    <p className="mt-3 max-w-[54ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
      A new buyer doesn&apos;t know your shop. After a delivery, Osonflow asks
      the customer how it was and shows the stars beside the product. Only
      people whose order was delivered can answer.
    </p>
    <p className="mt-7 mb-2 text-[0.8125rem] text-muted-foreground">
      An invented example
    </p>
    <div className="max-w-[26rem]">
      <div className="flex flex-wrap items-center gap-x-3">
        <Stars count={5} />
        <span className="font-semibold">Leather belt</span>
      </div>
      <p className="reviews-said">
        Real leather, my father liked it. It came the next day.
      </p>
      <p className="mt-2 text-[0.8125rem] text-muted-foreground" translate="no">
        Dilnoza K.
      </p>
    </div>
    <Button className="mt-7" onClick={onStart} size="lg">
      Start asking customers
    </Button>
  </section>
)

/** The number customers see, and why it is one they can believe. */
const Summary = ({ rating, notCounted }: Overview) => {
  const { language } = useLanguage()

  if (!rating) {
    return (
      <section className="report-panel px-5 py-6 sm:px-6">
        <h2 className="report-section-title">No reviews yet</h2>
        <p className="mt-1.5 max-w-[54ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
          The first ones come a few days after your next deliveries.
        </p>
      </section>
    )
  }

  return (
    <div className="[container-type:inline-size] px-5 pt-6 pb-5 sm:px-6">
      <h2 className="report-section-title">What your customers give you</h2>
      <p className="mt-4 flex flex-wrap items-baseline gap-x-3">
        <span className="reviews-figure" translate="no">
          {averageText(rating.average, language)}
        </span>
        <span className="text-[1.0625rem] font-medium">
          {rating.count === 1
            ? "from 1 rating"
            : `from ${rating.count} ratings`}
        </span>
      </p>
      <p className="mt-3 max-w-[56ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
        Customers see honest numbers: every real rating counts, also one that
        waits for you or whose words you hid. Only spam and insults are left
        out.
      </p>
      {notCounted ? (
        <p className="mt-1 text-[0.9375rem] text-muted-foreground">
          {`Left out now: ${notCounted}`}
        </p>
      ) : null}
    </div>
  )
}

export const ReviewsView = () => {
  const [now] = useState(() => Date.now())
  const save = useReviewSettings()
  const data = useQuery(api.private.reviews.getOverview, { now })
  const { results, status, loadMore } = usePaginatedQuery(
    api.private.reviews.getMany,
    {},
    { initialNumItems: PAGE_SIZE }
  )
  const isNew =
    data !== undefined &&
    !data.settings.asking &&
    !data.rating &&
    data.waiting.length === 0 &&
    results.length === 0

  return (
    <ConsolePage width="narrow">
      <div className="report flex flex-col gap-4">
        <PageBar
          hint="What people say about the things you delivered to them."
          title="Reviews"
        />

        {data === undefined || status === "LoadingFirstPage" ? (
          <div className="report-panel p-5">
            <SkeletonRows avatar={false} count={4} trailing={1} />
          </div>
        ) : isNew ? (
          <Intro onStart={() => save({ asking: true })} />
        ) : (
          <>
            {data.waiting.length > 0 ? (
              <section className="report-panel overflow-hidden">
                <h2 className="report-section-title flex items-center gap-2.5 px-5 pt-6 sm:px-6">
                  <span>Waiting for your look</span>
                  <span className="reviews-waiting" translate="no">
                    {data.waiting.length}
                  </span>
                </h2>
                <ul>
                  {data.waiting.map((review) => (
                    <ReviewRow key={review._id} review={review} />
                  ))}
                </ul>
              </section>
            ) : null}

            {data.rating || results.length > 0 ? (
              <section className="report-panel overflow-hidden">
                {data.rating ? <Summary {...data} /> : null}
                {results.length > 0 ? (
                  <ul className="border-t border-[var(--console-hairline-soft)]">
                    {results.map((review) => (
                      <ReviewRow key={review._id} review={review} />
                    ))}
                  </ul>
                ) : null}
                {status === "CanLoadMore" || status === "LoadingMore" ? (
                  <div className="px-5 pb-5 sm:px-6">
                    <Button
                      disabled={status === "LoadingMore"}
                      onClick={() => loadMore(PAGE_SIZE)}
                      variant="secondary"
                    >
                      Show more
                    </Button>
                  </div>
                ) : null}
              </section>
            ) : (
              <Summary {...data} />
            )}

            <ReviewSettings data={data} />
          </>
        )}
        <p className="px-1 text-[0.8125rem] leading-relaxed text-muted-foreground">
          Nobody can write a review for a customer or change their stars: not
          you, not Osonflow.
        </p>
      </div>
    </ConsolePage>
  )
}
