"use client"

import { useState } from "react"
import Link from "next/link"
import { useQuery } from "convex/react"
import { PlusIcon } from "lucide-react"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"

import { ConsolePage } from "@/modules/dashboard/ui/components/console"
import { PageBar } from "@/modules/dashboard/ui/components/report"
import { SkeletonRows } from "@/modules/dashboard/ui/components/report-skeleton"
import "@/modules/dashboard/ui/styles/report.css"
import "@/modules/shop/ui/styles/shop.css"

import type { CommentRule } from "../../lib/comments"
import { CommentPreview } from "../components/comment-preview"
import { DeliveryNotice } from "../components/delivery-notice"
import { RecentComments } from "../components/recent-comments"
import { RuleRow } from "../components/rule-row"
import { RuleSheet } from "../components/rule-sheet"
import { TryIt } from "../components/try-it"
import "../styles/comments.css"

const CommentsEmpty = ({
  isConnected,
  onCreate,
}: {
  isConnected: boolean
  onCreate: () => void
}) => (
  <section className="report-panel px-6 py-9 sm:px-10 sm:py-11">
    <h2 className="max-w-[26ch] text-[1.75rem] leading-[1.12] font-bold tracking-[-0.035em] text-balance">
      Answer everyone who asks the price under your posts
    </h2>
    <p className="mt-3 max-w-[54ch] text-[0.9375rem] leading-relaxed text-pretty text-muted-foreground">
      They write one word in the comments and get the price in Direct within
      seconds. When they answer, your assistant takes the order there.
    </p>
    <div className="mt-6 flex flex-wrap gap-2">
      <Button onClick={onCreate} size="lg">
        <PlusIcon data-icon="inline-start" />
        Write your first rule
      </Button>
      {isConnected ? null : (
        <Button asChild size="lg" variant="secondary">
          <Link href="/integrations">Connect Instagram</Link>
        </Button>
      )}
    </div>
    <div className="mt-9 border-t border-[var(--console-hairline-soft)] pt-7">
      <p className="mb-4 text-[0.8125rem] text-muted-foreground">For example</p>
      <CommentPreview
        comment="narxi?"
        direct={
          "Assalomu alaykum! Oq krossovka: 540 000 so'm.\nHozir bor: 40, 41, 42.\nQaysi biri kerak? Buyurtmani shu yerda qabul qilamiz."
        }
        publicReply="Narxini Directga yozdik"
        shopName="oyoqkiyim_uz"
      />
    </div>
  </section>
)

export const CommentsView = () => {
  const page = useQuery(api.private.instagramComments.getPage, {})
  const [editing, setEditing] = useState<CommentRule | "new" | null>(null)

  return (
    <ConsolePage width="narrow">
      <div className="report flex flex-col gap-4">
        <PageBar
          actions={
            page?.rules.length ? (
              <Button onClick={() => setEditing("new")}>
                <PlusIcon data-icon="inline-start" />
                New rule
              </Button>
            ) : null
          }
          hint="Someone comments under your Instagram post and gets your answer in Direct."
          title="Comments to Direct"
        />

        {page === undefined ? (
          <div className="report-panel p-5">
            <SkeletonRows count={3} trailing={1} />
          </div>
        ) : page.rules.length === 0 ? (
          <CommentsEmpty
            isConnected={page.instagram !== null}
            onCreate={() => setEditing("new")}
          />
        ) : (
          <>
            <DeliveryNotice page={page} />
            <section className="report-panel overflow-hidden">
              <ul className="[&>li:first-child]:border-t-0">
                {page.rules.map((rule) => (
                  <RuleRow
                    key={rule._id}
                    onOpen={() => setEditing(rule)}
                    page={page}
                    rule={rule}
                  />
                ))}
              </ul>
            </section>
            <TryIt page={page} />
            {page.recent.length ? (
              <RecentComments comments={page.recent} />
            ) : null}
          </>
        )}
      </div>

      {editing && page ? (
        <RuleSheet
          onClose={() => setEditing(null)}
          page={page}
          rule={editing === "new" ? null : editing}
        />
      ) : null}
    </ConsolePage>
  )
}
