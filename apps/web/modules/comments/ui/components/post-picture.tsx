import { ImageIcon, LayoutGridIcon } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"

import "@/modules/shop/ui/styles/shop.css"

/** A post's picture; the grid of a profile when it stands for every post. */
export const PostPicture = ({
  url,
  isEveryPost = false,
  className,
}: {
  url?: string | null
  isEveryPost?: boolean
  className?: string
}) => (
  <span aria-hidden className={cn("shop-photo size-14", className)}>
    {url ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img alt="" loading="lazy" src={url} />
    ) : isEveryPost ? (
      <LayoutGridIcon className="size-5" strokeWidth={1.6} />
    ) : (
      <ImageIcon className="size-5 opacity-60" strokeWidth={1.6} />
    )}
  </span>
)
