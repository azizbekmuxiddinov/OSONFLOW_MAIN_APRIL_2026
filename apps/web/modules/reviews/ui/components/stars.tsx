import { StarIcon } from "lucide-react"

const STARS = [1, 2, 3, 4, 5]

export const Stars = ({ count }: { count: number }) => (
  <span className="inline-flex shrink-0 items-center">
    <span className="sr-only">{`${count} of 5 stars`}</span>
    {STARS.map((star) => (
      <StarIcon
        aria-hidden
        className="size-[1.125rem] text-muted-foreground data-on:fill-foreground data-on:text-foreground"
        data-on={star <= count ? "" : undefined}
        key={star}
        strokeWidth={1.5}
      />
    ))}
  </span>
)
