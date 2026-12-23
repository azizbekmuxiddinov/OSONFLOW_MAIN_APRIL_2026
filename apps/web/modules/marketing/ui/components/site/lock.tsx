import type { CSSProperties, ReactNode } from "react"

import "../../styles/lock.css"

/**
 * The Osonflow mark (public/landing/assets/logo-mark.svg) is two pieces that
 * fit together. Here they carry words: the top piece is what a customer asked,
 * the bottom one is what came back.
 *
 * Coordinates are the mark's own, 40 units tall. `d` makes the straight run of
 * each piece longer, so the corners keep the mark's exact shape at any width.
 */
const topPiece = (d: number) =>
  `M37.2551 1.6159C38.1803.6534 39.4368.1127 40.7452.1127H${57.6424 + d}C${68.6302 + d}.1127 ${74.1324 + d} 13.9329 ${66.3629 + d} 22.0156L${49.4389 + d} 39.6217C${48.662 + d} 40.43 ${47.3335 + d} 39.8575 ${47.3335 + d} 38.7144V23.2076L${49.2893 + d} 21.1729C${50.8432 + d} 19.5564 ${49.7427 + d} 16.7923 ${47.5451 + d} 16.7923H22.6667Z`

const Shape = ({ d, flip, fit }: { d: number; flip: boolean; fit: string }) => (
  <svg
    aria-hidden="true"
    data-fit={fit}
    preserveAspectRatio="none"
    viewBox={`0 0 ${70 + d} 40`}
  >
    <path
      d={topPiece(d)}
      transform={flip ? `rotate(180 ${(70 + d) / 2} 20)` : undefined}
    />
  </svg>
)

/** How much longer than the mark: on wide screens, and on phones. */
const WIDE = 22
const PHONE = 16

export type Tone = "ask" | "answer" | "person" | "white" | "soft"

export const Half = ({
  side,
  tone,
  children,
  className = "",
  wide = WIDE,
}: {
  side: "top" | "bottom"
  tone: Tone
  children?: ReactNode
  className?: string
  wide?: number
}) => (
  <div className={`half ${className}`} data-side={side} data-tone={tone}>
    <Shape d={wide} fit="wide" flip={side === "bottom"} />
    <Shape d={PHONE} fit="phone" flip={side === "bottom"} />
    <div className="half__in">{children}</div>
  </div>
)

export const Lock = ({
  children,
  className = "",
  wide = WIDE,
  ...rest
}: {
  children: ReactNode
  className?: string
  wide?: number
} & Record<`data-${string}`, string | boolean | undefined>) => (
  <div
    className={`lock ${className}`}
    style={{ "--wide": 70 + wide, "--phone": 70 + PHONE } as CSSProperties}
    {...rest}
  >
    {children}
  </div>
)
