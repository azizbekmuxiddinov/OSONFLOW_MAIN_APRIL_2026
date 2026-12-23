import type * as React from "react"

/**
 * A figure that rolls into place like an odometer: each digit is a reel of
 * 0–9 that spins up to its value, the leftmost first. Anything that is not a
 * digit ("%", "m", "$", ",") stands still between them. The roll is a CSS
 * animation from 0 to the reel's resting position, so it needs no timers and
 * cannot stall in a background tab; a later change of value glides instead.
 * Screen readers get the plain value. With reduced motion it is just there.
 */
export const RollingNumber = ({ value }: { value: string }) => {
  let digitIndex = 0

  return (
    <span aria-label={value} className="rolling-number" role="img">
      {Array.from(value).map((character, index) => {
        if (!/\d/.test(character)) {
          return (
            <span aria-hidden className="rolling-number-static" key={index}>
              {character}
            </span>
          )
        }

        const order = digitIndex++
        return (
          <span aria-hidden className="rolling-number-digit" key={index}>
            <span
              className="rolling-number-reel"
              style={{
                transform: `translateY(-${Number(character) * 10}%)`,
                animationDelay: `${order * 70}ms`,
              }}
            >
              {"0123456789".split("").map((face) => (
                <span key={face}>{face}</span>
              ))}
            </span>
          </span>
        )
      })}
    </span>
  )
}

/** Figures worth rolling: they start with a digit or a currency sign. */
export const isRollable = (value: React.ReactNode): value is string | number =>
  typeof value === "number" ||
  (typeof value === "string" && /^[$€£]?\d[\d.,\s]*\D{0,4}$/.test(value.trim()))
