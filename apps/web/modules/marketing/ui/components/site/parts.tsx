"use client"

import { useRef, type ReactNode } from "react"
import Link from "next/link"

import { useLanguage } from "@/lib/i18n/language-provider"
import { prefersStill, useScroll } from "./use-scroll"

/** The page's button: a square whose corner ticks step out on hover. */
export const Btn = ({
  href,
  children,
  tone = "line",
}: {
  href: string
  children: ReactNode
  tone?: "solid" | "line" | "white"
}) => (
  <Link className="gx-btn" data-tone={tone} href={href}>
    <span>{children}</span>
    <i />
    <i />
    <i />
    <i />
  </Link>
)

/** Opens a section: a small label, one claim and, at most, one sentence. */
export const Head = ({
  label,
  title,
  children,
  action,
}: {
  label: string
  title: string
  children?: ReactNode
  action?: ReactNode
}) => (
  <div className="gx-head">
    <div>
      <p className="gx-label">{label}</p>
      <h2>{title}</h2>
      {children ? <p>{children}</p> : null}
    </div>
    {action}
  </div>
)

/**
 * A sentence with one part in colour, written as "Every customer gets *an
 * answer*". It is translated whole, so the marked part can sit wherever the
 * language wants it.
 */
export const Say = ({ text }: { text: string }) => {
  const { t } = useLanguage()
  return (
    <span translate="no">
      {t(text)
        .split("*")
        .map((part, i) => (i % 2 ? <em key={i}>{part}</em> : part))}
    </span>
  )
}

/** A large line whose words ink in one at a time as it crosses the screen. */
export const InkIn = ({ text }: { text: string }) => {
  const { t } = useLanguage()
  const ref = useRef<HTMLParagraphElement>(null)
  const words = t(text).split(" ")
  useScroll(ref, (el, box) => {
    const travelled =
      (innerHeight * 0.86 - box.top) / (innerHeight * 0.42 + box.height)
    const lit = prefersStill() ? Infinity : travelled * (el.children.length + 1)
    ;[...el.children].forEach((word, i) =>
      word.toggleAttribute("data-dim", i + 1 > lit)
    )
  })
  return (
    <p ref={ref} translate="no">
      {words.map((word, i) => (
        <span className="gx-ink" key={i}>
          {word}{" "}
        </span>
      ))}
    </p>
  )
}

/** Marks a block to rise once when it is first reached. */
export const Rise = ({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) => {
  const ref = useRef<HTMLDivElement>(null)
  useScroll(ref, (el, box) => {
    if (el.dataset.rise === "in" || prefersStill()) return
    if (box.top > innerHeight) el.dataset.rise = "wait"
    else if (el.dataset.rise && box.top < innerHeight * 0.88)
      el.dataset.rise = "in"
  })
  return (
    <div className={className} ref={ref}>
      {children}
    </div>
  )
}
