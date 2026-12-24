import { FrownIcon, MehIcon, SmileIcon } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import "../styles/ratings.css"

export type RatingScore = "bad" | "okay" | "good"

export const RATING_LABEL: Record<RatingScore, string> = {
  good: "Good",
  okay: "Okay",
  bad: "Bad",
}

const ICONS = { good: SmileIcon, okay: MehIcon, bad: FrownIcon }

/** The face the customer tapped, always next to the word for it. */
export const RatingFace = ({
  score,
  className,
}: {
  score: RatingScore
  className?: string
}) => {
  const Icon = ICONS[score]

  return (
    <Icon
      aria-hidden
      className={cn("rating-face size-4 shrink-0", className)}
      data-score={score}
      strokeWidth={2}
    />
  )
}
