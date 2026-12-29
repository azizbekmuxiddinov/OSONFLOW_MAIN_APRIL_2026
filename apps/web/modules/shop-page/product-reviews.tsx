"use client"

import { useEffect, useState } from "react"
import { StarIcon } from "lucide-react"

import {
  formatRating,
  SHOP_REVIEW_COPY,
  type ShopLanguage,
} from "@workspace/ui/lib/shop-window"

import type { ProductReviewList, ShopPageProduct } from "./data"

const STARS = [1, 2, 3, 4, 5]

/** What buyers gave a product, and what the last few of them wrote. */
export const ProductReviews = ({
  product: { id, rating },
  slug,
  language,
}: {
  product: ShopPageProduct
  slug: string
  language: ShopLanguage
}) => {
  const copy = SHOP_REVIEW_COPY[language]
  const [isAll, setIsAll] = useState(false)
  const [list, setList] = useState<ProductReviewList | null>(null)

  useEffect(() => {
    const request = new AbortController()

    fetch(`/shop/${slug}/reviews?p=${id}${isAll ? "&all" : ""}`, {
      signal: request.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((answer: ProductReviewList | null) => {
        if (answer) setList(answer)
      })
      // The average stands without them.
      .catch(() => undefined)

    return () => request.abort()
  }, [slug, id, isAll])

  if (!rating) {
    return null
  }

  return (
    <section className="shop-reviews">
      <h3>{copy.title}</h3>
      <p className="shop-reviews-average">
        <b>{formatRating(rating.average, language)}</b>
        <span>{copy.count(rating.count)}</span>
      </p>
      <p>{copy.honest}</p>
      {list?.reviews.length ? (
        <ul>
          {list.reviews.map((review) => (
            <li key={review.id}>
              <p>
                <b>{review.name}</b>
                <span
                  aria-label={copy.stars(review.stars)}
                  className="shop-review-stars"
                  role="img"
                >
                  {STARS.map((star) => (
                    <StarIcon
                      data-on={star <= review.stars ? "" : undefined}
                      key={star}
                      size={15}
                    />
                  ))}
                </span>
              </p>
              {review.text ? (
                <p className="shop-review-text">{review.text}</p>
              ) : null}
              {review.photos.length ? (
                <div className="shop-review-photos">
                  {review.photos.map((photo, index) => (
                    <a
                      href={photo}
                      key={photo}
                      rel="noreferrer"
                      target="_blank"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        alt={copy.photo(index + 1, review.name)}
                        loading="lazy"
                        src={`/_next/image?url=${encodeURIComponent(photo)}&w=256&q=75`}
                      />
                    </a>
                  ))}
                </div>
              ) : null}
              {review.answer ? (
                <div className="shop-review-answer">
                  <b>{copy.shopAnswered}</b>
                  <p>{review.answer}</p>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {list?.hasMore ? (
        <button onClick={() => setIsAll(true)} type="button">
          {copy.showAll}
        </button>
      ) : null}
    </section>
  )
}
