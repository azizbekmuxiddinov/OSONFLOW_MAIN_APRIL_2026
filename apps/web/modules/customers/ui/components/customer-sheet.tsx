"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useMutation, useQuery } from "convex/react"
import { formatDistanceToNow } from "date-fns"
import {
  AtSignIcon,
  MailIcon,
  MessageCircleIcon,
  PencilIcon,
  PhoneIcon,
  SendIcon,
} from "lucide-react"
import { toast } from "sonner"

import { api } from "@workspace/backend/_generated/api"
import type { Id } from "@workspace/backend/_generated/dataModel"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@workspace/ui/components/sheet"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { Textarea } from "@workspace/ui/components/textarea"

import { ContactBookings } from "@/modules/bookings/ui/components/contact-bookings"
import { CustomerBonusSection } from "@/modules/loyalty/ui/components/customer-bonus"
import { CustomerAvatar } from "@/modules/dashboard/ui/components/customer-avatar"
import {
  errorText,
  formatPhone,
  groupDigits,
  useMoney,
} from "@/modules/shop/lib/money"
import { OrderStatusPill } from "@/modules/shop/ui/components/shop-parts"
import { useLanguage } from "@/lib/i18n/language-provider"
import {
  CHANNEL_LABELS,
  customerInitials,
  customerName,
  type CustomerProfile,
} from "../../lib/customer"
import { TagEditor } from "./customer-tags"
import "@/modules/shop/ui/styles/shop.css"
import "../styles/customers.css"

const NOTE_LENGTH = 2000
const FIRST_ORDERS = 5

const CHAT_STATUS_LABELS = {
  unresolved: "Open",
  escalated: "Waiting for a person",
  resolved: "Resolved",
} as const

const Section = ({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) => (
  <section className="customer-section">
    <h3 className="customer-section-title">{title}</h3>
    <div className="mt-2.5">{children}</div>
  </section>
)

/* ── name ───────────────────────────────────────────────────────────────── */

const NameForm = ({
  customer,
  onDone,
}: {
  customer: CustomerProfile
  onDone: () => void
}) => {
  const rename = useMutation(api.private.customers.rename)
  const [name, setName] = useState(customer.name)
  const [isSaving, setIsSaving] = useState(false)

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    setIsSaving(true)

    try {
      await rename({ customerId: customer._id, name })
      onDone()
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
      setIsSaving(false)
    }
  }

  return (
    <form className="flex min-w-0 flex-1 flex-wrap gap-2" onSubmit={save}>
      <Input
        aria-label="Customer name"
        autoFocus
        className="min-w-32 flex-1"
        data-own-escape=""
        maxLength={80}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") onDone()
        }}
        value={name}
      />
      <Button disabled={isSaving} type="submit">
        {isSaving ? "Saving…" : "Save"}
      </Button>
    </form>
  )
}

/* ── note ───────────────────────────────────────────────────────────────── */

/** Saves on the button, on leaving the field, and when the profile closes. */
const TeamNote = ({ customer }: { customer: CustomerProfile }) => {
  const saveNote = useMutation(api.private.customers.saveNote)
  const [draft, setDraft] = useState<string | null>(null)
  const isChanged = draft !== null && draft.trim() !== customer.note

  const save = async (note: string) => {
    try {
      await saveNote({ customerId: customer._id, note })
      // Unless they went on typing meanwhile.
      setDraft((current) => (current === note ? null : current))
    } catch (error) {
      toast.error(errorText(error, "Couldn't save. Try again."))
    }
  }

  const unsaved = useRef<(() => void) | null>(null)
  useEffect(() => {
    unsaved.current = isChanged ? () => void save(draft) : null
  })
  useEffect(() => () => unsaved.current?.(), [])

  return (
    <div>
      <Textarea
        aria-label="Note for your team"
        maxLength={Math.max(NOTE_LENGTH, customer.note.length)}
        onBlur={() => {
          if (isChanged) void save(draft)
        }}
        onChange={(event) => setDraft(event.target.value)}
        placeholder="Prefers evening delivery, pays by the month…"
        rows={3}
        translate="no"
        value={draft ?? customer.note}
      />
      <div className="mt-2 flex min-h-8 items-center justify-between gap-3">
        <p className="text-xs leading-relaxed text-muted-foreground">
          Only your team sees this. The assistant never does.
        </p>
        {isChanged ? (
          <Button onClick={() => void save(draft)} size="sm" type="button">
            Save
          </Button>
        ) : null}
      </div>
    </div>
  )
}

/* ── orders and chats ───────────────────────────────────────────────────── */

