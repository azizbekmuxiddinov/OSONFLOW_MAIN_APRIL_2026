import { Button } from "@workspace/ui/components/button"
import { formatShopPrice } from "@workspace/ui/lib/shop-window"
import { useOrderInChat, useShopCopy } from "../../hooks/use-shop"
import type { VoiceShop, VoiceShopView } from "../../hooks/use-voice-shop"
import { useWidgetWords } from "../../hooks/use-widget-words"
import { ProductPhoto } from "./product-parts"
import { VoiceBasket, VoiceOrderPlaced } from "./voice-order"

/** After hanging up: the order, or what is left to finish, then what was seen. */
export const VoiceRecap = ({
  shop,
  view,
}: {
  shop: VoiceShop
  view: VoiceShopView
}) => {
  const { language, words } = useWidgetWords()
  const { copy } = useShopCopy()
  const { isOrdering, orderInChat } = useOrderInChat()
  const isUnfinished = view.lines.length > 0
  const hasPhotos = view.seen.some((product) => product.imageUrl)

  const continueInChat = () =>
    void orderInChat(
      copy.orderMessage(
        view.lines
          .map(
            (line) =>
              `${line.name}${line.option ? `, ${line.option}` : ""} × ${line.quantity}`
          )
          .join("; ")
      )
    )

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6">
      {view.order ? <VoiceOrderPlaced order={view.order} /> : null}

      {isUnfinished ? (
        <section className={view.order ? "mt-6" : undefined}>
          <h2 className="mb-2.5 text-lg font-bold tracking-tight">
            {words.notFinished}
          </h2>
          <VoiceBasket view={view} />
          <Button
            className="mt-3 h-12 w-full rounded-full text-[15px] font-semibold"
            disabled={isOrdering}
            onClick={continueInChat}
            type="button"
          >
            {words.continueInChat}
          </Button>
          <Button
            className="mt-1 h-12 w-full rounded-full text-[15px] font-semibold hover:bg-zinc-100"
            onClick={shop.openForm}
            type="button"
            variant="ghost"
          >
            {words.orderHere}
          </Button>
        </section>
      ) : null}

      {view.seen.length > 0 ? (
        <section className="mt-6">
          <h2 className="mb-1 text-[13px] text-zinc-600">
            {words.seenProducts}
          </h2>
          <ul>
            {view.seen.map((product) => (
              <li
                className="flex items-center gap-3 border-b border-zinc-100 py-2.5 text-[15px] last:border-0"
                key={product.id}
              >
                {hasPhotos ? (
                  <ProductPhoto
                    className="size-12 shrink-0 rounded-[10px]"
                    faded={!product.available}
                    url={product.imageUrl}
                  />
                ) : null}
                <span className="min-w-0 flex-1 break-words text-zinc-950">
                  {product.name}
                </span>
                <span className="shrink-0 text-zinc-600 tabular-nums">
                  {product.available
                    ? formatShopPrice(product.price, language)
                    : copy.soldOut}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
