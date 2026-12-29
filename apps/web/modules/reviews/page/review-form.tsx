"use client"

import { useRef, useState } from "react"
import { PlusIcon, StarIcon, XIcon } from "lucide-react"

import {
  saleUntil,
  SHOP_LANGUAGES,
  type ShopLanguage,
} from "@workspace/ui/lib/shop-window"

import { REVIEW_PAGE_COPY } from "./copy"
import type { PhotoAnswer, ReviewItem, ReviewPage, SaveAnswer } from "./data"
import { shrinkPhoto } from "./shrink-photo"

const MAX_PHOTOS = 3
const MAX_TEXT = 600
const STARS = [1, 2, 3, 4, 5]
const LANGUAGES = Object.keys(SHOP_LANGUAGES) as ShopLanguage[]

type Draft = Pick<ReviewItem, "stars" | "text" | "photos">

const draftsOf = (page: ReviewPage): Record<string, Draft> =>
  Object.fromEntries(
    page.items.map(({ productId, stars, text, photos }) => [
      productId,
      { stars, text, photos },
    ])
  )

const Stars = ({ count, label }: { count: number; label: string }) => (
  <span aria-label={label} className="review-stars" role="img">
    {STARS.map((star) => (
      <StarIcon data-on={star <= count ? "" : undefined} key={star} />
    ))}
  </span>
)

/** The product, and under it either the form or what was already said. */
const Head = ({ item }: { item: ReviewItem }) => (
  <div className="review-product">
    {item.imageUrl ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        alt=""
        src={`/_next/image?url=${encodeURIComponent(item.imageUrl)}&w=128&q=75`}
      />
    ) : null}
    <h2>
      {item.name}
      {item.option ? <span>{item.option}</span> : null}
    </h2>
  </div>
)

const Written = ({
  item,
  language,
}: {
  item: ReviewItem
  language: ShopLanguage
}) => {
  const copy = REVIEW_PAGE_COPY[language]

  return (
    <section className="review-sheet">
      <Head item={item} />
      <Stars count={item.stars} label={copy.stars(item.stars)} />
      {item.text ? <p className="review-said">{item.text}</p> : null}
      {item.photos.length ? (
        <ul className="review-photos">
          {item.photos.map((photo, index) => (
            <li key={photo.id}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img alt={copy.photo(index + 1)} src={photo.url ?? undefined} />
            </li>
          ))}
        </ul>
      ) : null}
      {item.answer ? (
        <div className="review-answer">
          <h3>{copy.shopAnswered}</h3>
          <p>{item.answer}</p>
        </div>
      ) : null}
      {item.state === "closed" ? (
        <p className="review-soft">{copy.closed}</p>
      ) : null}
    </section>
  )
}