const Orders = ({ orders }: { orders: CustomerProfile["orders"] }) => {
  const money = useMoney()
  const [showsAll, setShowsAll] = useState(false)
  const shown = showsAll ? orders : orders.slice(0, FIRST_ORDERS)

  return (
    <>
      <ul className="space-y-3.5">
        {shown.map((order) => (
          <li
            className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 text-sm"
            key={order._id}
          >
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold tabular-nums">
                {`№${order.number}`}
              </span>
              <OrderStatusPill status={order.status} />
            </div>
            <span
              className="text-right font-semibold tabular-nums data-cancelled:font-normal data-cancelled:text-muted-foreground data-cancelled:line-through"
              data-cancelled={order.status === "cancelled" ? "" : undefined}
            >
              {money(order.total)}
            </span>
            <p
              className="mt-1 leading-snug text-muted-foreground"
              translate="no"
            >
              {order.items
                .map(
                  (item) =>
                    `${item.quantity > 1 ? `${item.quantity} × ` : ""}${item.name}${item.option ? ` ${item.option}` : ""}`
                )
                .join(", ")}
            </p>
            <span className="mt-1 text-right text-xs leading-5 text-muted-foreground">
              {formatDistanceToNow(order.createdAt, { addSuffix: true })}
            </span>
          </li>
        ))}
      </ul>
      {shown.length < orders.length ? (
        <Button
          className="mt-3"
          onClick={() => setShowsAll(true)}
          size="sm"
          variant="secondary"
        >
          Show all orders
        </Button>
      ) : null}
    </>
  )
}

const Chats = ({ chats }: { chats: CustomerProfile["chats"] }) => (
  <ul>
    {chats.map((chat) => (
      <li key={chat.id}>
        <Link
          className="customer-chat"
          href={`/${chat.isCall ? "ai-conversations" : "conversations"}/${chat.id}`}
        >
          <span className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">
              <span className="font-semibold">
                {chat.isCall ? "Voice call" : CHANNEL_LABELS[chat.channel]}
              </span>
              <span className="text-muted-foreground">{" · "}</span>
              <span className="text-muted-foreground">
                {CHAT_STATUS_LABELS[chat.status]}
              </span>
            </span>
            <span className="shrink-0 text-xs text-muted-foreground">
              {formatDistanceToNow(chat.at, { addSuffix: true })}
            </span>
          </span>
          {chat.line ? (
            <span
              className="mt-1 line-clamp-2 text-[0.8125rem] leading-snug break-words text-muted-foreground"
              translate="no"
            >
              {chat.line.text}
            </span>
          ) : null}
        </Link>
      </li>
    ))}
  </ul>
)

/* ── profile ────────────────────────────────────────────────────────────── */

const ReachOut = ({ customer }: { customer: CustomerProfile }) => {
  const links = [
    customer.phone
      ? { href: `tel:${customer.phone}`, label: "Call", icon: PhoneIcon }
      : null,
    customer.telegram
      ? {
          href: `https://t.me/${customer.telegram}`,
          label: "Telegram",
          icon: SendIcon,
        }
      : null,
    customer.instagram
      ? {
          href: `https://instagram.com/${customer.instagram}`,
          label: "Instagram",
          icon: AtSignIcon,
        }
      : null,
    customer.channel === "whatsapp" && customer.phone
      ? {
          href: `https://wa.me/${customer.phone.replace(/\D/g, "")}`,
          label: "WhatsApp",
          icon: MessageCircleIcon,
        }
      : null,
    customer.email
      ? { href: `mailto:${customer.email}`, label: "Email", icon: MailIcon }
      : null,
  ].filter((link) => link !== null)

  return links.length ? (
    <div className="mt-4 flex flex-wrap gap-2">
      {links.map(({ href, label, icon: Icon }) => (
        <Button asChild key={label} size="sm" variant="secondary">
          <a
            href={href}
            rel="noreferrer"
            target={href.startsWith("https") ? "_blank" : undefined}
          >
            <Icon data-icon="inline-start" />
            {label}
          </a>
        </Button>
      ))}
    </div>
  ) : null
}

