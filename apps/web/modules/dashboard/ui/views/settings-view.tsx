"use client"

import Link from "next/link"
import {
  ArrowLeftRightIcon,
  BellRingIcon,
  BookOpenIcon,
  BracesIcon,
  Building2Icon,
  CircleUserIcon,
  ChevronRightIcon,
  CreditCardIcon,
  GitBranchIcon,
  GraduationCapIcon,
  LayoutGridIcon,
  MegaphoneIcon,
  MessageCircleIcon,
  WandSparklesIcon,
  WrenchIcon,
  type LucideIcon,
} from "lucide-react"

import { ConsoleHeader, ConsolePage } from "../components/console"
import { DashIcon } from "../components/object-3d"

/**
 * Settings home, set as an index: the group names down the left, and under
 * each one its pages as plain rows. No card per page; the group headings and
 * the rules between them do the sorting.
 */

type Tile = {
  title: string
  description: string
  href: string
  icon: LucideIcon
}

type Group = {
  title: string
  tiles: Tile[]
}

const GROUPS: Group[] = [
  {
    title: "Channels",
    tiles: [
      {
        title: "Widget",
        description: "How the chat on your website looks, talks and behaves.",
        href: "/customization",
        icon: MessageCircleIcon,
      },
      {
        title: "Integrations",
        description: "Website code, Telegram, Instagram and WhatsApp.",
        href: "/integrations",
        icon: LayoutGridIcon,
      },
      {
        title: "Follow-ups",
        description: "Check in when customers go quiet, and send broadcasts.",
        href: "/follow-ups",
        icon: MegaphoneIcon,
      },
    ],
  },
  {
    title: "AI assistant",
    tiles: [
      {
        title: "Knowledge",
        description: "The documents and pages your assistant answers from.",
        href: "/files",
        icon: BookOpenIcon,
      },
      {
        title: "Answers",
        description: "Approve or correct replies for questions it missed.",
        href: "/teach",
        icon: GraduationCapIcon,
      },
      {
        title: "Tools",
        description: "Apps your assistant can use while it chats.",
        href: "/assistant-tools",
        icon: WrenchIcon,
      },
      {
        title: "Workflows",
        description: "Conversations you plan step by step.",
        href: "/workflows",
        icon: GitBranchIcon,
      },
      {
        title: "Set up with AI",
        description: "Point it at your website and review what it writes.",
        href: "/ai-setup",
        icon: WandSparklesIcon,
      },
    ],
  },
  {
    title: "Your team",
    tiles: [
      {
        title: "Telegram alerts",
        description: "Tell your team when a customer needs a person.",
        href: "/team-alerts",
        icon: BellRingIcon,
      },
      {
        title: "Organization",
        description: "Name, logo and the people in your workspace.",
        href: "/organization-settings",
        icon: Building2Icon,
      },
    ],
  },
  {
    title: "Workspace",
    tiles: [
      {
        title: "Plans & billing",
        description: "Your plan, invoices and payment method.",
        href: "/billing",
        icon: CreditCardIcon,
      },
      {
        title: "Data transfer",
        description: "Copy this setup into another organization.",
        href: "/org-transfer",
        icon: ArrowLeftRightIcon,
      },
      {
        title: "Developer API",
        description: "Keys, usage and request logs for your developers.",
        href: "/developers",
        icon: BracesIcon,
      },
    ],
  },
  {
    title: "Personal",
    tiles: [
      {
        title: "Your account",
        description: "Name, email, password and how you sign in.",
        href: "/account",
        icon: CircleUserIcon,
      },
    ],
  },
]

export const SettingsView = () => (
  <ConsolePage className="max-w-5xl">
    <ConsoleHeader title="Settings" />

    <div className="flex flex-col">
      {GROUPS.map((group) => (
        <section
          className="grid gap-x-10 gap-y-3 border-t border-[var(--console-hairline)] py-7 first:border-t-0 first:pt-0 lg:grid-cols-[12rem_minmax(0,1fr)]"
          key={group.title}
        >
          <h2 className="console-title pt-2.5 text-[1.25rem]">{group.title}</h2>
          <ul className="grid gap-x-8 sm:grid-cols-2">
            {group.tiles.map((tile) => (
              <li key={tile.href}>
                <Link
                  className="dash-row group -mx-3 flex h-full items-start gap-3 rounded-lg px-3 py-2.5"
                  href={tile.href}
                >
                  <DashIcon className="size-6 shrink-0" icon={tile.icon} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.9375rem] font-medium">
                      {tile.title}
                    </span>
                    <span className="mt-0.5 block text-[0.8125rem] leading-snug text-pretty text-muted-foreground">
                      {tile.description}
                    </span>
                  </span>
                  <ChevronRightIcon className="dash-row-chevron mt-0.5 size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  </ConsolePage>
)
