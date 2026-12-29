"use client"

import { useEffect, useState } from "react"
import { useAction, useMutation, useQuery } from "convex/react"
import type { FunctionReturnType } from "convex/server"
import {
  BellRingIcon,
  CheckIcon,
  ExternalLinkIcon,
  Loader2Icon,
  SendIcon,
  UnlinkIcon,
} from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import { Button } from "@workspace/ui/components/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import { Switch } from "@workspace/ui/components/switch"
import { getConvexErrorMessage } from "@/lib/convex-error"
import { useLanguage } from "@/lib/i18n/language-provider"
import { ConsolePage, Pill } from "@/modules/dashboard/ui/components/console"
import {
  PageBar,
  ReportSection,
} from "@/modules/dashboard/ui/components/report"
import { ShopExample } from "@/modules/team-alerts/ui/components/shop-example"
import "../styles/team-alerts.css"
import { TeamAlertsSkeleton } from "@/modules/dashboard/ui/components/report-skeleton"
import "@/modules/dashboard/ui/styles/report.css"

type State = FunctionReturnType<typeof api.private.teamAlerts.getState>
type MyLink = NonNullable<State["myLink"]>
type AlertKey = keyof MyLink["alerts"]
type TeamLanguage = "en" | "uz" | "ru"

const ALERTS: { key: AlertKey; title: string; description: string }[] = [
  {
    key: "handoff",
    title: "A customer asks for a person",
    description: "When your assistant hands a conversation to your team.",
  },
  {
    key: "waiting",
    title: "A customer writes while waiting for you",
    description: "Their new messages, so you can answer straight away.",
  },
  {
    key: "upset",
    title: "A customer seems unhappy",
    description: "Once per conversation, so you can step in early.",
  },
  {
    key: "lead",
    title: "Someone leaves their contact details",
    description: "A new lead from your website chat.",
  },
  {
    key: "order",
    title: "A customer orders or books a time",
    description: "What they want, when, and how to reach them.",
  },
  {
    key: "daily",
    title: "Evening summary",
    description:
      "Every day at 20:00: today's orders, who is waiting for you, tomorrow's bookings and one thing worth doing. Nothing on a quiet day.",
  },
  {
    key: "digest",
    title: "Weekly summary",
    description:
      "Every Monday at 9:00: your week in numbers, and the questions your assistant couldn't answer, ready to answer by reply.",
  },
]

/** What someone gets before they have chosen. The evening summary is asked for. */
const isOn = (key: AlertKey, alerts?: MyLink["alerts"]) =>
  alerts?.[key] ?? key !== "daily"

const LANGUAGES: { value: TeamLanguage; label: string }[] = [
  { value: "uz", label: "O'zbek" },
  { value: "ru", label: "Русский" },
  { value: "en", label: "English" },
]

const HOW_IT_WORKS = [
  "Reply to an alert to answer the customer. They get your message on Telegram, Instagram, WhatsApp or your website chat, wherever they wrote from.",
  "Tap “Mark resolved” when it's sorted.",
  "Reply to a question in the weekly summary with the answer, and your assistant learns it.",
  "Send /stop to the bot to pause alerts, and /resume to turn them back on.",
]

const SHOP_JOBS = [
  {
    title: "Move an order with one tap",
    description:
      "Each new order comes with buttons: on the way, delivered, cancel. You have 3 minutes to undo, and the customer isn't told before that.",
  },
  {
    title: "Add a product by sending its photo",
    description:
      "The bot reads the name, price and sizes. If there is no price, it asks you. Nothing goes on sale until you tap the button.",
  },
  {
    title: "Change a product",
    description:
      "Send /products and a word from its name. Then change the price, mark it sold out or hide it.",
  },
  {
    title: "See what's left to do",
    description:
      "/orders shows what still has to be sent. /today shows today's orders and who is waiting for you.",
  },
]

const SETUP_STEPS = [
  "Create a bot with @BotFather in Telegram and copy its token.",
  "Set it as TEAM_TELEGRAM_BOT_TOKEN in the Convex environment.",
  "Come back here and tap “Connect Telegram”. Each team member does this once.",
]

