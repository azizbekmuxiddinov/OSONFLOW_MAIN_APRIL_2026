import { CheckIcon } from "lucide-react"
import { formatShopPrice } from "@workspace/ui/lib/shop-window"
import { cn } from "@workspace/ui/lib/utils"
import { useShopCopy } from "../../hooks/use-shop"
import type { VoiceShop, VoiceShopView } from "../../hooks/use-voice-shop"
import { useWidgetWords } from "../../hooks/use-widget-words"
import { ProductPhoto } from "./product-parts"

type ShelfProduct = VoiceShopView["shelf"][number]

const chipClassName =
  "inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-1.5 rounded-[12px] px-3 text-[15px] font-semibold break-words outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2"

/** Sizes, or one "add" for a product that has none. */
const Choices = ({
  product,
  shop,
}: {
  product: ShelfProduct
  shop: VoiceShop
}) => {
  const { copy } = useShopCopy()
  const { words } = useWidgetWords()
  const lines = shop.view?.lines ?? []
  const isIn = (option: string | null) =>
    lines.some(
      (line) => line.productId === product.id && line.option === option
    )

  if (!product.available) {
    return null
  }

  if (product.options.length === 0) {
    const isAdded = isIn(null)

    return (
      <button
        aria-label={`${isAdded ? words.inBasket : words.addToBasket}: ${product.name}`}
        aria-pressed={isAdded}
        className={cn(
          chipClassName,
          "px-4",
          isAdded
            ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
            : "bg-white text-zinc-950"
        )}
        onClick={() => {
          if (!isAdded) void shop.tapProduct(product.id, { quantity: 1 })
        }}
        type="button"
      >
        {isAdded ? <CheckIcon aria-hidden className="size-4" /> : null}
        {isAdded ? words.inBasket : words.addToBasket}
      </button>
    )
  }

  return (
    <div
      aria-label={`${copy.choose}: ${product.name}`}
      className="flex flex-wrap gap-1.5"
      role="group"
    >
      {product.options.map((option) => {
        const isAdded = isIn(option.name)

        return (
          <button
            aria-label={`${option.name}${option.available ? (option.left ? `, ${copy.left(option.left)}` : "") : `, ${copy.soldOut}`}`}
            aria-pressed={isAdded}
            className={cn(
              chipClassName,
              "flex-col gap-0 leading-tight",
              isAdded
                ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                : "bg-white text-zinc-950",
              !option.available &&
                "cursor-not-allowed bg-transparent text-zinc-400 line-through"
            )}
            disabled={!option.available}
            key={option.name}
            onClick={() => {
              if (!isAdded) {
                void shop.tapProduct(product.id, {
                  option: option.name,
                  quantity: 1,
                })
              }
            }}
            type="button"
          >
            {option.name}
            {option.left ? (
              <span className="text-[11px] font-medium opacity-65">
                {copy.left(option.left)}
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

const NameAndPrice = ({ product }: { product: ShelfProduct }) => {
  const { copy, language } = useShopCopy()

  return (
    <>
      <span className="line-clamp-2 text-[15px] leading-snug font-medium break-words text-zinc-950">
        {product.name}
      </span>
      <span className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
        <span className="text-[17px] font-bold text-zinc-950 tabular-nums">
          {formatShopPrice(product.price, language)}
        </span>
        {!product.available || product.left ? (
          <span className="text-[13px] text-zinc-600">
            {product.available ? copy.left(product.left!) : copy.soldOut}
          </span>
        ) : null}
      </span>
    </>
  )
}

/**
 * What is being talked about. Photos stand side by side under the thumb; a
 * shop without photos gets a plain list.
 */
export const VoiceShelf = ({
  products,
  shop,
}: {
  products: ShelfProduct[]
  shop: VoiceShop
}) => {
  const hasPhotos = products.some((product) => product.imageUrl)
  const arrive =
    "animate-in fade-in slide-in-from-bottom-6 duration-300 motion-reduce:animate-none"

  if (!hasPhotos) {
    return (
      <ul className="min-h-28 flex-1 space-y-2 overflow-y-auto overscroll-contain px-4 pb-3">
        {products.map((product) => (
          <li
            className={cn("rounded-[18px] bg-zinc-100 p-3.5", arrive)}
            key={product.id}
          >
            <button
              className="mb-2.5 flex w-full cursor-pointer flex-col rounded-[8px] text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
              onClick={() => void shop.tapProduct(product.id)}
              type="button"
            >
              <NameAndPrice product={product} />
            </button>
            <Choices product={product} shop={shop} />
          </li>
        ))}
      </ul>
    )
  }

  return (
    // On a short screen the photo becomes a thumbnail, so the sizes stay in
    // reach without scrolling.
    <div className="[container-type:size] min-h-44 flex-1">
      <ul
        className="flex h-full snap-x snap-mandatory scroll-px-4 gap-2.5 overflow-x-auto overscroll-x-contain px-4 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        // A new answer starts at its best match, not where the last was left.
        key={products[0]?.id}
      >
        {products.map((product) => (
          <li
            className={cn(
              "flex max-h-[26rem] shrink-0 snap-start flex-col overflow-y-auto rounded-[20px] bg-zinc-100 p-3 [@container(max-height:17rem)]:h-fit [@container(max-height:17rem)]:max-h-full",
              products.length === 1 ? "w-full" : "w-[72%] max-w-[17rem]",
              arrive
            )}
            key={product.id}
          >
            <button
              className="flex min-h-0 flex-1 cursor-pointer flex-col rounded-[14px] text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] [@container(max-height:17rem)]:flex-none [@container(max-height:17rem)]:flex-row [@container(max-height:17rem)]:items-center [@container(max-height:17rem)]:gap-3"
              onClick={() => void shop.tapProduct(product.id)}
              type="button"
            >
              <ProductPhoto
                className="mb-2.5 min-h-0 w-full flex-1 basis-24 bg-white [@container(max-height:17rem)]:mb-0 [@container(max-height:17rem)]:size-16 [@container(max-height:17rem)]:flex-none"
                faded={!product.available}
                url={product.imageUrl}
              />
              <span className="flex min-w-0 shrink-0 flex-col [@container(max-height:17rem)]:shrink">
                <NameAndPrice product={product} />
              </span>
            </button>
            <div className="mt-2.5 shrink-0">
              <Choices product={product} shop={shop} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