const Editor = ({
  item,
  draft,
  language,
  token,
  isAlone,
  onChange,
  onBusy,
}: {
  item: ReviewItem
  draft: Draft
  language: ShopLanguage
  token: string
  isAlone: boolean
  onChange: (change: (draft: Draft) => Draft) => void
  onBusy: (change: number) => void
}) => {
  const copy = REVIEW_PAGE_COPY[language]
  const [loading, setLoading] = useState(0)
  const [photoFailed, setPhotoFailed] = useState(false)
  const room = MAX_PHOTOS - draft.photos.length - loading

  const send = async (file: File) => {
    const photo = await shrinkPhoto(file)
    const answer = photo
      ? await fetch(`/review/${token}/photo`, { method: "POST", body: photo })
          .then((response) => response.json() as Promise<PhotoAnswer>)
          .catch(() => null)
      : null

    if (answer?.status === "ok") {
      const { id, url } = answer
      onChange((now) => ({
        ...now,
        photos: [
          ...now.photos,
          { id: id as Draft["photos"][number]["id"], url },
        ].slice(0, MAX_PHOTOS),
      }))
    } else {
      setPhotoFailed(true)
    }
  }

  const add = async (files: File[]) => {
    const chosen = files.slice(0, room)
    setPhotoFailed(false)
    setLoading((count) => count + chosen.length)
    onBusy(chosen.length)

    // One after another: a weak network finishes them sooner that way.
    for (const file of chosen) {
      await send(file)
      setLoading((count) => count - 1)
      onBusy(-1)
    }
  }

  return (
    <section className="review-sheet">
      <Head item={item} />
      <fieldset className="review-pick">
        <legend className="sr-only">{copy.starsOf(item.name)}</legend>
        <div>
          {STARS.map((star) => (
            <label key={star}>
              <input
                checked={draft.stars === star}
                name={`stars-${item.productId}`}
                onChange={() => onChange((now) => ({ ...now, stars: star }))}
                type="radio"
                value={star}
              />
              <StarIcon
                aria-hidden
                data-on={star <= draft.stars ? "" : undefined}
              />
              <span className="sr-only">{copy.stars(star)}</span>
            </label>
          ))}
        </div>
        <p aria-hidden className="review-meaning">
          {draft.stars ? copy.meaning[draft.stars - 1] : "\u00a0"}
        </p>
      </fieldset>

      {draft.stars || isAlone ? (
        <>
          <label className="review-words">
            <span>
              {copy.words(draft.stars || 5)} <i>{copy.wordsHint}</i>
            </span>
            <textarea
              maxLength={MAX_TEXT}
              onChange={(event) => {
                const text = event.target.value
                onChange((now) => ({ ...now, text }))
              }}
              placeholder=" "
              rows={3}
              value={draft.text}
            />
          </label>
          <ul className="review-photos">
            {draft.photos.map((photo, index) => (
              <li key={photo.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img alt={copy.photo(index + 1)} src={photo.url ?? undefined} />
                <button
                  aria-label={`${copy.removePhoto} ${index + 1}`}
                  onClick={() =>
                    onChange((now) => ({
                      ...now,
                      photos: now.photos.filter(({ id }) => id !== photo.id),
                    }))
                  }
                  type="button"
                >
                  <XIcon aria-hidden />
                </button>
              </li>
            ))}
            {Array.from({ length: loading }, (_, index) => (
              <li aria-hidden data-loading="" key={`loading-${index}`} />
            ))}
            {room > 0 ? (
              <li>
                <label className="review-add">
                  <PlusIcon aria-hidden />
                  <span>{copy.addPhoto}</span>
                  <input
                    accept="image/*"
                    multiple
                    onChange={(event) => {
                      const files = [...(event.target.files ?? [])]
                      event.target.value = ""
                      void add(files)
                    }}
                    type="file"
                  />
                </label>
              </li>
            ) : null}
          </ul>
          {photoFailed ? (
            <p className="review-alert" role="alert">
              {copy.photoFailed}
            </p>
          ) : null}
        </>
      ) : null}
    </section>
  )
}

export const ReviewForm = ({
  page: opened,
  language: first,
  token,
}: {
  page: ReviewPage
  language: ShopLanguage
  token: string
}) => {
  const [language, setLanguage] = useState(first)
  const [page, setPage] = useState(opened)
  const [drafts, setDrafts] = useState(() => draftsOf(opened))
  const [name, setName] = useState(opened.name)
  const [isEditing, setIsEditing] = useState(() =>
    opened.items.some((item) => item.state === null)
  )
  const [isJustSent, setIsJustSent] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [busyPhotos, setBusyPhotos] = useState(0)
  const [problem, setProblem] = useState<string | null>(null)
  const topRef = useRef<HTMLHeadingElement>(null)
  const copy = REVIEW_PAGE_COPY[language]
  const open = page.items.filter((item) => item.state !== "closed")
  const until = Math.min(
    ...page.items.flatMap((item) =>
      item.state === "open" && item.changeUntil ? [item.changeUntil] : []
    )
  )

  const send = async () => {
    const items = open.flatMap((item) => {
      const draft = drafts[item.productId]!

      return draft.stars
        ? [
            {
              productId: item.productId,
              stars: draft.stars,
              text: draft.text,
              photos: draft.photos.map(({ id }) => id),
            },
          ]
        : []
    })

    if (!items.length) {
      setProblem(copy.pickFirst)
      return
    }

    setProblem(null)
    setIsSending(true)

    const answer = await fetch(`/review/${token}/save`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, items }),
    })
      .then((response) =>
        response.ok ? (response.json() as Promise<SaveAnswer>) : null
      )
      .catch(() => null)

    setIsSending(false)

    if (!answer || !("page" in answer) || !answer.page) {
      setProblem(answer?.status === "busy" ? copy.busyNow : copy.failed)
      return
    }

    setPage(answer.page)
    setDrafts(draftsOf(answer.page))
    setName(answer.page.name)

    if (answer.status === "too_late") {
      setProblem(copy.tooLate)
      return
    }

    setIsEditing(false)
    setIsJustSent(true)
    topRef.current?.focus()
    window.scrollTo({ top: 0 })
  }

  return (
    <main className="review-page" lang={language} translate="no">
      <header>
        <p>
          {[page.shop, copy.order(page.number)].filter(Boolean).join(" · ")}
        </p>
        <div className="review-languages">
          {LANGUAGES.map((item) => (
            <button
              aria-label={SHOP_LANGUAGES[item]}
              aria-pressed={item === language}
              key={item}
              onClick={() => setLanguage(item)}
              type="button"
            >
              {item}
            </button>
          ))}
        </div>
        <h1 ref={topRef} tabIndex={-1}>
          {isEditing ? copy.title : copy.thanks}
        </h1>
        {!isEditing && until < Infinity ? (
          <p>{copy.thanksHint(saleUntil(until, language))}</p>
        ) : null}
        {isJustSent &&
        page.items.some((item) => item.stars && item.stars <= 2) ? (
          <p>{copy.badHint}</p>
        ) : null}
      </header>

      {page.items.map((item) =>
        isEditing && item.state !== "closed" ? (
          <Editor
            draft={drafts[item.productId]!}
            isAlone={page.items.length === 1}
            item={item}
            key={item.productId}
            language={language}
            onBusy={(change) => setBusyPhotos((count) => count + change)}
            onChange={(change) =>
              setDrafts((all) => ({
                ...all,
                [item.productId]: change(all[item.productId]!),
              }))
            }
            token={token}
          />
        ) : item.stars ? (
          <Written item={item} key={item.productId} language={language} />
        ) : null
      )}

      {isEditing && open.length ? (
        <>
          <label className="review-sheet review-name">
            <span>{copy.name}</span>
            <input
              autoComplete="off"
              maxLength={40}
              onChange={(event) => setName(event.target.value)}
              value={name}
            />
            <i>{copy.nameHint}</i>
          </label>
          <div className="review-send">
            {problem ? (
              <p className="review-alert" role="alert">
                {problem}
              </p>
            ) : null}
            <button
              disabled={isSending || busyPhotos > 0}
              onClick={() => void send()}
              type="button"
            >
              {isSending ? copy.sending : copy.send}
            </button>
          </div>
        </>
      ) : (
        <footer>
          {open.length ? (
            <button
              onClick={() => {
                setIsEditing(true)
                setIsJustSent(false)
              }}
              type="button"
            >
              {copy.change}
            </button>
          ) : null}
          {page.slug && page.shop ? (
            <a href={`/shop/${page.slug}?lang=${language}`}>
              {copy.toShop(page.shop)}
            </a>
          ) : null}
          <a
            href={`https://www.osonflow.uz/see-your-shop?from=${page.slug ?? ""}&lang=${language}`}
          >
            {copy.madeWith}
          </a>
        </footer>
      )}
    </main>
  )
}
