"use client"

import { useState } from "react"
import { useQuery } from "convex/react"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"

import { ConsolePage } from "@/modules/dashboard/ui/components/console"
import { PageBar } from "@/modules/dashboard/ui/components/report"
import { SkeletonRows } from "@/modules/dashboard/ui/components/report-skeleton"
import {
  ImportSheet,
  type ImportStart,
} from "@/modules/product-import/ui/components/import-sheet"
import "@/modules/dashboard/ui/styles/report.css"
import "@/modules/shop/ui/styles/shop.css"

import { BringIn } from "../components/bring-in"
import { ChannelForm } from "../components/channel-form"
import { PostList } from "../components/post-list"
import { PostSheet } from "../components/post-sheet"
import { SendOut } from "../components/send-out"
import "../styles/channel.css"

const Start = () => (
  <section className="report-panel px-6 py-9 sm:px-10 sm:py-11">
    <h2 className="max-w-[24ch] text-[1.75rem] leading-[1.12] font-bold tracking-[-0.035em] text-balance">
      Everything you sell is already in your channel
    </h2>
    <p className="mt-3 max-w-[54ch] text-[0.9375rem] leading-relaxed text-pretty text-muted-foreground">
      Write its name. We read the posts and turn them into products with photos
      and prices, and you check each one before it is added.
    </p>
    <div className="mt-6">
      <ChannelForm />
    </div>
    <div className="mt-9 border-t border-[var(--console-hairline-soft)] pt-7">
      <p className="mb-4 text-[0.8125rem] text-muted-foreground">For example</p>
      <div className="channel-becomes">
        <div className="channel-becomes-post">
          <p>White trainers, new arrival!</p>
          <p>Sizes 40-43</p>
          <p>Old price 620 000, now 540 000 so&apos;m</p>
        </div>
        <div className="channel-becomes-product">
          <p className="text-[0.9375rem] font-semibold">White trainers</p>
          <p className="text-[0.9375rem] font-semibold tabular-nums">
            540 000 so&apos;m
          </p>
          <p className="text-[0.8125rem] text-muted-foreground">
            40, 41, 42, 43
          </p>
        </div>
      </div>
    </div>
  </section>
)

export const ChannelView = () => {
  const page = useQuery(api.private.telegramChannel.get, {})
  const [isRenaming, setIsRenaming] = useState(false)
  const [importing, setImporting] = useState<ImportStart | null>(null)
  const [isPosting, setIsPosting] = useState(false)
  const channel = page?.channel

  return (
    <ConsolePage width="narrow">
      <div className="report flex flex-col gap-4">
        <PageBar
          hint="Bring in what you already sell there, and post new things from here."
          title="Telegram channel"
        />

        {page === undefined ? (
          <div className="report-panel p-5">
            <SkeletonRows avatar={false} count={3} trailing={1} />
          </div>
        ) : !channel ? (
          <Start />
        ) : (
          <>
            <section className="report-panel px-5 py-4 sm:px-6">
              {isRenaming ? (
                <ChannelForm
                  name={channel.name}
                  onCancel={() => setIsRenaming(false)}
                  onSaved={() => setIsRenaming(false)}
                />
              ) : (
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0" translate="no">
                    <p className="truncate text-[1.0625rem] font-semibold tracking-[-0.01em]">
                      {channel.title ?? channel.name}
                    </p>
                    <a
                      className="text-[0.8125rem] text-muted-foreground underline-offset-3 hover:underline"
                      href={`https://t.me/${channel.name}`}
                      rel="noreferrer"
                      target="_blank"
                    >
                      {`@${channel.name}`}
                    </a>
                  </div>
                  <Button
                    onClick={() => setIsRenaming(true)}
                    size="sm"
                    variant="ghost"
                  >
                    Another channel
                  </Button>
                </div>
              )}
            </section>
            <BringIn
              channel={channel}
              isMain={!page.hasProducts}
              onImport={setImporting}
              waiting={page.waiting}
            />
            <SendOut
              bot={page.bot}
              channel={channel}
              hasProducts={page.hasProducts}
              onPost={() => setIsPosting(true)}
            />
            <PostList />
          </>
        )}
      </div>

      {importing ? (
        <ImportSheet onClose={() => setImporting(null)} start={importing} />
      ) : null}
      {isPosting && page && channel ? (
        <PostSheet
          channel={channel}
          onClose={() => setIsPosting(false)}
          place={page.place}
        />
      ) : null}
    </ConsolePage>
  )
}
