"use client"

import { useEffect, useRef, useState } from "react"
import { useMutation } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import { ImagePlusIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import { daysUntilHonest, lastSaleDay } from "@workspace/backend/lib/sale"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { Textarea } from "@workspace/ui/components/textarea"

import { GoesWithField } from "@/modules/loyalty/ui/components/goes-with-field"

import { errorText, useMoney } from "../../lib/money"
import { prepareProductPhoto } from "../../lib/photo"
import { dayOf, useDayLabel } from "../../lib/promo-date"
import { FormField, NumberInput, ProductPhoto } from "./shop-parts"

export type ShopProduct = FunctionReturnType<
  typeof api.private.products.getShop
>["products"][number]

type OptionDraft = { key: number; name: string; stock: number | undefined }

/** Adds a product, or edits the one it was opened with. */
export const ProductSheet = ({
  product,
  onClose,
}: {
  product: ShopProduct | null
  onClose: () => void
}) => {
  const create = useMutation(api.private.products.create)
  const update = useMutation(api.private.products.update)
  const remove = useMutation(api.private.products.remove)
  const generateUploadUrl = useMutation(
    api.private.products.generateImageUploadUrl
  )

  const [name, setName] = useState(product?.name ?? "")
  // On a sale the list charges the lower price; this field is the normal one.
  const [price, setPrice] = useState(product?.regularPrice ?? product?.price)
  const [salePrice, setSalePrice] = useState(
    product?.regularPrice ? product.price : undefined
  )
  const [saleLastDay, setSaleLastDay] = useState(
    product?.saleEndsAt ? lastSaleDay(product.saleEndsAt) : ""
  )
  const [isSaleTouched, setIsSaleTouched] = useState(false)
  const [now] = useState(() => Date.now())
  const [description, setDescription] = useState(product?.description ?? "")
  const [stock, setStock] = useState(product?.stock)
  const [options, setOptions] = useState<OptionDraft[]>(() =>
    (product?.options ?? []).map((option, key) => ({
      key,
      name: option.name,
      stock: option.stock,
    }))
  )
  const [goesWith, setGoesWith] = useState(product?.goesWith ?? [])
  const money = useMoney()
  const dayLabel = useDayLabel()
  const nextKey = useRef(options.length)
  const fileInput = useRef<HTMLInputElement>(null)
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null)
  const [isPhotoRemoved, setIsPhotoRemoved] = useState(false)
  const [isOver, setIsOver] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)

  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo.url)
    },
    [photo]
  )

  const photoUrl =
    photo?.url ?? (isPhotoRemoved ? null : (product?.imageUrl ?? null))
  const hasOptions = options.length > 0
  const today = dayOf(now)
  const daysToWait =
    product && price && !product.regularPrice
      ? daysUntilHonest(price, product.raised, now)
      : 0
  const saleHint =
    !salePrice || !price
      ? "Leave it empty when there is no sale."
      : salePrice >= price
        ? "The sale price has to be lower than the normal price."
        : daysToWait > 0
          ? daysToWait === 1
            ? "You raised this price less than 7 days ago, so it can't be crossed out yet. 1 more day."
            : `You raised this price less than 7 days ago, so it can't be crossed out yet. ${daysToWait} more days.`
          : saleLastDay
            ? `Customers see ${money(price)} crossed out and pay ${money(salePrice)} until ${dayLabel(saleLastDay, saleLastDay)}.`
            : `Customers see ${money(price)} crossed out and pay ${money(salePrice)} until you end it.`

  const choosePhoto = async (file: File | undefined) => {
    if (!file) return

    try {
      const blob = await prepareProductPhoto(file)
      setPhoto({ blob, url: URL.createObjectURL(blob) })
      setIsPhotoRemoved(false)
    } catch {
      toast.error("That photo couldn't be opened. Try a JPG or PNG.")
    }
  }

  const addOption = () => {
    const key = nextKey.current
    nextKey.current += 1
    setOptions((current) => [...current, { key, name: "", stock: undefined }])
    // The new row is where the owner types next.
    requestAnimationFrame(() =>
      document.getElementById(`product-option-${key}`)?.focus()
    )
  }

  const changeOption = (key: number, change: Partial<OptionDraft>) =>
    setOptions((current) =>
      current.map((option) =>
        option.key === key ? { ...option, ...change } : option
      )
    )

  const save = async (event: React.FormEvent) => {
    event.preventDefault()

    if (!price) {
      document.getElementById("product-price")?.focus()
      return
    }

    setIsSaving(true)

    try {
      let imageStorageId: Id<"_storage"> | undefined

      if (photo) {
        const response = await fetch(await generateUploadUrl(), {
          method: "POST",
          headers: { "content-type": photo.blob.type },
          body: photo.blob,
        })

        if (!response.ok) {
          throw new Error("Upload failed")
        }

        imageStorageId = (await response.json()).storageId
      }

      const fields = {
        name,
        price,
        description: description.trim() || undefined,
        stock: hasOptions ? undefined : stock,
        options: options
          .filter((option) => option.name.trim())
          .map((option) => ({ name: option.name, stock: option.stock })),
        goesWith,
      }

      if (product) {
        const isPriceChanged =
          product.regularPrice !== undefined && price !== product.regularPrice

        await update({
          productId: product._id,
          ...fields,
          // Left out unless it was changed here, so that saving a description
          // cannot bring back a sale that has ended meanwhile.
          ...(isSaleTouched || isPriceChanged
            ? {
                sale: salePrice
                  ? { price: salePrice, lastDay: saleLastDay || undefined }
                  : null,
              }
            : {}),
          imageStorageId:
            imageStorageId ??
            (isPhotoRemoved && product.imageUrl ? null : undefined),
        })
      } else {
        await create({ ...fields, imageStorageId })
      }

      toast.success(product ? "Saved" : "Product added")
      onClose()
    } catch (error) {
      toast.error(errorText(error, "Couldn't save the product. Try again."))
      setIsSaving(false)
    }
  }

  const deleteProduct = async () => {
    if (!product) return

    try {
      await remove({ productId: product._id })
      toast.success("Product deleted")
      onClose()
    } catch (error) {
      toast.error(errorText(error, "Couldn't delete the product. Try again."))
    }
  }

  return (
    <Sheet onOpenChange={(open) => !open && onClose()} open>
      <SheetContent className="gap-0 p-0 sm:max-w-[440px]!" side="right">
        <SheetHeader className="px-5 pt-5 pb-3">
          <SheetTitle className="text-[1.1875rem] tracking-[-0.02em]">
            {product ? "Edit product" : "New product"}
          </SheetTitle>
          <SheetDescription>
            Your assistant tells customers exactly what you write here.
          </SheetDescription>
        </SheetHeader>

        <form className="flex min-h-0 flex-1 flex-col" onSubmit={save}>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-3">
            <div className="relative">
              <button
                className="shop-drop"
                data-over={isOver ? "" : undefined}
                onClick={() => fileInput.current?.click()}
                onDragLeave={() => setIsOver(false)}
                onDragOver={(event) => {
                  event.preventDefault()
                  setIsOver(true)
                }}
                onDrop={(event) => {
                  event.preventDefault()
                  setIsOver(false)
                  void choosePhoto(event.dataTransfer.files[0])
                }}
                type="button"
              >
                {photoUrl ? (
                  <ProductPhoto className="size-20 bg-card" url={photoUrl} />
                ) : (
                  <span className="shop-photo size-20 bg-card">
                    <ImagePlusIcon className="size-5" strokeWidth={1.8} />
                  </span>
                )}
                <span className="min-w-0 pr-8">
                  <span className="block text-sm font-semibold">
                    {photoUrl ? "Change photo" : "Add a photo"}
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                    Customers see it in the chat
                  </span>
                </span>
              </button>
              {photoUrl ? (
                <Button
                  aria-label="Remove photo"
                  className="absolute top-2 right-2"
                  onClick={() => {
                    setPhoto(null)
                    setIsPhotoRemoved(true)
                  }}
                  size="icon-sm"
                  type="button"
                  variant="ghost"
                >
                  <XIcon />
                </Button>
              ) : null}
              <input
                accept="image/*"
                className="hidden"
                onChange={(event) => {
                  void choosePhoto(event.target.files?.[0])
                  event.target.value = ""
                }}
                ref={fileInput}
                type="file"
              />
            </div>

            <FormField id="product-name" label="Name">
              <Input
                autoFocus={!product}
                id="product-name"
                maxLength={120}
                onChange={(event) => setName(event.target.value)}
                required
                value={name}
              />
            </FormField>

            <FormField
              id="product-price"
              label={salePrice ? "Normal price" : "Price"}
            >
              <NumberInput
                id="product-price"
                onChange={setPrice}
                required
                suffix="so'm"
                value={price}
              />
            </FormField>

            {product ? (
              <>
                <FormField
                  hint={saleHint}
                  id="product-sale-price"
                  label="Sale price"
                >
                  <NumberInput
                    id="product-sale-price"
                    onChange={(value) => {
                      setSalePrice(value)
                      setIsSaleTouched(true)
                    }}
                    suffix="so'm"
                    value={salePrice}
                  />
                </FormField>
                {salePrice ? (
                  <FormField
                    hint="After this day the normal price comes back by itself. Leave it empty to end the sale yourself."
                    id="product-sale-day"
                    label="Last day"
                  >
                    <Input
                      id="product-sale-day"
                      min={today}
                      onChange={(event) => {
                        setSaleLastDay(event.target.value)
                        setIsSaleTouched(true)
                      }}
                      type="date"
                      value={saleLastDay}
                    />
                  </FormField>
                ) : null}
              </>
            ) : null}

            <FormField
              hint="Material, colour, warranty: whatever customers ask about."
              id="product-description"
              label="Description"
            >
              <Textarea
                id="product-description"
                maxLength={1000}
                onChange={(event) => setDescription(event.target.value)}
                rows={3}
                value={description}
              />
            </FormField>

            {hasOptions ? (
              <div className="space-y-2">
                <div className="grid grid-cols-[minmax(0,1fr)_6.5rem_1.75rem] gap-2 text-sm font-medium">
                  <span>Sizes or colours</span>
                  <span>How many left</span>
                </div>
                {options.map((option, index) => (
                  <div
                    className="grid grid-cols-[minmax(0,1fr)_6.5rem_1.75rem] items-center gap-2"
                    key={option.key}
                  >
                    <Input
                      aria-label={`Option ${index + 1}`}
                      id={`product-option-${option.key}`}
                      maxLength={40}
                      onChange={(event) =>
                        changeOption(option.key, { name: event.target.value })
                      }
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault()
                          addOption()
                        }
                      }}
                      value={option.name}
                    />
                    <NumberInput
                      aria-label="How many left"
                      onChange={(value) =>
                        changeOption(option.key, { stock: value })
                      }
                      placeholder="—"
                      value={option.stock}
                    />
                    <Button
                      aria-label="Remove option"
                      onClick={() =>
                        setOptions((current) =>
                          current.filter((item) => item.key !== option.key)
                        )
                      }
                      size="icon-sm"
                      type="button"
                      variant="ghost"
                    >
                      <XIcon />
                    </Button>
                  </div>
                ))}
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Leave the number empty if you don&apos;t count it.
                </p>
              </div>
            ) : (
              <FormField
                hint="Leave it empty if you don't count it. When it reaches zero, your assistant says it's sold out."
                id="product-stock"
                label="How many left"
              >
                <NumberInput
                  id="product-stock"
                  onChange={setStock}
                  value={stock}
                />
              </FormField>
            )}

            <Button
              onClick={addOption}
              size="sm"
              type="button"
              variant="secondary"
            >
              <PlusIcon data-icon="inline-start" />
              {hasOptions ? "Add another" : "Add sizes or colours"}
            </Button>

            <GoesWithField
              onChange={setGoesWith}
              productId={product?._id}
              value={goesWith}
            />
          </div>

          <div className="flex items-center gap-2 border-t border-[var(--console-hairline-soft)] px-5 py-4">
            <Button disabled={isSaving} type="submit">
              {isSaving ? "Saving…" : product ? "Save" : "Add product"}
            </Button>
            <Button onClick={onClose} type="button" variant="ghost">
              Cancel
            </Button>
            {product ? (
              <Button
                aria-label="Delete product"
                className="ml-auto text-muted-foreground hover:text-destructive"
                onClick={() => setIsConfirmingDelete(true)}
                size="icon-lg"
                type="button"
                variant="ghost"
              >
                <Trash2Icon />
              </Button>
            ) : null}
          </div>
        </form>

        <AlertDialog
          onOpenChange={setIsConfirmingDelete}
          open={isConfirmingDelete}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this product?</AlertDialogTitle>
              <AlertDialogDescription>
                Your assistant stops offering it. Orders already placed stay as
                they are.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep it</AlertDialogCancel>
              <AlertDialogAction onClick={deleteProduct} variant="destructive">
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </SheetContent>
    </Sheet>
  )
}
