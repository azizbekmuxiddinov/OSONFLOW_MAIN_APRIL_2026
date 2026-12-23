/** A price like "25 000" never breaks across two lines. */
export const keepPrices = (text: string) =>
  text.replace(/(\d) (?=\d{3})/g, "$1\u00a0")

/** Splits a passage into its sentences. */
export const sentencesOf = (text: string) =>
  keepPrices(text)
    .split(/(?<=[.!?])\s+(?=[\p{Lu}\d"«])/u)
    .filter(Boolean)

/**
 * A passage with some of its sentences marked. The marker means one thing
 * everywhere on the site: this is where the answer came from.
 */
export const Marked = ({
  text,
  on,
}: {
  text: string
  on: (sentence: number) => boolean
}) =>
  sentencesOf(text).map((sentence, i) => (
    <span key={i}>
      <span className="mark" data-on={on(i) || undefined}>
        {sentence}
      </span>{" "}
    </span>
  ))
