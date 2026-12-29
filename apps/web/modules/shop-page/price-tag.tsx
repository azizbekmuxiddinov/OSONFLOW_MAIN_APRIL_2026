import {
  formatShopPrice,
  SHOP_MONTHLY_COPY,
  shopPrice,
  type ShopLanguage,
} from "@workspace/ui/lib/shop-window"

import type { ShopPageProduct } from "./data"

/** What it costs now, and on sale what it cost before and until which day. */
export const PriceTag = ({
  product,
  language,
}: {
  product: ShopPageProduct
  language: ShopLanguage
}) => {
  const { price, was, until } = shopPrice(product, language)

  return (
    <>
      {formatShopPrice(price, language)}
      {was ? (
        <s className="shop-was">
          <span className="sr-only">
            {`${SHOP_MONTHLY_COPY[language].before}: `}
          </span>
          {formatShopPrice(was, language)}
        </s>
      ) : null}
      {until ? <span>{until}</span> : null}
    </>
  )
}
