"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"

export const OPTIONS = [
  { slug: "grid", name: "A. Grid" },
  { slug: "chat", name: "B. Chat" },
  { slug: "line", name: "C. Line" },
  { slug: "sign", name: "D. Sign" },
]

/** Review aid only: jumps between the options. Not part of any design. */
export function OptionBar() {
  const pathname = usePathname()
  if (pathname === "/designs") return null
  return (
    <nav
      aria-label="Landing options"
      className="fixed bottom-4 left-4 z-[90] flex gap-1 rounded-lg bg-black p-1 text-[12px] leading-4 font-medium text-white shadow-lg print:hidden"
      data-option-bar
    >
      {OPTIONS.map(({ slug, name }) => (
        <Link
          aria-current={pathname === `/designs/${slug}` ? "page" : undefined}
          className="rounded-md px-3 py-2 text-white/70 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-white aria-[current=page]:bg-white aria-[current=page]:text-black"
          href={`/designs/${slug}`}
          key={slug}
        >
          {name}
        </Link>
      ))}
    </nav>
  )
}
