"use client"

import { useState } from "react"
import { useMutation, useQuery } from "convex/react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import { MAX_POST_WORDS } from "@workspace/backend/lib/channelPost"
import { Button } from "@workspace/ui/components/button"
import { Checkbox } from "@workspace/ui/components/checkbox"
import { Input } from "@workspace/ui/components/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { Tabs, TabsList, TabsTrigger } from "@workspace/ui/components/tabs"
import { Textarea } from "@workspace/ui/components/textarea"

import { SkeletonRows } from "@/modules/dashboard/ui/components/report-skeleton"
import { errorText, useMoney } from "@/modules/shop/lib/money"
import { dayOf } from "@/modules/shop/lib/promo-date"
import {
  FormField,
  ProductPhoto,
} from "@/modules/shop/ui/components/shop-parts"

import { clockOf, momentOf, useMoment } from "../../lib/when"
import { PostPreview } from "./post-preview"

const MAX_SERIES = 10
const SEARCH_FROM = 8
const HOUR_MS = 60 * 60 * 1000

export type PostLanguage = "uz" | "ru" | "en"

/** Where the button under a post goes. */
export type ButtonPlace = "telegram_shop" | "page" | "chat" | "none"

const BUTTON_OPENS: Record<ButtonPlace, string> = {
  telegram_shop: "The button opens this product in your shop inside Telegram.",
  page: "The button opens this product on your shop page.",
  chat: "The button opens a chat with your bot, which shows this product.",
  none: "There is no button: customers have nowhere to order yet.",
}

/** Names of languages are written in themselves. */
const LANGUAGES: [PostLanguage, string][] = [
  ["uz", "O'zbekcha"],
  ["ru", "Русский"],
  ["en", "English"],
]

