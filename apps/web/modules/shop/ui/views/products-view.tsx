"use client"

import { useMemo, useState } from "react"
import { useMutation, useQuery } from "convex/react"
import { ClipboardPasteIcon, PlusIcon, XIcon } from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { searchProducts } from "@workspace/backend/lib/shop"
import { Button } from "@workspace/ui/components/button"
import { Checkbox } from "@workspace/ui/components/checkbox"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Switch } from "@workspace/ui/components/switch"

import {
  ConsolePage,
  ConsoleSearch,
} from "@/modules/dashboard/ui/components/console"
import { InstantShopStep } from "@/modules/instant-shop/ui/components/claim-step"
import {
  ImportSheet,
  type ImportStart,
} from "@/modules/product-import/ui/components/import-sheet"
import {
  ChannelImportButton,
  ProductImportButton,
} from "@/modules/product-import/ui/components/product-import"
import { PageBar, ReportQuiet } from "@/modules/dashboard/ui/components/report"
import { SkeletonRows } from "@/modules/dashboard/ui/components/report-skeleton"
import "@/modules/dashboard/ui/styles/report.css"

import { errorText, useMoney } from "../../lib/money"
import { DeliverySheet, type ShopSettings } from "../components/delivery-sheet"
import { PasteSheet } from "../components/paste-sheet"
import { ProductSheet, type ShopProduct } from "../components/product-sheet"
import { MonthlyRow } from "../components/monthly-row"
import { SaleList } from "../components/sale-list"
import { SalePrice } from "../components/sale-price"
import { SaleSheet } from "../components/sale-sheet"
import { ProductPhoto } from "../components/shop-parts"
import { ShopPageRow } from "../components/shop-page-row"
import "../styles/orders.css"
import "../styles/shop.css"

const SEARCH_FROM = 8

const ROW_GRID =
  "grid grid-cols-[1rem_2.75rem_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-1 px-5 py-3 sm:px-6"

/** How many are left, in words, and whether that is a problem. */
const stockOf = (product: ShopProduct) => {
  if (product.options?.length) {
    const left = product.options.filter((option) => option.stock !== 0)
    return left.length ? null : "Sold out"
  }

  return product.stock === undefined
    ? "Always available"
    : product.stock === 0
      ? "Sold out"
      : `${product.stock} left`
}

const ProductRow = ({
  product,
  isChosen,
  onChoose,
  onOpen,
}: {
  product: ShopProduct
  isChosen: boolean
  onChoose: (isChosen: boolean) => void
  onOpen: () => void
}) => {
  const setActive = useMutation(api.private.products.setActive)
  const stock = stockOf(product)

  return (
    <li
      className={`shop-row ${ROW_GRID}`}
      data-muted={product.isActive ? undefined : ""}
    >
      <Checkbox
        aria-label={`Choose the product ${product.name}`}
        checked={isChosen}
        className="relative z-10"
        onCheckedChange={(checked) => onChoose(checked === true)}
      />
      <ProductPhoto className="shop-row-fade" url={product.imageUrl} />
      <button
        className="shop-row-open shop-row-fade min-w-0"
        onClick={onOpen}
        type="button"
      >
        <span
          className="block truncate text-[0.9375rem] font-semibold"
          translate="no"
        >
          {product.name}
        </span>
        {product.description ? (
          <span
            className="block truncate text-[0.8125rem] text-muted-foreground"
            translate="no"
          >
            {product.description}
          </span>
        ) : null}
      </button>

      <p className="shop-row-fade col-start-3 min-w-0 truncate text-[0.8125rem] text-muted-foreground">
        {stock ? (
          <span className={stock === "Sold out" ? "text-destructive" : ""}>
            {stock}
          </span>
        ) : (
          <span translate="no">
            {product.options!.map((option, index) => (
              <span key={option.name}>
                {index ? ", " : ""}
                <span
                  className={
                    option.stock === 0 ? "line-through opacity-60" : ""
                  }
                >
                  {option.name}
                </span>
                {option.stock ? ` (${option.stock})` : ""}
              </span>
            ))}
          </span>
        )}
      </p>
      <p className="shop-row-fade col-start-3 text-[0.9375rem] font-semibold tabular-nums">
        <SalePrice product={product} />
      </p>
      <Switch
        aria-label="On sale"
        checked={product.isActive}
        className="relative z-10 col-start-4 row-start-1 justify-self-end"
        onCheckedChange={(isActive) =>
          void setActive({ productId: product._id, isActive }).catch(
            (error: unknown) =>
              toast.error(errorText(error, "Couldn't save. Try again."))
          )
        }
      />
    </li>
  )
}

