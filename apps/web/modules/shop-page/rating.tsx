import { StarIcon } from "lucide-react"

import {
  formatRating,
  SHOP_REVIEW_COPY,
  type ShopLanguage,
} from "@workspace/ui/lib/shop-window"

/** "★ 4,8 (23)", where there is anything to show. */
export const Rating = ({
  rating,
  language,
}: {
  rating: { average: number; count: number } | null
  language: ShopLanguage
}) => {
  if (!rating) {
    return null
  }

  const average = formatRating(rating.average, language)

  return (
    <span className="shop-rating">
      <span className="sr-only">
        {SHOP_REVIEW_COPY[language].rating(average, rating.count)}
      </span>
      <StarIcon aria-hidden size={14} />
      <span aria-hidden>{`${average} (${rating.count})`}</span>
    </span>
  )
}
