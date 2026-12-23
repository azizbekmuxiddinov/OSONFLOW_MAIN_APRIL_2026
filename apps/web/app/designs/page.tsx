import type { Metadata } from "next"
import Link from "next/link"

export const metadata: Metadata = { title: "Landing page options" }

const OPTIONS = [
  ["grid", "A. Grid", "Pinecone style: rails, square corners, one electric blue. The logo is built from tiny logos."],
  ["chat", "B. Chat", "The whole page is a conversation. Your doubts are the headings, the product is the answer."],
  ["line", "C. Line", "Dark and voice first. One line runs down the page: waveform, underline, threshold, wire, logo."],
  ["sign", "D. Sign", "A bold shopfront. A hanging sign flips from closed to open in three languages."],
] as const

export default function Page() {
  return (
    <main
      className="mx-auto grid min-h-svh max-w-[880px] content-center gap-8 px-6 py-16"
      id="main"
    >
      <h1 className="text-[36px] leading-10 font-semibold tracking-[-0.03em]">
        Landing page options
      </h1>
      <ul className="border-t border-foreground/20">
        {OPTIONS.map(([slug, name, text]) => (
          <li className="border-b border-foreground/20" key={slug}>
            <Link
              className="grid gap-2 py-6 transition-opacity hover:opacity-60 sm:grid-cols-[200px_1fr]"
              href={`/designs/${slug}`}
            >
              <b className="text-[20px] leading-7 font-semibold">{name}</b>
              <span className="text-[16px] leading-6">{text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  )
}
