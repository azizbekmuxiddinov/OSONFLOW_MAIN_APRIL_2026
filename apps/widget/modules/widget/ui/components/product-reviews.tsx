import { useMemo, useState } from "react"
import { useQuery } from "convex/react"
import { StarIcon } from "lucide-react"
import { api } from "@workspace/backend/_generated/api"
import { withReachableConvexUrls } from "@workspace/ui/lib/convex-url"
import {
  formatRating,
  SHOP_REVIEW_COPY,
  type ShopLanguage,
} from "@workspace/ui/lib/shop-window"
import { cn } from "@workspace/ui/lib/utils"

const STARS = [1, 2, 3, 4, 5]

/** What buyers gave a product, and what the last few of them wrote. */
export const ProductReviews = ({
  organizationId,
  productId,
  rating,
  language,
}: {
  organizationId: string
  productId: string
  rating: { average: number; count: number }
  language: ShopLanguage
}) => {
  const copy = SHOP_REVIEW_COPY[language]
  const [isAll, setIsAll] = useState(false)
  const result = useQuery(api.public.reviews.listForProduct, {
    organizationId,
    productId,
    ...(isAll ? { all: true } : {}),
  })
  const reviews = useMemo(
    () => withReachableConvexUrls(result?.reviews ?? []),
    [result]
  )

  return (
    <section className="mt-6 text-zinc-950">
      <h2 className="text-[13px] text-zinc-600">{copy.title}</h2>
      <p className="mt-0.5 flex items-baseline gap-2 tabular-nums">
        <b className="text-2xl font-bold tracking-tight">
          {formatRating(rating.average, language)}
        </b>
        <span className="text-[13px] text-zinc-600">
          {copy.count(rating.count)}
        </span>
      </p>
      <p className="text-xs text-zinc-600">{copy.honest}</p>
      <ul>
        {reviews.map((review) => (
          <li className="mt-4 text-sm" key={review.id}>
            <p className="flex flex-wrap items-center gap-x-2">
              <b className="font-semibold break-words">{review.name}</b>
              <span
                aria-label={copy.stars(review.stars)}
                className="flex"
                role="img"
              >
                {STARS.map((star) => (
                  <StarIcon
                    className={cn(
                      "size-3.5 text-zinc-400",
                      star <= review.stars && "fill-zinc-950 text-zinc-950"
                    )}
                    key={star}
                  />
                ))}
              </span>
            </p>
            {review.text ? (
              <p className="mt-0.5 leading-relaxed break-words whitespace-pre-line text-zinc-700">
                {review.text}
              </p>
            ) : null}
            {review.photos.length ? (
              <div className="mt-2 flex gap-1.5">
                {review.photos.map((photo, index) => (
                  <a href={photo} key={photo} rel="noreferrer" target="_blank">
                    <img
                      alt={copy.photo(index + 1, review.name)}
                      className="size-20 rounded-[12px] bg-zinc-100 object-cover"
                      loading="lazy"
                      src={photo}
                    />
                  </a>
                ))}
              </div>
            ) : null}
            {review.answer ? (
              <div className="mt-2 rounded-[14px] bg-zinc-100 px-3 py-2 text-[13px] break-words whitespace-pre-line">
                <b className="font-semibold">{copy.shopAnswered}</b>
                <p>{review.answer}</p>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      {result?.hasMore ? (
        <button
          className="mt-2 min-h-10 cursor-pointer text-sm font-semibold underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
          onClick={() => setIsAll(true)}
          type="button"
        >
          {copy.showAll}
        </button>
      ) : null}
    </section>
  )
}