/** Whether the assistant sells, and on what terms, in one line. */
const SellingBar = ({
  settings,
  onEditDelivery,
}: {
  settings: ShopSettings
  onEditDelivery: () => void
}) => {
  const money = useMoney()
  const saveSettings = useMutation(api.private.products.saveSettings)

  return (
    <section className="report-panel flex flex-wrap items-center gap-x-5 gap-y-4 px-5 py-4 sm:px-6">
      <Switch
        aria-label="Sell in chat"
        checked={settings.takesOrders}
        onCheckedChange={(takesOrders) =>
          void saveSettings({
            takesOrders,
            deliveryFee: settings.deliveryFee,
            freeDeliveryFrom: settings.freeDeliveryFrom,
            deliveryNote: settings.deliveryNote,
          }).catch((error: unknown) =>
            toast.error(errorText(error, "Couldn't save. Try again."))
          )
        }
      />
      <div className="min-w-[min(100%,14rem)] flex-1">
        <h2 className="text-[0.9375rem] leading-snug font-semibold">
          {settings.takesOrders
            ? "Your assistant sells these in chat"
            : "Selling in chat is off"}
        </h2>
        <p className="mt-0.5 text-[0.8125rem] leading-relaxed text-muted-foreground">
          {settings.deliveryFee
            ? settings.freeDeliveryFrom
              ? `Delivery ${money(settings.deliveryFee)}, free from ${money(settings.freeDeliveryFrom)}. Cash on delivery.`
              : `Delivery ${money(settings.deliveryFee)}. Cash on delivery.`
            : "Free delivery. Cash on delivery."}
        </p>
      </div>
      <Button onClick={onEditDelivery} size="sm" variant="secondary">
        Delivery settings
      </Button>
    </section>
  )
}

const ProductsEmpty = ({
  onAdd,
  onImport,
  onPaste,
}: {
  onAdd: () => void
  onImport: (from: "photos" | "channel") => void
  onPaste: () => void
}) => (
  <section className="report-panel grid items-center gap-10 px-6 py-9 sm:px-10 sm:py-12 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-16">
    <div>
      <h2 className="max-w-[18ch] text-[1.75rem] leading-[1.12] font-bold tracking-[-0.035em] text-balance">
        Add what you sell. Your assistant takes the orders.
      </h2>
      <p className="mt-3 max-w-[46ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
        It answers with your prices and photos, asks for the address and phone,
        and sends you the finished order.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button onClick={onAdd} size="lg">
          <PlusIcon data-icon="inline-start" />
          Add your first product
        </Button>
        <ChannelImportButton onClick={() => onImport("channel")} size="lg" />
        <ProductImportButton onClick={() => onImport("photos")} size="lg" />
        <Button onClick={onPaste} size="lg" variant="secondary">
          Paste a list
        </Button>
      </div>
    </div>
    <div className="shop-example w-full lg:w-[24rem]">
      <p data-from="customer">Do you have white trainers in 42?</p>
      <p data-from="assistant">
        Yes, one pair left. They&apos;re 690 000 so&apos;m. Where should we
        deliver?
      </p>
      <p data-from="customer">Chilonzor 9, building 12</p>
    </div>
  </section>
)