const Profile = ({
  customer,
  onOpen,
}: {
  customer: CustomerProfile
  onOpen: (customerId: Id<"customers">) => void
}) => {
  const { language } = useLanguage()
  const [isRenaming, setIsRenaming] = useState(false)
  const name = customerName(customer)
  const details = [
    customer.phone
      ? { label: "Phone", value: formatPhone(customer.phone) }
      : null,
    customer.handle ? { label: "Username", value: customer.handle } : null,
    customer.email ? { label: "Email", value: customer.email } : null,
    customer.address
      ? { label: "Last address", value: customer.address }
      : null,
  ].filter((detail) => detail !== null)

  return (
    <>
      <SheetHeader className="px-5 pt-5 pb-5">
        <div className="flex items-center gap-3 pr-9">
          <CustomerAvatar name={customerInitials(customer)} size={44} />
          {isRenaming ? (
            <>
              <SheetTitle className="sr-only">{name}</SheetTitle>
              <NameForm
                customer={customer}
                onDone={() => setIsRenaming(false)}
              />
            </>
          ) : (
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-1">
                <SheetTitle
                  className="truncate text-[1.375rem] leading-tight font-bold tracking-[-0.03em]"
                  translate={name === "Unnamed visitor" ? undefined : "no"}
                >
                  {name}
                </SheetTitle>
                <Button
                  onClick={() => setIsRenaming(true)}
                  size="icon-sm"
                  type="button"
                  variant="ghost"
                >
                  <PencilIcon className="size-3.5" />
                  <span className="sr-only">Change name</span>
                </Button>
              </div>
              <SheetDescription>
                {customer.lastWroteAt
                  ? `Last wrote ${formatDistanceToNow(customer.lastWroteAt, { addSuffix: true })}`
                  : "Has not written yet"}
              </SheetDescription>
            </div>
          )}
        </div>

        <div className="mt-5">
          {customer.orderCount ? (
            <>
              <p className="text-[2rem] leading-none font-bold tracking-[-0.035em] tabular-nums">
                {groupDigits(customer.totalSpent)}{" "}
                <span className="text-[0.5em] font-semibold" translate="no">
                  {language === "ru" ? "сум" : "so'm"}
                </span>
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {customer.orderCount === 1
                  ? "Spent on 1 order"
                  : `Spent on ${customer.orderCount} orders`}
              </p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Has not bought anything yet.
            </p>
          )}
        </div>
        <ReachOut customer={customer} />
      </SheetHeader>

      <Section title="Tags">
        <TagEditor customerId={customer._id} tags={customer.tags} />
      </Section>

      <Section title="Note for your team">
        <TeamNote customer={customer} />
      </Section>

      {customer.orders.length ? (
        <Section title="Orders">
          <Orders orders={customer.orders} />
        </Section>
      ) : null}

      <CustomerBonusSection customerId={customer._id} />

      {customer.bookings.length ? (
        <Section title="Bookings">
          <ContactBookings bookings={customer.bookings} />
        </Section>
      ) : null}

      {customer.chats.length ? (
        <Section title="Chats">
          <Chats chats={customer.chats} />
        </Section>
      ) : null}

      {customer.facts.length ? (
        <Section title="What the assistant remembers">
          <ul className="space-y-2 text-sm leading-relaxed" translate="no">
            {customer.facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
          <Link
            className="mt-3 inline-block text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
            href="/customer-memory"
          >
            Open customer memory
          </Link>
        </Section>
      ) : null}

      {details.length ? (
        <Section title="Contact details">
          <dl className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
            {details.map(({ label, value }) => (
              <div className="contents" key={label}>
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="break-words" translate="no">
                  {value}
                </dd>
              </div>
            ))}
            <dt className="text-muted-foreground">First seen</dt>
            <dd>
              {formatDistanceToNow(customer.firstSeenAt, { addSuffix: true })}
            </dd>
          </dl>
        </Section>
      ) : null}

      {customer.related.length ? (
        <Section title="Same chat, another number">
          <p className="mb-2.5 text-sm leading-relaxed text-muted-foreground">
            Someone in this chat also ordered with a different phone number.
          </p>
          <div className="flex flex-wrap gap-2">
            {customer.related.map((other) => (
              <Button
                key={other._id}
                onClick={() => onOpen(other._id)}
                size="sm"
                type="button"
                variant="secondary"
              >
                <span translate="no">{customerName(other)}</span>
              </Button>
            ))}
          </div>
        </Section>
      ) : null}
    </>
  )
}

export const CustomerSheet = ({
  customerId,
  onOpen,
  onClose,
}: {
  customerId: string
  onOpen: (customerId: Id<"customers">) => void
  onClose: () => void
}) => {
  const customer = useQuery(api.private.customers.getOne, { customerId })

  return (
    <Sheet onOpenChange={(open) => !open && onClose()} open>
      <SheetContent
        className="gap-0 p-0 sm:max-w-[480px]!"
        onEscapeKeyDown={(event) => {
          // Escape in the name or tag field closes that field first.
          if (document.activeElement?.hasAttribute("data-own-escape")) {
            event.preventDefault()
          }
        }}
        side="right"
      >
        <div className="min-h-0 flex-1 overflow-y-auto">
          {customer ? (
            <Profile customer={customer} key={customer._id} onOpen={onOpen} />
          ) : (
            <SheetHeader className="px-5 pt-5 pb-5">
              <SheetTitle
                className={customer === undefined ? "sr-only" : "pr-9 text-lg"}
              >
                {customer === undefined
                  ? "Customer profile"
                  : "This customer isn't here anymore"}
              </SheetTitle>
              <SheetDescription
                className={customer === undefined ? "sr-only" : undefined}
              >
                {customer === undefined
                  ? "Loading"
                  : "Two of their chats may have been joined into one. Look for them by phone in the list."}
              </SheetDescription>
              {customer === undefined ? (
                <div className="space-y-6">
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-11 rounded-full" />
                    <Skeleton className="h-7 w-44" />
                  </div>
                  <Skeleton className="h-9 w-56" />
                  <Skeleton className="h-24 w-full" />
                  <Skeleton className="h-24 w-full" />
                </div>
              ) : null}
            </SheetHeader>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