/** Choose, see, send: one product now, or several one after another. */
export const PostSheet = ({
  channel,
  place,
  onClose,
}: {
  place: ButtonPlace
  channel: { name: string; language: PostLanguage; words: string }
  onClose: () => void
}) => {
  const money = useMoney()
  const moment = useMoment()
  const schedule = useMutation(api.private.telegramChannel.schedule)
  const [language, setLanguage] = useState(channel.language)
  const products = useQuery(api.private.telegramChannel.listForPosting, {
    language,
  })
  const [chosen, setChosen] = useState<Id<"products">[]>([])
  const [shown, setShown] = useState<Id<"products"> | null>(null)
  const [search, setSearch] = useState("")
  const [words, setWords] = useState(channel.words)
  const [isLater, setIsLater] = useState(false)
  const [later] = useState(
    () => Math.ceil((Date.now() + HOUR_MS) / HOUR_MS) * HOUR_MS
  )
  const [day, setDay] = useState(() => dayOf(later))
  const [clock, setClock] = useState(() => clockOf(later))
  const [every, setEvery] = useState<"hour" | "day">("day")
  const [isSaving, setIsSaving] = useState(false)

  const wanted = search.trim().toLowerCase()
  const listed = (products ?? []).filter(
    (product) => !wanted || product.name.toLowerCase().includes(wanted)
  )
  const current = products?.find(
    (product) => product.id === (shown ?? chosen[0])
  )
  const start = momentOf(day, clock)
  const isTimeRight = !isLater || start > Date.now() - 60_000

  const toggle = (id: Id<"products">) => {
    const isChosen = chosen.includes(id)

    setChosen(
      isChosen ? chosen.filter((item) => item !== id) : [...chosen, id]
    )
    setShown(isChosen ? null : id)
  }

  const save = async () => {
    setIsSaving(true)

    try {
      await schedule({
        productIds: chosen,
        words,
        language,
        every,
        ...(isLater ? { sendAt: start } : {}),
      })
      toast.success(
        isLater
          ? "Planned"
          : chosen.length === 1
            ? "On its way to the channel"
            : "The first one is on its way to the channel"
      )
      onClose()
    } catch (error) {
      toast.error(errorText(error, "Couldn't post it. Try again."))
      setIsSaving(false)
    }
  }

  return (
    <Sheet onOpenChange={(open) => !open && onClose()} open>
      <SheetContent className="gap-0 p-0 sm:max-w-[520px]!" side="right">
        <SheetHeader className="px-5 pt-5 pb-3">
          <SheetTitle className="text-[1.1875rem] tracking-[-0.02em]">
            Post to the channel
          </SheetTitle>
          <SheetDescription>
            {`Your bot posts it to @${channel.name} with a button to order.`}
          </SheetDescription>
        </SheetHeader>

        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
        >
          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-3">
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">
                {chosen.length > 1
                  ? `${chosen.length} products, one after another`
                  : "What to post"}
              </legend>
              {(products?.length ?? 0) >= SEARCH_FROM ? (
                <Input
                  aria-label="Search products"
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search products"
                  value={search}
                />
              ) : null}
              {products === undefined ? (
                <SkeletonRows count={3} trailing={1} />
              ) : listed.length ? (
                <ul className="channel-choice">
                  {listed.map((product) => (
                    <li key={product.id}>
                      <label>
                        <Checkbox
                          checked={chosen.includes(product.id)}
                          disabled={
                            !chosen.includes(product.id) &&
                            chosen.length >= MAX_SERIES
                          }
                          onCheckedChange={() => toggle(product.id)}
                        />
                        <ProductPhoto
                          className="size-9 rounded-[10px]"
                          url={product.imageUrl}
                        />
                        <span
                          className="min-w-0 flex-1 truncate text-sm font-medium"
                          translate="no"
                        >
                          {product.name}
                        </span>
                        <span className="text-[0.8125rem] text-muted-foreground tabular-nums">
                          {money(product.price)}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {products.length
                    ? "No product matches your search."
                    : "Nothing is on sale right now."}
                </p>
              )}
            </fieldset>

            {current ? (
              <div className="space-y-2">
                <p className="text-sm font-medium">How it will look</p>
                <PostPreview
                  imageUrl={current.imageUrl}
                  parts={{
                    ...current.parts,
                    words: words.trim() || null,
                    button: place === "none" ? null : current.parts.button,
                  }}
                />
                <p className="text-[0.8125rem] leading-relaxed text-muted-foreground">
                  {BUTTON_OPENS[place]}
                </p>
                {current.imageUrl ? null : (
                  <p className="text-[0.8125rem] leading-relaxed text-muted-foreground">
                    This product has no photo, so only the words go out.
                  </p>
                )}
              </div>
            ) : null}

            <FormField
              hint="It stays under your next posts too, until you change it."
              id="post-words"
              label="Your own line"
            >
              <Textarea
                id="post-words"
                maxLength={MAX_POST_WORDS}
                onChange={(event) => setWords(event.target.value)}
                placeholder="For example: we deliver in Tashkent the same day"
                rows={3}
                value={words}
              />
            </FormField>

            <div className="space-y-1.5">
              <p className="text-sm font-medium" id="post-language">
                Language of the post
              </p>
              <Tabs
                onValueChange={(value) => setLanguage(value as PostLanguage)}
                value={language}
              >
                <TabsList aria-labelledby="post-language">
                  {LANGUAGES.map(([code, name]) => (
                    <TabsTrigger key={code} translate="no" value={code}>
                      {name}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <p className="text-sm font-medium" id="post-when">
                  When
                </p>
                <Tabs
                  onValueChange={(value) => setIsLater(value === "later")}
                  value={isLater ? "later" : "now"}
                >
                  <TabsList aria-labelledby="post-when">
                    <TabsTrigger value="now">Now</TabsTrigger>
                    <TabsTrigger value="later">Choose a time</TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
              {isLater ? (
                <>
                  <FormField id="post-day" label="Day">
                    <Input
                      id="post-day"
                      min={dayOf(Date.now())}
                      onChange={(event) => setDay(event.target.value)}
                      required
                      type="date"
                      value={day}
                    />
                  </FormField>
                  <FormField id="post-time" label="Time">
                    <Input
                      id="post-time"
                      onChange={(event) => setClock(event.target.value)}
                      required
                      type="time"
                      value={clock}
                    />
                  </FormField>
                  {isTimeRight ? null : (
                    <p className="text-[0.8125rem] text-destructive">
                      This time has already passed.
                    </p>
                  )}
                </>
              ) : null}
            </div>

            {chosen.length > 1 ? (
              <div className="space-y-1.5">
                <p className="text-sm font-medium" id="post-every">
                  How often
                </p>
                <Tabs
                  onValueChange={(value) => setEvery(value as "hour" | "day")}
                  value={every}
                >
                  <TabsList aria-labelledby="post-every">
                    <TabsTrigger value="day">One a day</TabsTrigger>
                    <TabsTrigger value="hour">One an hour</TabsTrigger>
                  </TabsList>
                </Tabs>
                {isTimeRight ? (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {`The last one goes out on ${moment(
                      (isLater ? start : Date.now()) +
                        (chosen.length - 1) *
                          (every === "day" ? 24 * HOUR_MS : HOUR_MS)
                    )}.`}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-2 border-t border-[var(--console-hairline-soft)] px-5 py-4">
            <Button
              disabled={isSaving || !chosen.length || !isTimeRight}
              type="submit"
            >
              {isLater ? "Plan it" : "Post now"}
            </Button>
            <Button onClick={onClose} type="button" variant="ghost">
              Cancel
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
