import { useState } from "react"
import { ImageIcon } from "lucide-react"
import { cn } from "@workspace/ui/lib/utils"

/** A photo, or a quiet placeholder when there is none or it does not load. */
export const ProductPhoto = ({
  url,
  className,
  fit = "cover",
  faded = false,
}: {
  url: string | null
  className?: string
  fit?: "cover" | "contain"
  faded?: boolean
}) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  return (
    <span
      aria-hidden
      className={cn(
        "flex items-center justify-center overflow-hidden rounded-[14px] bg-zinc-100 text-zinc-400",
        className
      )}
    >
      {url && url !== failedUrl ? (
        <img
          alt=""
          className={cn(
            "size-full",
            fit === "cover" ? "object-cover" : "object-contain",
            faded && "opacity-45"
          )}
          decoding="async"
          loading="lazy"
          onError={() => setFailedUrl(url)}
          src={url}
        />
      ) : (
        <ImageIcon className="size-6" strokeWidth={1.6} />
      )}
    </span>
  )
}
