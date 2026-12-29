"use client"

import { ImageIcon } from "lucide-react"

import type { PostParts } from "@workspace/backend/lib/channelPost"

/** A post the way it will stand in the channel, from the parts it is sent from. */
export const PostPreview = ({
  parts,
  imageUrl,
}: {
  parts: PostParts
  imageUrl: string | null
}) => (
  <div className="channel-post" translate="no">
    <div className="channel-post-body">
      <div className="channel-post-photo">
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img alt="" src={imageUrl} />
        ) : (
          <ImageIcon className="size-6 opacity-60" strokeWidth={1.6} />
        )}
      </div>
      <div className="channel-post-text">
        {parts.notice ? <p className="font-bold">{parts.notice}</p> : null}
        <p className="font-bold">{parts.name}</p>
        {parts.price ? (
          <p className="tabular-nums">
            {`${parts.priceLabel}: `}
            {parts.oldPrice ? <s>{parts.oldPrice}</s> : null}
            {parts.oldPrice ? ` ${parts.price}` : parts.price}
          </p>
        ) : null}
        {parts.options ? (
          <p>{`${parts.optionsLabel}: ${parts.options}`}</p>
        ) : null}
        {parts.words ? (
          <p className="channel-post-words">{parts.words}</p>
        ) : null}
      </div>
    </div>
    {parts.button ? (
      <p className="channel-post-button">{parts.button}</p>
    ) : null}
  </div>
)