export const ProductsView = () => {
  const shop = useQuery(api.private.products.getShop, {})
  const [search, setSearch] = useState("")
  const [editing, setEditing] = useState<ShopProduct | "new" | null>(null)
  const [isPasting, setIsPasting] = useState(false)
  const [importing, setImporting] = useState<ImportStart | null>(null)
  const [isEditingDelivery, setIsEditingDelivery] = useState(false)
  const [chosenIds, setChosenIds] = useState<ReadonlySet<string>>(new Set())
  const [isStartingSale, setIsStartingSale] = useState(false)

  const wanted = search.trim().toLowerCase()
  const shown = useMemo(() => {
    const products = shop?.products ?? []

    if (!wanted) {
      return products
    }

    const exact = products.filter((product) =>
      `${product.name} ${product.description ?? ""}`
        .toLowerCase()
        .includes(wanted)
    )

    return exact.length ? exact : searchProducts(products, wanted)
  }, [shop?.products, wanted])
  const hasProducts = Boolean(shop?.products.length)
  const chosen = (shop?.products ?? []).filter((product) =>
    chosenIds.has(product._id)
  )
  const onSale = (shop?.products ?? []).filter(
    (product) => product.regularPrice !== undefined
  )

  return (
    <ConsolePage width="narrow">
      <div className="report flex flex-col gap-4">
        <PageBar
          actions={
            hasProducts ? (
              <>
                <ChannelImportButton
                  onClick={() => setImporting({ from: "channel" })}
                />
                <ProductImportButton
                  onClick={() => setImporting({ from: "photos" })}
                />
                <Button onClick={() => setIsPasting(true)} variant="secondary">
                  <ClipboardPasteIcon data-icon="inline-start" />
                  Paste a list
                </Button>
                <Button onClick={() => setEditing("new")}>
                  <PlusIcon data-icon="inline-start" />
                  Add product
                </Button>
              </>
            ) : null
          }
          hint="What you sell, at your prices. Your assistant offers these to customers and never makes up a price."
          title="Products"
        />

        <InstantShopStep />

        {shop === undefined ? (
          <div className="report-panel p-5">
            <Skeleton className="mb-5 h-9 w-64 rounded-lg" />
            <SkeletonRows count={6} trailing={2} />
          </div>
        ) : !hasProducts ? (
          <ProductsEmpty
            onAdd={() => setEditing("new")}
            onImport={(from) => setImporting({ from })}
            onPaste={() => setIsPasting(true)}
          />
        ) : (
          <>
            <SellingBar
              onEditDelivery={() => setIsEditingDelivery(true)}
              settings={shop.settings}
            />
            <ShopPageRow />
            <MonthlyRow
              examplePrice={Math.max(
                ...shop.products.map((product) => product.price)
              )}
              settings={shop.settings}
            />
            {onSale.length ? (
              <SaleList onOpen={setEditing} products={onSale} />
            ) : null}
            <section className="report-panel overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
                <h2 className="report-section-title">
                  {shop.products.length === 1
                    ? "1 product"
                    : `${shop.products.length} products`}
                </h2>
                {shop.products.length >= SEARCH_FROM ? (
                  <ConsoleSearch
                    aria-label="Search products"
                    className="w-full sm:w-64"
                    onChange={setSearch}
                    placeholder="Search products"
                    value={search}
                  />
                ) : null}
              </div>
              {shown.length ? (
                <ul>
                  {shown.map((product) => (
                    <ProductRow
                      isChosen={chosenIds.has(product._id)}
                      key={product._id}
                      onChoose={(isChosen) =>
                        setChosenIds((current) => {
                          const next = new Set(current)
                          if (isChosen) next.add(product._id)
                          else next.delete(product._id)
                          return next
                        })
                      }
                      onOpen={() => setEditing(product)}
                      product={product}
                    />
                  ))}
                </ul>
              ) : (
                <ReportQuiet>No product matches your search.</ReportQuiet>
              )}
            </section>
            {chosen.length ? (
              <div
                aria-label="Chosen products"
                className="order-bulk"
                role="group"
              >
                <Button
                  aria-label="Clear choice"
                  onClick={() => setChosenIds(new Set())}
                  size="icon-sm"
                  variant="ghost"
                >
                  <XIcon />
                </Button>
                <p aria-live="polite" className="mr-auto text-sm font-semibold">
                  {chosen.length === 1
                    ? "1 product chosen"
                    : `${chosen.length} products chosen`}
                </p>
                {chosen.length < shown.length ? (
                  <Button
                    onClick={() =>
                      setChosenIds(new Set(shown.map((item) => item._id)))
                    }
                    size="sm"
                    variant="ghost"
                  >
                    Choose all
                  </Button>
                ) : null}
                <Button onClick={() => setIsStartingSale(true)} size="sm">
                  Put on sale
                </Button>
              </div>
            ) : null}
          </>
        )}
      </div>

      {editing ? (
        <ProductSheet
          onClose={() => setEditing(null)}
          product={editing === "new" ? null : editing}
        />
      ) : null}
      {importing ? (
        <ImportSheet onClose={() => setImporting(null)} start={importing} />
      ) : null}
      {isStartingSale && chosen.length ? (
        <SaleSheet
          onClose={() => setIsStartingSale(false)}
          onStarted={() => {
            setIsStartingSale(false)
            setChosenIds(new Set())
          }}
          products={chosen}
        />
      ) : null}
      {isPasting ? <PasteSheet onClose={() => setIsPasting(false)} /> : null}
      {isEditingDelivery && shop ? (
        <DeliverySheet
          onClose={() => setIsEditingDelivery(false)}
          settings={shop.settings}
        />
      ) : null}
    </ConsolePage>
  )
}
