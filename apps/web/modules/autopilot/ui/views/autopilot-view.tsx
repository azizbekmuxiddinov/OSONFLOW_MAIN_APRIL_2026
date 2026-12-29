"use client"

import { useState } from "react"
import Link from "next/link"
import { useQuery } from "convex/react"

import { api } from "@workspace/backend/_generated/api"
import {
  AUTOPILOT_KINDS,
  DEFAULT_AUTOPILOT_TEXTS,
  type AutopilotKind,
} from "@workspace/backend/lib/autopilotTexts"
import { Button } from "@workspace/ui/components/button"

import { useLanguage } from "@/lib/i18n/language-provider"
import { ConsolePage } from "@/modules/dashboard/ui/components/console"
import {
  PageBar,
  ReportSection,
} from "@/modules/dashboard/ui/components/report"
import { SkeletonRows } from "@/modules/dashboard/ui/components/report-skeleton"
import "@/modules/dashboard/ui/styles/report.css"
import "@/modules/shop/ui/styles/shop.css"

import { EXAMPLE_YES, exampleMessage, type Example } from "../../lib/example"
import { AutomationRow } from "../components/automation-row"
import { Comeback } from "../components/comeback"
import { LeftBehindSection } from "../components/left-behind"
import { RecentMessages } from "../components/recent-messages"
import { SetupSheet } from "../components/setup-sheet"

const Intro = ({
  example,
  onStart,
}: {
  example: Example | null
  onStart: () => void
}) => {
  const { language } = useLanguage()

  return (
    <section className="report-panel px-5 py-8 sm:px-9 sm:py-10">
      <h2 className="max-w-[20ch] text-[1.75rem] leading-[1.12] font-bold tracking-[-0.035em] text-balance">
        Some orders only need a reminder
      </h2>
      <p className="mt-3 max-w-[52ch] text-[0.9375rem] leading-relaxed text-muted-foreground">
        A customer asks, sees the total and gets distracted. Autopilot writes to
        them once, with their order in the message. They only have to say yes.
      </p>
      <p className="mt-7 mb-2 text-[0.8125rem] text-muted-foreground">
        An example with your product
      </p>
      <div className="shop-example whitespace-pre-line" translate="no">
        <p data-from="assistant">
          {exampleMessage(
            "unfinished",
            language,
            DEFAULT_AUTOPILOT_TEXTS.unfinished[language],
            example
          )}
        </p>
        <p data-from="customer">{EXAMPLE_YES[language]}</p>
      </div>
      <Button className="mt-7" onClick={onStart} size="lg">
        Set up reminders
      </Button>
    </section>
  )
}

export const AutopilotView = () => {
  const [now] = useState(() => Date.now())
  const setup = useQuery(api.private.autopilot.getSetup, { now })
  const won = useQuery(api.private.autopilot.getWon, { now })
  const left = useQuery(api.private.autopilot.getLeftBehind, { now })
  const [editing, setEditing] = useState<AutopilotKind | null>(null)

  const isReady = setup && won !== undefined && left
  const isAllOff =
    setup && AUTOPILOT_KINDS.every((kind) => !setup.settings[kind].enabled)

  return (
    <ConsolePage width="narrow">
      <div className="report flex flex-col gap-4">
        <PageBar
          hint={
            isAllOff
              ? "Writes to customers first when a sale was about to be lost. Everything is off until you switch it on."
              : "Writes to customers first when a sale was about to be lost."
          }
          title="Autopilot"
        />

        {isReady ? (
          <>
            {setup.isSelling ? null : (
              <section className="report-panel flex flex-wrap items-center justify-between gap-x-5 gap-y-3 px-5 py-4 sm:px-6">
                <p className="min-w-[min(100%,14rem)] flex-1 text-[0.9375rem] leading-relaxed">
                  Autopilot starts working once your assistant sells in the
                  chat.
                </p>
                <Button asChild size="sm" variant="secondary">
                  <Link href="/products">Open products</Link>
                </Button>
              </section>
            )}

            {won ? <Comeback won={won} /> : null}
            {!won && isAllOff && setup.isSelling ? (
              <Intro
                example={setup.example}
                onStart={() => setEditing("unfinished")}
              />
            ) : null}

            <ReportSection
              flush
              lede="Nobody gets more than one of these messages in 3 days."
              title="When to write"
            >
              <ul>
                {AUTOPILOT_KINDS.map((kind) => (
                  <AutomationRow
                    key={kind}
                    kind={kind}
                    onOpen={() => setEditing(kind)}
                    setup={setup}
                  />
                ))}
              </ul>
            </ReportSection>

            {left.count ? (
              <LeftBehindSection
                isReminding={setup.settings.unfinished.enabled}
                left={left}
                now={now}
              />
            ) : null}

            <RecentMessages />
          </>
        ) : (
          <div className="report-panel p-5">
            <SkeletonRows avatar={false} count={4} trailing={1} />
          </div>
        )}
      </div>

      {editing && setup ? (
        <SetupSheet
          kind={editing}
          onClose={() => setEditing(null)}
          setup={setup}
        />
      ) : null}
    </ConsolePage>
  )
}
