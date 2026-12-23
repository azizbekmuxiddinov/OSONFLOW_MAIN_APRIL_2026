"use client"

import type * as React from "react"
import Link from "next/link"
import { ArrowRightIcon, CheckIcon } from "lucide-react"

import { Skeleton } from "@workspace/ui/components/skeleton"

import { Half, Lock } from "@/modules/marketing/ui/components/site/lock"

/**
 * The week as the logo's two pieces: what customers asked on top, what
 * Osonflow answered underneath. Each piece links to where its number comes
 * from. The slot beside them is for `HomeWaiting`.
 */
export const HomeWeek = ({
  asked,
  askedNote,
  answered,
  answeredNote,
  children,
}: {
  asked: number | undefined
  askedNote: React.ReactNode
  answered: number | undefined
  answeredNote: React.ReactNode
  children: React.ReactNode
}) => (
  <section className="home-week">
    <Lock>
      <Half side="top" tone="ask">
        <Piece
          href="/conversations"
          label="Conversations"
          note={askedNote}
          value={asked}
        />
      </Half>
      <Half side="bottom" tone="answer">
        <Piece
          href="/analytics"
          label="Answered by AI"
          note={answeredNote}
          value={answered}
        />
      </Half>
    </Lock>
    {children}
  </section>
)

/** 12840 → "12 840": a thin space reads the same in all three languages. */
const grouped = (value: number) =>
  String(value).replace(/\B(?=(\d{3})+$)/g, "\u202f")

const Piece = ({
  href,
  label,
  value,
  note,
}: {
  href: string
  label: string
  value: number | undefined
  note: React.ReactNode
}) => (
  <Link className="home-piece" href={href}>
    {value === undefined ? (
      <Skeleton className="h-12 w-20 bg-current opacity-20" />
    ) : (
      <span
        className="home-piece-value"
        data-long={value > 999 ? "" : undefined}
      >
        {grouped(value)}
      </span>
    )}
    <span className="min-w-0">
      <span className="home-piece-label">{label}</span>
      <span className="home-piece-note">{note}</span>
    </span>
  </Link>
)

/**
 * Who is waiting for a person. Yellow only while somebody is: an empty queue
 * is white, so the colour always means there is something to do.
 */
export const HomeWaiting = ({
  count,
  children,
}: {
  /** `undefined` while loading; "6+" when there are more than fit. */
  count: string | undefined
  children: React.ReactNode
}) => {
  const isBusy = count !== undefined && count !== "0"

  return (
    <div className="home-waiting" data-busy={isBusy ? "" : undefined}>
      {count === undefined ? (
        <div className="space-y-3">
          <Skeleton className="h-11 w-14" />
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-3 w-32" />
        </div>
      ) : isBusy ? (
        <>
          <div className="flex items-end gap-3">
            <span className="home-waiting-value">{count}</span>
            <h2 className="text-[1.1875rem] leading-none font-semibold tracking-[-0.02em]">
              Waiting for you
            </h2>
          </div>
          <div className="mt-3.5 mb-3">{children}</div>
          <Link
            className="mt-auto flex h-10 items-center justify-between rounded-xl bg-[#15122b] px-4 text-sm font-semibold text-white transition-colors outline-none hover:bg-[#2b2647] focus-visible:ring-3 focus-visible:ring-[#15122b]/40"
            href="/conversations"
          >
            Open inbox
            <ArrowRightIcon className="size-4" />
          </Link>
        </>
      ) : (
        <div className="flex h-full flex-col justify-between gap-6">
          <span className="flex size-10 items-center justify-center rounded-full bg-muted text-[var(--console-positive)]">
            <CheckIcon className="size-5" />
          </span>
          <div>
            <h2 className="text-[1.1875rem] leading-tight font-semibold tracking-[-0.02em]">
              Nothing is waiting for you
            </h2>
            <p className="mt-1.5 text-sm leading-snug text-muted-foreground">
              When your assistant hands a conversation over, it shows up here.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