/** A Telegram alert as the team sees it, so the page shows the result. */
const AlertPreview = () => (
  <div className="team-alert-preview flex flex-col gap-2.5 rounded-[12px] p-3">
    <div className="flex items-center gap-2 px-1">
      <span className="flex size-7 items-center justify-center rounded-full bg-[#2aabee] text-[0.7rem] font-semibold text-white">
        O
      </span>
      <div className="leading-tight">
        <p className="text-xs font-semibold text-foreground">Osonflow</p>
        <p className="text-[0.65rem] text-muted-foreground">bot</p>
      </div>
    </div>

    <div className="team-alert-bubble max-w-[92%] rounded-[14px] rounded-bl-[4px] px-3 py-2.5 text-[0.8rem] leading-snug">
      <p>
        🙋 <strong>Dilnoza</strong>{" "}
        <span>wants to talk to a person · Instagram</span>
      </p>
      <p className="mt-2 text-foreground/80">
        “Do you deliver to Samarkand? I need it by Friday.”
      </p>
      <p className="mt-2 text-muted-foreground">
        ↩️ Reply to this message to answer.
      </p>
    </div>
    <div className="grid max-w-[92%] grid-cols-2 gap-1.5">
      <span className="team-alert-button">Open in Osonflow</span>
      <span className="team-alert-button">✓ Mark resolved</span>
    </div>

    <div className="team-alert-bubble team-alert-bubble-own ml-auto max-w-[80%] rounded-[14px] rounded-br-[4px] px-3 py-2 text-[0.8rem] leading-snug">
      Yes, delivery to Samarkand takes 2 days.
    </div>
    <div className="team-alert-bubble max-w-[70%] rounded-[14px] rounded-bl-[4px] px-3 py-2 text-[0.8rem] leading-snug">
      ✓ Sent to Dilnoza.
    </div>
  </div>
)

