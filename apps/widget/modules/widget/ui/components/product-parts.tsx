import { useState } from "react"
import { ImageIcon, StarIcon } from "lucide-react"
import {
  formatRating,
  formatShopPrice,
  SHOP_MONTHLY_COPY,
  SHOP_REVIEW_COPY,
  shopPrice,
  type ShopLanguage,
} from "@workspace/ui/lib/shop-window"
import { cn } from "@workspace/ui/lib/utils"

/** What it costs now, and on sale what it cost before and until which day. */
export const ProductPrice = ({
  product,
  language,
}: {
  product: {
    price: number
    regularPrice?: number | null
    saleEndsAt?: number | null
  }
  language: ShopLanguage
}) => {
  const { price, was, until } = shopPrice(product, language)

  return (
    <>
      {formatShopPrice(price, language)}
      {was ? (
        <>
          {" "}
          <s className="text-[0.86em] font-medium text-zinc-600">
            <span className="sr-only">
              {`${SHOP_MONTHLY_COPY[language].before}: `}
            </span>
            {formatShopPrice(was, language)}
          </s>
        </>
      ) : null}
      {until ? (
        <span className="block text-xs font-medium text-zinc-600">{until}</span>
      ) : null}
    </>
  )
}

/** "★ 4,8 (23)", where there is anything to show. */
export const ProductRating = ({
  rating,
  language,
  className,
}: {
  rating?: { average: number; count: number } | null
  language: ShopLanguage
  className?: string
}) => {
  if (!rating) {
    return null
  }

  const average = formatRating(rating.average, language)

  return (
    <span
      className={cn(
        "flex items-center gap-1 text-xs font-normal text-zinc-600 tabular-nums",
        className
      )}
    >
      <span className="sr-only">
        {SHOP_REVIEW_COPY[language].rating(average, rating.count)}
      </span>
      <StarIcon aria-hidden className="size-3 fill-zinc-950 text-zinc-950" />
      <span aria-hidden>{`${average} (${rating.count})`}</span>
    </span>
  )
}

/** A photo, or a quiet placeholder when there is none or it does not load. */
export const ProductPhoto = ({
  url,
  className,
  fit = "cover",
  faded = false,
}: {
  url: string | null
  className?: string
  fit?: "cover" | "contain"
  faded?: boolean
}) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  return (
    <span
      aria-hidden
      className={cn(
        "flex items-center justify-center overflow-hidden rounded-[14px] bg-zinc-100 text-zinc-400",
        className
      )}
    >
      {url && url !== failedUrl ? (
        <img
          alt=""
          className={cn(
            "size-full",
            fit === "cover" ? "object-cover" : "object-contain",
            faded && "opacity-45"
          )}
          decoding="async"
          loading="lazy"
          onError={() => setFailedUrl(url)}
          src={url}
        />
      ) : (
        <ImageIcon className="size-6" strokeWidth={1.6} />
      )}
    </span>
  )
}
