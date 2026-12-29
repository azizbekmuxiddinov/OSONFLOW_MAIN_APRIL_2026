"use client"

import { useState } from "react"

const WIDTHS = [256, 384, 640, 828, 1080]

const resized = (url: string, width: number) =>
  `/_next/image?url=${encodeURIComponent(url)}&w=${width}&q=75`

/**
 * A photo cut to the size it is shown at: the original is a few hundred
 * kilobytes, which a phone on slow internet should not wait for twelve times.
 * When resizing fails it asks for the original, and then for nothing.
 */
export const Photo = ({
  url,
  sizes,
  isFirst = false,
  children,
}: {
  url: string | null
  sizes: string
  /** In view as the page opens, so not left for later. */
  isFirst?: boolean
  /** What stands in its place when there is no photo. */
  children?: React.ReactNode
}) => {
  const [failed, setFailed] = useState<{ url: string; times: number } | null>(
    null
  )
  const times = failed?.url === url ? failed.times : 0
  const fail = () => url && setFailed({ url, times: times + 1 })
  const canResize =
    /^\/(?:shop|see-your-shop)\/photo\//.test(url ?? "") && times === 0

  return (
    <span aria-hidden className="shop-photo">
      {url && times < 2 ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt=""
          decoding="async"
          fetchPriority={isFirst ? "high" : undefined}
          key={times}
          loading={isFirst ? "eager" : "lazy"}
          onError={fail}
          ref={(image) => {
            // It can fail before React is listening.
            if (image?.complete && image.naturalWidth === 0) fail()
          }}
          sizes={canResize ? sizes : undefined}
          src={canResize ? resized(url, 640) : url}
          srcSet={
            canResize
              ? WIDTHS.map((width) => `${resized(url, width)} ${width}w`).join(
                  ", "
                )
              : undefined
          }
        />
      ) : (
        children
      )}
    </span>
  )
}