const ConnectPanel = () => {
  const { language } = useLanguage()
  const createLinkCode = useAction(api.private.teamAlerts.createLinkCode)
  const [link, setLink] = useState<string | null>(null)
  const [isCreating, setIsCreating] = useState(false)

  const handleConnect = async () => {
    // Opened before the request so the browser treats it as the click's own
    // window rather than a pop-up.
    const popup = window.open("", "_blank")

    setIsCreating(true)
    try {
      const result = await createLinkCode({
        language: language as TeamLanguage,
      })

      setLink(result.url)

      if (popup) {
        popup.location.href = result.url
      }
    } catch (error) {
      popup?.close()
      toast.error(getConvexErrorMessage(error, "Couldn't create the link"))
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-col gap-2 text-sm text-foreground">
        {[
          "Tap “Connect Telegram” and Telegram opens our bot.",
          "Press Start in Telegram.",
          "This page updates on its own once you're connected.",
        ].map((step, index) => (
          <li className="flex items-baseline gap-3" key={step}>
            <span className="w-4 shrink-0 text-[0.7rem] font-semibold text-primary tabular-nums">
              {index + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={isCreating} onClick={() => void handleConnect()}>
          {isCreating ? (
            <Loader2Icon className="animate-spin" data-icon="inline-start" />
          ) : (
            <SendIcon data-icon="inline-start" />
          )}
          Connect Telegram
        </Button>
        {link ? (
          <a
            className="inline-flex items-center gap-1 text-sm text-foreground underline underline-offset-4"
            href={link}
            rel="noreferrer"
            target="_blank"
          >
            Didn&apos;t open? Open the link
            <ExternalLinkIcon className="size-3.5" />
          </a>
        ) : null}
      </div>
      {link ? (
        <p className="text-xs text-muted-foreground">
          The link works for 15 minutes and only for you.
        </p>
      ) : null}
    </div>
  )
}

const ConnectedPanel = ({ myLink }: { myLink: MyLink }) => {
  const updateMyLink = useMutation(api.private.teamAlerts.updateMyLink)
  const disconnect = useMutation(api.private.teamAlerts.disconnect)
  const sendTest = useAction(api.private.teamAlerts.sendTest)
  const [isTesting, setIsTesting] = useState(false)

  const handleTest = async () => {
    setIsTesting(true)
    try {
      const { delivered } = await sendTest({})

      if (delivered > 0) {
        toast.success("Test alert sent. Check Telegram")
      } else {
        toast.error("Couldn't reach your Telegram. Try connecting again.")
      }
    } catch (error) {
      toast.error(getConvexErrorMessage(error, "Couldn't send a test alert"))
    } finally {
      setIsTesting(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Pill icon={CheckIcon} tone="positive">
          Connected
        </Pill>
        <span className="text-sm text-foreground">
          {myLink.telegramUsername
            ? `@${myLink.telegramUsername}`
            : myLink.telegramName}
        </span>
        {myLink.isPaused ? <Pill tone="warning">Paused</Pill> : null}
      </div>

      <label className="flex items-start justify-between gap-6">
        <span>
          <span className="block text-sm font-medium text-foreground">
            Send me alerts
          </span>
          <span className="mt-1 block text-xs text-muted-foreground">
            Pause them for a while without disconnecting.
          </span>
        </span>
        <Switch
          checked={!myLink.isPaused}
          onCheckedChange={(checked) =>
            void updateMyLink({ isPaused: !checked }).catch(() =>
              toast.error("Couldn't update alerts")
            )
          }
        />
      </label>

      <div className="flex flex-col gap-2">
        <p className="console-label">Alert language</p>
        <Select
          onValueChange={(value) =>
            void updateMyLink({ language: value as TeamLanguage }).catch(() =>
              toast.error("Couldn't update the language")
            )
          }
          value={myLink.language}
        >
          <SelectTrigger className="h-9 w-full sm:w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LANGUAGES.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          disabled={isTesting}
          onClick={() => void handleTest()}
          size="sm"
          variant="outline"
        >
          {isTesting ? (
            <Loader2Icon className="animate-spin" data-icon="inline-start" />
          ) : (
            <BellRingIcon data-icon="inline-start" />
          )}
          Send a test alert
        </Button>
        <Button
          onClick={() =>
            void disconnect({})
              .then(() => toast.success("Telegram disconnected"))
              .catch(() => toast.error("Couldn't disconnect"))
          }
          size="sm"
          variant="ghost"
        >
          <UnlinkIcon data-icon="inline-start" />
          Disconnect
        </Button>
      </div>
    </div>
  )
}

const AlertPreferences = ({ myLink }: { myLink: MyLink | null }) => {
  const updateMyLink = useMutation(api.private.teamAlerts.updateMyLink)

  const toggle = (key: AlertKey, value: boolean) => {
    if (!myLink) {
      return
    }

    void updateMyLink({ alerts: { ...myLink.alerts, [key]: value } }).catch(
      () => toast.error("Couldn't update alerts")
    )
  }

  return (
    <ul>
      {ALERTS.map((alert) => (
        <li
          className="border-t border-[var(--report-rule)] first:border-t-0"
          key={alert.key}
        >
          <label className="flex items-start justify-between gap-6 px-5 py-4 sm:px-6">
            <span>
              <span className="block text-[0.9375rem] font-medium text-foreground">
                {alert.title}
              </span>
              <span className="mt-0.5 block max-w-[60ch] text-[0.8125rem] leading-relaxed text-muted-foreground">
                {alert.description}
              </span>
            </span>
            <Switch
              checked={isOn(alert.key, myLink?.alerts)}
              className="mt-0.5"
              disabled={!myLink || myLink.isPaused}
              onCheckedChange={(checked) => toggle(alert.key, checked)}
            />
          </label>
        </li>
      ))}
    </ul>
  )
}

/** Without the bot's token on the server nobody can connect yet. */
const ServerSetup = () => (
  <ol className="flex flex-col gap-3">
    {SETUP_STEPS.map((step, index) => (
      <li className="flex items-baseline gap-3" key={step}>
        <span className="w-4 shrink-0 text-sm font-semibold text-[var(--brand-ink)] tabular-nums">
          {index + 1}
        </span>
        <span className="text-sm leading-relaxed text-foreground/85">
          {step}
        </span>
      </li>
    ))}
  </ol>
)

const Team = ({ team }: { team: State["team"] }) => {
  const setCanManageShop = useAction(api.private.teamAlerts.setCanManageShop)
  const lookUpAccess = useAction(api.private.teamAlerts.lookUpAccess)
  const [savingId, setSavingId] = useState<string | null>(null)
  const isUnknown = team.some((member) => member.canManageShop === null)

  // People who connected before the switch existed get it by their role.
  useEffect(() => {
    if (isUnknown) {
      void lookUpAccess({}).catch(() => undefined)
    }
  }, [isUnknown, lookUpAccess])

  const handleChange = async (
    member: State["team"][number],
    canManageShop: boolean
  ) => {
    setSavingId(member.id)
    try {
      await setCanManageShop({ linkId: member.id, canManageShop })
    } catch (error) {
      toast.error(getConvexErrorMessage(error, "Couldn't save this"))
    } finally {
      setSavingId(null)
    }
  }

  return team.length ? (
    <ul>
      {team.map((member) => (
        <li
          className="border-t border-[var(--report-rule)] px-5 py-4 first:border-t-0 sm:px-6"
          key={member.id}
        >
          <div className="flex items-center justify-between gap-4 text-[0.9375rem]">
            <span
              className="truncate font-medium text-foreground"
              translate="no"
            >
              {member.userName}
            </span>
            <span className="flex shrink-0 items-center gap-2 text-[0.8125rem] text-muted-foreground">
              {member.telegramUsername ? (
                <span translate="no">{`@${member.telegramUsername}`}</span>
              ) : null}
              {member.isPaused ? <Pill tone="warning">Paused</Pill> : null}
            </span>
          </div>
          <label className="mt-2 flex items-center justify-between gap-6">
            <span className="text-[0.8125rem] leading-relaxed text-muted-foreground">
              Can manage orders and products from Telegram
            </span>
            <Switch
              checked={member.canManageShop === true}
              disabled={savingId === member.id}
              onCheckedChange={(checked) => void handleChange(member, checked)}
            />
          </label>
        </li>
      ))}
    </ul>
  ) : (
    <p className="px-5 pb-5 text-sm text-muted-foreground sm:px-6">
      No one on your team is connected yet.
    </p>
  )
}

/** One column, in the order somebody setting this up needs it. */
export const TeamAlertsView = () => {
  const state = useQuery(api.private.teamAlerts.getState)

  if (state === undefined) {
    return <TeamAlertsSkeleton />
  }

  const me = state.team.find((member) => member.isMe)

  return (
    <ConsolePage width="narrow">
      <div className="report flex flex-col gap-4">
        <PageBar
          hint="Know the moment a customer needs a person, seems unhappy or leaves their contact details, and answer by replying to the alert."
          title="Telegram alerts"
        />

        {state.isBotConfigured ? (
          <ReportSection
            lede="Alerts go to your own Telegram. Everyone on your team connects their own."
            title="Your Telegram"
          >
            {state.myLink ? (
              <ConnectedPanel myLink={state.myLink} />
            ) : (
              <ConnectPanel />
            )}
          </ReportSection>
        ) : (
          <ReportSection
            lede="One setting on the server, done once for everyone."
            title="Switch on Telegram alerts"
          >
            <ServerSetup />
          </ReportSection>
        )}

        <ReportSection
          flush
          lede="Choose what's worth a buzz in your pocket."
          title="What to send you"
        >
          <AlertPreferences myLink={state.myLink} />
        </ReportSection>

        <ReportSection
          lede="Reply to it and the customer gets your answer."
          title="What an alert looks like"
        >
          <div className="max-w-[26rem]">
            <AlertPreview />
          </div>
          <ul className="mt-6 flex flex-col gap-2.5">
            {HOW_IT_WORKS.map((line) => (
              <li
                className="max-w-[62ch] text-sm leading-relaxed text-foreground/85"
                key={line}
              >
                {line}
              </li>
            ))}
          </ul>
        </ReportSection>

        <ReportSection
          lede="The same bot does the everyday work too, right in the chat."
          title="Run the shop from Telegram"
        >
          <ul className="flex flex-col gap-4">
            {SHOP_JOBS.map((job) => (
              <li key={job.title}>
                <p className="text-[0.9375rem] font-medium text-foreground">
                  {job.title}
                </p>
                <p className="mt-0.5 max-w-[60ch] text-[0.8125rem] leading-relaxed text-muted-foreground">
                  {job.description}
                </p>
              </li>
            ))}
          </ul>
          {me?.canManageShop === false ? (
            <p className="mt-5 max-w-[60ch] text-sm leading-relaxed text-foreground">
              This is switched off for you. An admin can switch it on in the
              list below.
            </p>
          ) : null}
          <div className="mt-6 max-w-[26rem]">
            <p className="mb-2 text-[0.8125rem] text-muted-foreground">
              An example order. Try its buttons.
            </p>
            <ShopExample />
          </div>
        </ReportSection>

        <ReportSection
          flush
          lede="People on your team who get alerts in Telegram."
          title="Your team"
        >
          <Team team={state.team} />
        </ReportSection>
      </div>
    </ConsolePage>
  )
}
